import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  CERTIFICATIONS_CATALOG,
  getCertificationsByBody,
  searchCertifications,
  type CertificationBody,
} from '@/lib/certifications-catalog';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const body = searchParams.get('body')?.toUpperCase() as CertificationBody | undefined;
  const q = searchParams.get('q') || '';

  const list = q
    ? searchCertifications(q, body === 'AAPM' || body === 'GAFM' ? body : undefined)
    : body === 'AAPM' || body === 'GAFM'
      ? getCertificationsByBody(body)
      : CERTIFICATIONS_CATALOG;

  // Overlay admin-managed prices from the database when programmes exist
  let priced = list;
  try {
    const codes = list.map((c) => c.code);
    const slugs = list.map((c) => c.slug);
    const courses = await prisma.course.findMany({
      where: {
        OR: [{ code: { in: codes } }, { slug: { in: slugs } }],
      },
      select: { id: true, code: true, slug: true, priceZar: true, priceUsd: true, isPublished: true },
    });
    const byCode = new Map(courses.map((c) => [c.code, c]));
    const bySlug = new Map(courses.map((c) => [c.slug, c]));

    priced = list.map((cert) => {
      const db = byCode.get(cert.code) || bySlug.get(cert.slug);
      if (!db) return { ...cert, courseId: null, priceManaged: false };
      return {
        ...cert,
        courseId: db.id,
        priceZar: db.priceZar,
        priceUsd: db.priceUsd,
        priceManaged: true,
        isPublished: db.isPublished,
      };
    });
  } catch (e) {
    console.warn('Certification price overlay skipped:', e);
  }

  return NextResponse.json({
    certifications: priced,
    counts: {
      total: CERTIFICATIONS_CATALOG.length,
      aapm: getCertificationsByBody('AAPM').length,
      gafm: getCertificationsByBody('GAFM').length,
    },
  });
}
