import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, logAuditEvent } from '@/lib/auth';
import { canManageCourses } from '@/lib/rbac';
import { persistCourseCoverImage, resolveVisualTopic } from '@/lib/auto-course-image';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Rebuild every programme cover using title-relevant imagery.
 * Body: { force?: boolean, courseId?: string }
 */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    let force = true;
    let courseId: string | undefined;
    try {
      const body = await request.json();
      if (typeof body?.force === 'boolean') force = body.force;
      if (body?.courseId) courseId = String(body.courseId);
    } catch {
      /* empty body = refresh all */
    }

    const courses = await prisma.course.findMany({
      where: courseId ? { id: courseId } : undefined,
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });

    const updated: { code: string; topic: string }[] = [];

    for (const course of courses) {
      if (!force && course.featuredImage && !course.featuredImage.includes('pollinations') && !course.featuredImage.endsWith('.svg')) {
        continue;
      }

      const topic = resolveVisualTopic({
        title: course.title,
        code: course.code,
        categoryName: course.category?.name,
        categorySlug: course.category?.slug,
        shortDescription: course.shortDescription || undefined,
      });

      const featuredImage = await persistCourseCoverImage({
        title: course.title,
        code: course.code,
        categoryName: course.category?.name,
        categorySlug: course.category?.slug,
        shortDescription: course.shortDescription || undefined,
        seed: `${course.code}-${Date.now()}`,
      });

      await prisma.course.update({
        where: { id: course.id },
        data: { featuredImage },
      });

      updated.push({ code: course.code, topic: topic.id });
    }

    await logAuditEvent(
      user.email,
      'COURSE_COVERS_REPAIR',
      'COURSE',
      `Refreshed ${updated.length} relevant programme cover(s)`,
      user.userId
    );

    return NextResponse.json({
      success: true,
      repaired: updated.length,
      codes: updated.map((u) => u.code),
      topics: updated,
    });
  } catch (error: any) {
    console.error('Cover repair error:', error);
    return NextResponse.json({ error: error.message || 'Failed to repair covers' }, { status: 500 });
  }
}
