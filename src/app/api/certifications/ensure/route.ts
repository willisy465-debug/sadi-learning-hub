import { NextResponse } from 'next/server';
import { ensureCertificationCourse } from '@/lib/ensure-certification-course';
import { getCertificationBySlug } from '@/lib/certifications-catalog';

export async function POST(request: Request) {
  try {
    const { slug } = await request.json();
    if (!slug) {
      return NextResponse.json({ error: 'Certification slug is required' }, { status: 400 });
    }

    const catalog = getCertificationBySlug(slug);
    if (!catalog) {
      return NextResponse.json({ error: 'Certification not found in catalogue' }, { status: 404 });
    }

    const course = await ensureCertificationCourse(slug);
    if (!course) {
      return NextResponse.json({ error: 'Could not prepare certification programme' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      course: {
        id: course.id,
        code: course.code,
        title: course.title,
        priceZar: course.priceZar,
        priceUsd: course.priceUsd,
        durationDays: course.durationDays,
        cpdPoints: course.cpdPoints,
        slug: course.slug,
      },
      catalog,
    });
  } catch (error: any) {
    console.error('Ensure certification error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to prepare certification for checkout' },
      { status: 500 }
    );
  }
}
