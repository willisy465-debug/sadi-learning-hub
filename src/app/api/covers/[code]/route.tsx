import { ImageResponse } from 'next/og';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: { code: string } }
) {
  const raw = decodeURIComponent(params.code || '').trim();
  let title = raw || 'SADI Programme';
  let code = raw.slice(0, 24).toUpperCase();
  let category = 'Executive programme';

  try {
    const course = await prisma.course.findFirst({
      where: {
        OR: [{ code: raw }, { slug: raw.toLowerCase() }, { code: raw.toUpperCase() }],
      },
      include: { category: true },
    });
    if (course) {
      title = course.title;
      code = course.code;
      category = course.category?.name || category;
    }
  } catch {
    /* still render a branded cover */
  }

  const lines: string[] = [];
  const words = title.split(/\s+/);
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > 28 && current) {
      lines.push(current);
      current = word;
      if (lines.length >= 3) break;
    } else {
      current = next;
    }
  }
  if (lines.length < 3 && current) lines.push(current);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: 'linear-gradient(135deg, #1B2A4A 0%, #2B3960 55%, #365E49 100%)',
          color: 'white',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              width: 72,
              height: 6,
              background: '#A2CEB7',
              borderRadius: 4,
            }}
          />
          <div
            style={{
              fontSize: 20,
              letterSpacing: 4,
              fontWeight: 700,
              color: '#A2CEB7',
              fontFamily: 'Arial, sans-serif',
            }}
          >
            SADI
          </div>
          <div
            style={{
              fontSize: 18,
              color: 'rgba(255,255,255,0.75)',
              fontFamily: 'Arial, sans-serif',
              textTransform: 'uppercase',
            }}
          >
            {category.slice(0, 48)}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {lines.map((line) => (
            <div key={line} style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.15 }}>
              {line}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 22, fontFamily: 'monospace', opacity: 0.9 }}>{code}</div>
          <div style={{ fontSize: 16, color: '#A2CEB7', fontFamily: 'Arial, sans-serif' }}>
            Southern Africa Development Institute
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 675 }
  );
}
