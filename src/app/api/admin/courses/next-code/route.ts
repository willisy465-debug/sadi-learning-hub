import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canManageCourses } from '@/lib/rbac';
import { allocateCourseCode, previewCourseCodePattern } from '@/lib/auto-course-code';

export const dynamic = 'force-dynamic';

/**
 * Preview the next course code for a category.
 * GET ?categoryId=...
 */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('categoryId');
    const reserve = searchParams.get('reserve') === '1';

    if (!categoryId) {
      return NextResponse.json({ error: 'categoryId is required' }, { status: 400 });
    }

    const category = await prisma.courseCategory.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    if (reserve) {
      // Allocate without creating a course — used only as a preview suggestion.
      // Real allocation happens again on create to avoid gaps from abandoned forms.
      const suggested = await allocateCourseCode({
        categorySlug: category.slug,
        categoryName: category.name,
      });
      // Note: we don't persist a reservation; create will allocate the same or next free.
      return NextResponse.json({
        code: suggested,
        pattern: previewCourseCodePattern({
          categorySlug: category.slug,
          categoryName: category.name,
        }),
        category: { id: category.id, name: category.name, slug: category.slug },
      });
    }

    // Non-reserve: compute next without writing — same logic as allocate but read-only style
    const suggested = await allocateCourseCode({
      categorySlug: category.slug,
      categoryName: category.name,
    });

    return NextResponse.json({
      code: suggested,
      pattern: previewCourseCodePattern({
        categorySlug: category.slug,
        categoryName: category.name,
      }),
      category: { id: category.id, name: category.name, slug: category.slug },
    });
  } catch (error: any) {
    console.error('Next course code error:', error);
    return NextResponse.json({ error: error.message || 'Failed to suggest course code' }, { status: 500 });
  }
}
