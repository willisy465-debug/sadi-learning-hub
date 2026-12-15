// Start the app against a disposable local Postgres database before running:
// npx tsx scripts/test-certificate-flow.ts
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';
import { extractText } from 'unpdf';
import { defaultCertificateLayout } from '../src/lib/certificate-layout';

const app = new URL(process.env.CERTIFICATE_TEST_URL || 'http://localhost:3000');
const db = new URL(process.env.DATABASE_URL || 'http://invalid');
const loopback = ['localhost', '127.0.0.1', '[::1]'];
if (!loopback.includes(app.hostname) || !loopback.includes(db.hostname)) {
  throw new Error('Set DATABASE_URL and CERTIFICATE_TEST_URL to a disposable local database and app.');
}

const prisma = new PrismaClient();
const prefix = `cert-smoke-${randomUUID()}`;
const password = randomUUID();

async function post(path: string, data: object, cookie?: string) {
  return fetch(new URL(path, app), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(data),
  });
}

async function login(email: string) {
  const response = await post('/api/auth/login', { email, password });
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie?.startsWith('sadi_token='));
  return cookie!;
}

async function main() {
  const category = await prisma.courseCategory.create({ data: { name: prefix, slug: prefix } });
  const course = await prisma.course.create({
    data: {
      code: prefix, slug: prefix, title: 'Certificate Smoke Test', shortDescription: 'Test',
      fullDescription: 'Test', categoryId: category.id, deliveryMethod: 'FACE_TO_FACE', cpdPoints: 5,
    },
  });
  const cohort = await prisma.cohort.create({
    data: { courseId: course.id, code: prefix, name: prefix, startDate: new Date(), endDate: new Date() },
  });
  const module = await prisma.module.create({ data: { courseId: course.id, title: 'Test module' } });
  const lesson = await prisma.lesson.create({ data: { moduleId: module.id, title: 'Test lesson' } });
  const exam = await prisma.examination.create({ data: { courseId: course.id, code: prefix, title: 'Final quiz', description: 'Test' } });
  const question = await prisma.question.create({
    data: {
      examinationId: exam.id, questionText: 'Test question',
      options: { create: [{ optionText: 'Correct', isCorrect: true }, { optionText: 'Incorrect' }] },
    },
    include: { options: true },
  });
  const passwordHash = await bcrypt.hash(password, 10);
  const directorRole = await prisma.role.upsert({
    where: { code: 'PROGRAMME_DIRECTOR' },
    create: { code: 'PROGRAMME_DIRECTOR', name: 'Director', description: 'Test' },
    update: {},
  });
  const director = await prisma.user.create({
    data: {
      email: `${prefix}-director@example.com`, firstName: 'Test', lastName: 'Director', country: 'Kenya',
      passwordHash, userRoles: { create: { roleId: directorRole.id } },
    },
  });
  const adminCookie = await login(director.email);
  const active = await prisma.certificateTemplate.findFirst({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  const signature = new Uint8Array(await QRCode.toBuffer('signature fixture', { width: 96 }));
  async function sendTemplate(mode: string, activeId: string, label: string, cookie: string) {
    const original = await PDFDocument.create();
    const page = original.addPage([842, 595]);
    page.drawText(label, { x: 250, y: 440 });
    const form = new FormData();
    form.set('pdf', new Blob([Buffer.from(await original.save())], { type: 'application/pdf' }), 'template.pdf');
    form.set('director', new Blob([signature], { type: 'image/png' }), 'director.png');
    form.set('administration', new Blob([signature], { type: 'image/png' }), 'administration.png');
    form.set('layout', JSON.stringify(defaultCertificateLayout));
    form.set('activeId', activeId);
    form.set('mode', mode);
    form.set('name', label);
    return fetch(new URL('/api/admin/certificate-template', app), { method: 'POST', headers: { Cookie: cookie }, body: form });
  }
  const preview = await sendTemplate('preview', active?.id || '', 'Original design one', adminCookie);
  assert.equal(preview.status, 200, await preview.clone().text());
  assert.match((await extractText(new Uint8Array(await preview.arrayBuffer()), { mergePages: true })).text, /Sample Learner/);
  const activation = await sendTemplate('save', active?.id || '', 'Original design one', adminCookie);
  assert.equal(activation.status, 201, await activation.clone().text());
  const originalId = (await activation.json()).id;
  let templateId = originalId;
  let firstCertificate: { id: string; cookie: string } | undefined;

  for (const order of ['finish-first', 'pass-first', 'simultaneous'] as const) {
    const user = await prisma.user.create({
      data: { email: `${prefix}-${order}@example.com`, firstName: 'Test', lastName: order, country: 'Kenya', passwordHash },
    });
    const enrolment = await prisma.enrolment.create({ data: { userId: user.id, courseId: course.id, cohortId: cohort.id } });
    const cookie = await login(user.email);

    const finish = async () => {
      const response = await post('/api/learner/progress', { lessonId: lesson.id, source: 'manual', isCompleted: true }, cookie);
      assert.equal(response.status, 200, await response.clone().text());
      const result = await response.json();
      assert.equal(result.courseComplete, true);
      return result;
    };
    const submit = async (pass: boolean) => {
      const attempt = await prisma.examAttempt.create({ data: { examinationId: exam.id, userId: user.id } });
      const body = {
        examinationId: exam.id,
        attemptId: attempt.id,
        answers: { [question.id]: { selectedOptionId: question.options.find((option) => option.isCorrect === pass)?.id } },
      };
      const response = await post('/api/learner/exams/submit', body, cookie);
      assert.equal(response.status, 200, await response.clone().text());
      const result = await response.json();
      assert.equal(result.isPassed, pass);
      return { result, repeat: () => post('/api/learner/exams/submit', body, cookie) };
    };
    const count = () => prisma.certificate.count({ where: { userId: user.id, courseId: course.id } });

    if (order === 'finish-first') {
      assert.equal((await finish()).certificateIssued, false);
      assert.equal((await submit(false)).result.certificateVerificationUrl, null);
      assert.equal(await count(), 0);
      const { result, repeat } = await submit(true);
      assert.equal(result.certificateIssued, true);
      assert.match(result.certificateVerificationUrl, /^\/verify\//);
      assert.equal((await repeat()).status, 409);
      const secondPass = await submit(true);
      assert.equal(secondPass.result.certificateIssued, false);
      assert.equal(secondPass.result.certificateVerificationUrl, result.certificateVerificationUrl);
    } else if (order === 'pass-first') {
      assert.equal((await submit(true)).result.certificateVerificationUrl, null);
      assert.equal(await count(), 0);
      assert.equal((await finish()).certificateIssued, true);
    } else {
      await Promise.all([finish(), submit(true)]);
    }

    assert.equal((await finish()).certificateIssued, false);
    assert.equal(await count(), 1);
    const cert = await prisma.certificate.findFirstOrThrow({ where: { userId: user.id, courseId: course.id } });
    assert.equal(cert.learnerName, `Test ${order}`);
    assert.equal(cert.courseTitle, course.title);
    assert.equal(cert.cpdPoints, 5);
    assert.equal(cert.templateId, templateId);
    assert.equal((await prisma.enrolment.findUniqueOrThrow({ where: { id: enrolment.id } })).certificateId, cert.id);
    assert.equal(await prisma.auditLog.count({ where: { entityId: cert.id, action: 'CERTIFICATE_GENERATED' } }), 1);

    const list = await fetch(new URL('/learner/certificates', app), { headers: { Cookie: cookie! } });
    assert.equal(list.status, 200);
    const listHtml = await list.text();
    assert.ok(listHtml.includes(cert.certificateNumber), 'Certificate is listed for the learner');
    assert.match(listHtml, /Download PDF/);
    const verify = await fetch(new URL(`/verify/${cert.verificationCode}`, app));
    assert.equal(verify.status, 200);
    const pageHtml = await verify.text();
    assert.match(pageHtml, /This certificate is authentic/);
    assert.ok(!pageHtml.includes(user.email), 'Learner email is private');
    const byNumber = await fetch(new URL(`/verify?code=${cert.certificateNumber.toLowerCase()}`, app));
    assert.match(await byNumber.text(), /This certificate is authentic/);

    const download = (id: string, learnerCookie: string) =>
      fetch(new URL(`/api/learner/certificates/${id}/pdf`, app), { headers: { Cookie: learnerCookie } });
    const pdf = await download(cert.id, cookie);
    assert.equal(pdf.status, 200, await pdf.clone().text());
    assert.match(pdf.headers.get('content-disposition') || '', /attachment/);
    const pdfBytes = new Uint8Array(await pdf.arrayBuffer());
    assert.deepEqual((await PDFDocument.load(pdfBytes)).getPage(0).getSize(), { width: 842, height: 595 });
    const { text } = await extractText(pdfBytes, { mergePages: true });
    for (const value of [cert.learnerName, cert.courseTitle, cert.certificateNumber,
      order === 'finish-first' ? 'Original design one' : 'Original design two']) {
      assert.ok(text.includes(value), `PDF contains ${value}: ${text}`);
    }

    if (order === 'finish-first') {
      assert.equal((await sendTemplate('save', originalId, 'Unauthorized design', cookie)).status, 403);
      firstCertificate = { id: cert.id, cookie };
      const replacement = await sendTemplate('save', originalId, 'Original design two', adminCookie);
      assert.equal(replacement.status, 201, await replacement.clone().text());
      templateId = (await replacement.json()).id;
    } else if (firstCertificate) {
      assert.equal((await download(firstCertificate.id, cookie)).status, 404);
      const previous = await download(firstCertificate.id, firstCertificate.cookie);
      assert.equal(previous.status, 200);
      assert.match((await extractText(new Uint8Array(await previous.arrayBuffer()), { mergePages: true })).text, /Original design one/);
    }
    console.log(`Passed: ${order}`);
  }
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
