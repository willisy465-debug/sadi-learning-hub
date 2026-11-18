import { NextResponse } from 'next/server';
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

  return NextResponse.json({
    certifications: list,
    counts: {
      total: CERTIFICATIONS_CATALOG.length,
      aapm: getCertificationsByBody('AAPM').length,
      gafm: getCertificationsByBody('GAFM').length,
    },
  });
}
