import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, logAuditEvent } from '@/lib/auth';
import { canManageCourses } from '@/lib/rbac';
import { ensureDefaultCategories, resolveCourseCategory } from '@/lib/auto-category';
import { allocateCourseCode } from '@/lib/auto-course-code';
import { persistCourseCoverImage } from '@/lib/auto-course-image';
import { parseDocumentBuffer, type CurriculumOutline } from '@/lib/curriculum-parser';
import {
  buildShortDescription,
  curriculumTextBlob,
  titleFromCurriculum,
  titleFromFilename,
} from '@/lib/auto-course-meta';
import { buildLearningObjectivesText } from '@/lib/course-learning-outcomes';
import { ensureAutoQuizForCourse, isSelfPacedDelivery } from '@/lib/auto-quiz';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 300;

type BulkDoc = {
  url?: string;
  name?: string;
  contentType?: string;
  /** Nested document from the admin preview UI */
  document?: { url: string; name?: string; contentType?: string };
  /** Optional overrides from the preview UI */
  title?: string;
  shortDescription?: string;
  categoryId?: string;
};

async function fetchDocumentBytes(url: string): Promise<Buffer> {
  if (url.startsWith('/')) {
    const base =
      process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
    const res = await fetch(`${base}${url}`);
    if (!res.ok) throw new Error(`Failed to download document (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download document (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

function modulesFromOutline(outline: CurriculumOutline, doc: BulkDoc) {
  if (outline.modules?.length) {
    return outline.modules.map((mod, mIdx) => ({
      title: mod.title || `Module ${mIdx + 1}`,
      description: mod.description || undefined,
      displayOrder: mod.displayOrder || mIdx + 1,
      lessons: {
        create: (mod.lessons || []).map((lesson, lIdx) => ({
          title: lesson.title || `Lesson ${lIdx + 1}`,
          summary: lesson.summary || undefined,
          contentType: lesson.contentType || 'RICH_TEXT',
          textContent: lesson.textContent || undefined,
          assetUrl: lesson.assetUrl || doc.url,
          durationMinutes: lesson.durationMinutes || 10,
          displayOrder: lesson.displayOrder || lIdx + 1,
        })),
      },
    }));
  }

  const isPdf =
    String(doc.contentType || '').toUpperCase() === 'PDF' ||
    String(doc.name || '').toLowerCase().endsWith('.pdf') ||
    String(doc.url || '').toLowerCase().endsWith('.pdf');

  return [
    {
      title: 'Module 1: Course Materials',
      description: `Study pack from ${doc.name || 'document'}`,
      displayOrder: 1,
      lessons: {
        create: [
          {
            title: doc.name || 'Study Material',
            summary: 'Downloadable study document',
            contentType: isPdf ? 'PDF' : 'DOC',
            assetUrl: doc.url,
            durationMinutes: 15,
            displayOrder: 1,
          },
        ],
      },
    },
  ];
}

/** Preview: parse each document and propose title, category, short description. */
export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await request.json();
    const documents: BulkDoc[] = Array.isArray(body.documents) ? body.documents : [];
    if (!documents.length) {
      return NextResponse.json({ error: 'Drop at least one PDF or Word file.' }, { status: 400 });
    }

    await ensureDefaultCategories();

    const proposals = [];
    for (const doc of documents) {
      if (!doc?.url) continue;
      const name = doc.name || 'document.pdf';
      try {
        const buffer = await fetchDocumentBytes(doc.url);
        const outline = await parseDocumentBuffer(buffer, name, doc.url);
        const title = titleFromCurriculum(outline, name);
        const category = await resolveCourseCategory({
          title,
          curriculumText: curriculumTextBlob(outline),
          shortDescription: name,
        });
        const shortDescription = buildShortDescription({
          title,
          categoryName: category.name,
          categoryDescription: category.description,
          curriculum: outline,
        });

        proposals.push({
          document: { url: doc.url, name, contentType: doc.contentType || 'PDF' },
          title,
          shortDescription,
          categoryId: category.id,
          categoryName: category.name,
          categorySlug: category.slug,
          moduleCount: outline.modules.length,
          lessonCount: outline.modules.reduce((n, m) => n + (m.lessons?.length || 0), 0),
          status: 'ready' as const,
        });
      } catch (err: any) {
        proposals.push({
          document: { url: doc.url, name, contentType: doc.contentType || 'PDF' },
          title: titleFromFilename(name),
          shortDescription: buildShortDescription({ title: titleFromFilename(name) }),
          categoryId: null,
          categoryName: null,
          categorySlug: null,
          moduleCount: 0,
          lessonCount: 0,
          status: 'error' as const,
          error: err?.message || 'Failed to parse document',
        });
      }
    }

    return NextResponse.json({ success: true, proposals });
  } catch (error: any) {
    console.error('Bulk preview error:', error);
    return NextResponse.json({ error: error.message || 'Bulk preview failed' }, { status: 500 });
  }
}

/** Create one course per document using auto (or overridden) metadata. */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await request.json();
    const items: BulkDoc[] = Array.isArray(body.courses)
      ? body.courses
      : Array.isArray(body.documents)
        ? body.documents
        : [];
    if (!items.length) {
      return NextResponse.json({ error: 'No courses to create.' }, { status: 400 });
    }

    await ensureDefaultCategories();

    // Uploaded catalogue courses always land under Online Self-Paced (main branch)
    const deliveryMethod = 'ONLINE_SELF_PACED';
    const priceZar = parseFloat(body.priceZar) || 0;
    const priceUsd = parseFloat(body.priceUsd) || 0;
    const cpdPoints = Number.isFinite(parseInt(String(body.cpdPoints), 10))
      ? Math.max(0, parseInt(String(body.cpdPoints), 10))
      : 0;
    const durationDays = parseInt(String(body.durationDays), 10) || 5;

    const created = [];
    const errors = [];

    for (const item of items) {
      const doc = item.document || item;
      if (!doc?.url) {
        errors.push({ name: item.name || 'unknown', error: 'Missing document URL' });
        continue;
      }
      const name = doc.name || item.name || 'document.pdf';

      try {
        const buffer = await fetchDocumentBytes(doc.url);
        const outline = await parseDocumentBuffer(buffer, name, doc.url);
        const title =
          String(item.title || '').trim() || titleFromCurriculum(outline, name);

        let category =
          item.categoryId
            ? await prisma.courseCategory.findUnique({ where: { id: String(item.categoryId) } })
            : null;
        if (!category) {
          category = await resolveCourseCategory({
            title,
            shortDescription: item.shortDescription || '',
            curriculumText: curriculumTextBlob(outline),
          });
        }

        const shortDescription =
          String(item.shortDescription || '').trim() ||
          buildShortDescription({
            title,
            categoryName: category.name,
            categoryDescription: category.description,
            curriculum: outline,
          });

        const resolvedCode = await allocateCourseCode({
          categorySlug: category.slug,
          categoryName: category.name,
        });
        const slug = resolvedCode.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

        const featuredImage = await persistCourseCoverImage({
          title,
          code: resolvedCode,
          categoryName: category.name,
          categorySlug: category.slug,
          shortDescription,
          seed: resolvedCode,
        });

        const modulesCreate = modulesFromOutline(outline, {
          url: doc.url,
          name,
          contentType: doc.contentType,
        });

        const learningObjectives = buildLearningObjectivesText({
          title,
          shortDescription,
          cpdPoints,
          deliveryMethod,
          category: { name: category.name },
          modules: outline.modules.map((m) => ({
            title: m.title,
            lessons: (m.lessons || []).map((l) => ({ title: l.title })),
          })),
        });

        const course = await prisma.course.create({
          data: {
            code: resolvedCode,
            title,
            slug,
            shortDescription,
            fullDescription: shortDescription,
            categoryId: category.id,
            deliveryMethod,
            durationDays,
            cpdPoints,
            priceZar,
            priceUsd,
            hasHdStream: false,
            featuredImage,
            learningObjectives,
            modules: { create: modulesCreate },
          },
          include: { category: true },
        });

        if (isSelfPacedDelivery(deliveryMethod)) {
          try {
            await ensureAutoQuizForCourse(course.id);
          } catch {
            /* quiz optional */
          }
        }

        await logAuditEvent(
          user.email,
          'COURSE_BULK_CREATE',
          'COURSE',
          `Bulk created ${course.code}: "${course.title}" → ${category.name}`,
          user.userId,
          course.id
        );

        created.push({
          id: course.id,
          code: course.code,
          title: course.title,
          shortDescription: course.shortDescription,
          categoryName: category.name,
          categorySlug: category.slug,
        });
      } catch (err: any) {
        console.error('Bulk create item error:', name, err);
        errors.push({ name, error: err?.message || 'Failed to create course' });
      }
    }

    return NextResponse.json({
      success: created.length > 0,
      created,
      errors,
      message: `Created ${created.length} course(s)${errors.length ? `, ${errors.length} failed` : ''}.`,
    });
  } catch (error: any) {
    console.error('Bulk course create error:', error);
    return NextResponse.json({ error: error.message || 'Bulk upload failed' }, { status: 500 });
  }
}
