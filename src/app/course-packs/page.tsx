import React from 'react';
import { prisma } from '@/lib/prisma';
import { CoursePacksClient } from './CoursePacksClient';

export const dynamic = 'force-dynamic';

export default async function CoursePacksPage({
  searchParams,
}: {
  searchParams?: { course?: string };
}) {
  let courses: {
    id: string;
    code: string;
    title: string;
    priceZar: number;
    priceUsd: number;
    categoryName?: string | null;
  }[] = [];

  try {
    const rows = await prisma.course.findMany({
      where: { isPublished: true },
      include: { category: { select: { name: true } } },
      orderBy: { title: 'asc' },
    });
    courses = rows.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      priceZar: Number(c.priceZar) || 0,
      priceUsd: Number(c.priceUsd) || 0,
      categoryName: c.category?.name || null,
    }));
  } catch (err) {
    console.error('CoursePacksPage error:', err);
  }

  return (
    <div className="bg-white min-h-screen">
      <CoursePacksClient courses={courses} initialCourse={searchParams?.course || ''} />
    </div>
  );
}
