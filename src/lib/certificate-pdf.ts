import { readFile } from 'node:fs/promises';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFName, rgb, type PDFImage, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import { certificateLayoutSchema, type CertificateLayout, type CertificateTextBox } from './certificate-layout';

type Template = {
  pdf: Uint8Array;
  director: Uint8Array;
  administration: Uint8Array;
  font: Uint8Array | null;
  layout: unknown;
};

type CertificateDetails = {
  learnerName: string;
  courseTitle: string;
  issueDate: Date;
  certificateNumber: string;
  qrVerificationUrl: string;
};

export const certificateDate = (date: Date) => new Intl.DateTimeFormat('en-ZA', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Johannesburg',
}).format(date);

export function certificateVerificationUrl(code: string) {
  const origin = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000');
  return new URL(`/verify/${encodeURIComponent(code)}`, origin).href;
}

export async function renderCertificatePdf(template: Template, details: CertificateDetails) {
  const layout = certificateLayoutSchema.parse(template.layout);
  const original = await PDFDocument.load(template.pdf, { throwOnInvalidObject: true });
  if (original.getPageCount() !== 1) throw new Error('Upload a single-page PDF template.');
  const originalPage = original.getPage(0);
  if (originalPage.getRotation().angle % 360 !== 0 || originalPage.node.Annots()?.size()) {
    throw new Error('Export a flattened PDF with no form fields, annotations, or page rotation.');
  }
  const pageBox = originalPage.getCropBox();
  if (pageBox.width < 144 || pageBox.height < 144 || pageBox.width > 2400 || pageBox.height > 2400) {
    throw new Error('Use a PDF page between 2 and 33 inches on each side.');
  }
  const pdf = await PDFDocument.create();
  const [page] = await pdf.copyPages(original, [0]);
  page.node.delete(PDFName.of('AA'));
  pdf.addPage(page);
  pdf.setTitle(`SADI Certificate ${details.certificateNumber}`);
  pdf.setAuthor('Southern Africa Development Institute');
  pdf.registerFontkit(fontkit);
  const defaultFont = () => readFile(path.join(process.cwd(),
    'node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'));
  const font = await pdf.embedFont(template.font || await defaultFont(), { subset: true });
  const glyphs = new Set(font.getCharacterSet());
  const box = ({ x, y, width, height }: CertificateLayout['qr']) => ({
    x: pageBox.x + pageBox.width * x / 100,
    y: pageBox.y + pageBox.height * (1 - (y + height) / 100),
    width: pageBox.width * width / 100,
    height: pageBox.height * height / 100,
  });

  drawText(page, font, glyphs, details.learnerName, layout.learnerName, box(layout.learnerName));
  drawText(page, font, glyphs, details.courseTitle, layout.courseTitle, box(layout.courseTitle));
  drawText(page, font, glyphs, certificateDate(details.issueDate), layout.date, box(layout.date));
  drawText(page, font, glyphs, details.certificateNumber, layout.number, box(layout.number));

  const embedSignature = (bytes: Uint8Array) => {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return pdf.embedPng(bytes);
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return pdf.embedJpg(bytes);
    throw new Error('Both signatures must be PNG or JPEG files.');
  };
  drawSignature(page, await embedSignature(template.director), box(layout.director));
  drawSignature(page, await embedSignature(template.administration), box(layout.administration));

  const qrBox = box(layout.qr);
  const side = Math.min(qrBox.width, qrBox.height);
  if (side < 54) throw new Error('Increase the QR box to at least 19 mm on each side for reliable printing.');
  const { modules } = QRCode.create(details.qrVerificationUrl, { errorCorrectionLevel: 'M' });
  const margin = 4;
  const step = side / (modules.size + 2 * margin);
  const x = qrBox.x + (qrBox.width - side) / 2;
  const y = qrBox.y + (qrBox.height - side) / 2;
  page.drawRectangle({ x, y, width: side, height: side, color: rgb(1, 1, 1) });
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size;) {
      if (!modules.get(row, col)) { col++; continue; }
      const start = col++;
      while (col < modules.size && modules.get(row, col)) col++;
      page.drawRectangle({
        x: x + (start + margin) * step,
        y: y + (modules.size + margin - row - 1) * step,
        width: (col - start) * step,
        height: step,
        color: rgb(0, 0, 0),
      });
    }
  }
  return pdf.save();
}

type Box = { x: number; y: number; width: number; height: number };

function drawSignature(page: PDFPage, signature: PDFImage, box: Box) {
  const size = signature.scaleToFit(box.width, box.height);
  page.drawImage(signature, {
    ...size, x: box.x + (box.width - size.width) / 2, y: box.y + (box.height - size.height) / 2,
  });
}

function drawText(page: PDFPage, font: PDFFont, glyphs: Set<number>, raw: string, style: CertificateTextBox, box: Box) {
  const text = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if ([...text].some((char) => !glyphs.has(char.codePointAt(0)!))) {
    throw new Error('The certificate font does not support all characters. Upload a font with the required characters.');
  }
  const channels = style.color.slice(1).match(/../g)!.map((channel) => parseInt(channel, 16) / 255);
  const color = rgb(channels[0], channels[1], channels[2]);
  const words = text.split(' ');
  for (let size = style.size; size >= 5; size -= 0.5) {
    if (words.some((word) => font.widthOfTextAtSize(word, size) > box.width)) continue;
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.length - 1;
      const candidate = last < 0 ? word : `${lines[last]} ${word}`;
      if (last < 0 || font.widthOfTextAtSize(candidate, size) > box.width) lines.push(word);
      else lines[last] = candidate;
    }
    const glyphHeight = font.heightAtSize(size, { descender: false });
    const lineHeight = Math.max(size * 1.15, font.heightAtSize(size));
    const total = lines.length * lineHeight;
    if (total > box.height) continue;
    let y = box.y + (box.height + total) / 2 - glyphHeight;
    for (const line of lines) {
      const remaining = box.width - font.widthOfTextAtSize(line, size);
      const x = box.x + (style.align === 'left' ? 0 : style.align === 'right' ? remaining : remaining / 2);
      page.drawText(line, { x, y, font, size, color });
      y -= lineHeight;
    }
    return;
  }
  throw new Error('Certificate text does not fit. Enlarge the field or adjust the font.');
}
