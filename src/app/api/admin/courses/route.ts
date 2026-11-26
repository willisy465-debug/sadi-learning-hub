import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, logAuditEvent } from '@/lib/auth';
import { canManageCourses } from '@/lib/rbac';
import { ensureDefaultCategories, resolveCourseCategory } from '@/lib/auto-category';
import {
  persistCourseCoverImage,
  isBrokenOrMissingCover,
} from '@/lib/auto-course-image';
import { allocateCourseCode } from '@/lib/auto-course-code';
import { ensureAutoQuizForCourse, isSelfPacedDelivery } from '@/lib/auto-quiz';
import { buildLearningObjectivesText } from '@/lib/course-learning-outcomes';
import { buildShortDescription } from '@/lib/auto-course-meta';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const courses = await prisma.course.findMany({
      include: { category: true, modules: { include: { lessons: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ courses });
  } catch (error: any) {
    console.error('Admin courses list error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load courses' }, { status: 500 });
  }
}

/** Delete an uploaded course and its related learner/commerce records. */
export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');
    if (!id) {
      try {
        const body = await request.json();
        id = body?.id || null;
      } catch {
        /* no body */
      }
    }
    if (!id) {
      return NextResponse.json({ error: 'Course id is required' }, { status: 400 });
    }

    const course = await prisma.course.findUnique({
      where: { id },
      select: { id: true, code: true, title: true },
    });
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Enrolments (no cascade from Course)
      await tx.enrolment.deleteMany({ where: { courseId: id! } });

      // Certificates + verifications (verification cascades from certificate)
      await tx.certificate.deleteMany({ where: { courseId: id! } });

      // Registrations and linked invoices/payments
      const registrations = await tx.registration.findMany({
        where: { courseId: id! },
        select: { id: true },
      });
      const registrationIds = registrations.map((r) => r.id);
      if (registrationIds.length) {
        const invoices = await tx.invoice.findMany({
          where: { registrationId: { in: registrationIds } },
          select: { id: true },
        });
        const invoiceIds = invoices.map((i) => i.id);
        if (invoiceIds.length) {
          await tx.payment.deleteMany({ where: { invoiceId: { in: invoiceIds } } });
          await tx.invoice.deleteMany({ where: { id: { in: invoiceIds } } });
        }
        // Payments may also link directly to registration
        await tx.payment.deleteMany({ where: { registrationId: { in: registrationIds } } });
        await tx.registration.deleteMany({ where: { id: { in: registrationIds } } });
      }

      // Course cascades modules/lessons/cohorts/examinations
      await tx.course.delete({ where: { id: id! } });
    });

    await logAuditEvent(
      user.email,
      'COURSE_DELETE',
      'COURSE',
      `Deleted course ${course.code}: "${course.title}"`,
      user.userId,
      course.id
    );

    return NextResponse.json({ success: true, deleted: { id: course.id, code: course.code } });
  } catch (error: any) {
    console.error('Admin course delete error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete course' }, { status: 500 });
  }
}

/** Admin course edits: metadata, pricing, category, publish state, cover refresh. */
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await request.json();
    const {
      id,
      code,
      title,
      shortDescription,
      fullDescription,
      categoryId,
      deliveryMethod,
      durationDays,
      cpdPoints,
      priceZar,
      priceUsd,
      isPublished,
      videoUrl,
      promotionalVideoUrl,
      hasHdStream,
      regenerateImage,
    } = body;
    if (!id) {
      return NextResponse.json({ error: 'Course id is required' }, { status: 400 });
    }

    const existing = await prisma.course.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const data: Record<string, unknown> = {};

    if (typeof title === 'string' && title.trim()) data.title = title.trim();
    if (typeof shortDescription === 'string' && shortDescription.trim()) {
      data.shortDescription = shortDescription.trim();
    }
    if (typeof fullDescription === 'string' && fullDescription.trim()) {
      data.fullDescription = fullDescription.trim();
    } else if (typeof shortDescription === 'string' && shortDescription.trim() && !existing.fullDescription) {
      data.fullDescription = shortDescription.trim();
    }
    if (typeof deliveryMethod === 'string' && deliveryMethod.trim()) {
      data.deliveryMethod = deliveryMethod.trim();
    }
    if (durationDays !== undefined && durationDays !== null && durationDays !== '') {
      data.durationDays = parseInt(String(durationDays), 10) || existing.durationDays;
    }
    if (cpdPoints !== undefined && cpdPoints !== null && cpdPoints !== '') {
      const parsed = parseInt(String(cpdPoints), 10);
      data.cpdPoints = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } else if (cpdPoints === 0 || cpdPoints === '0') {
      data.cpdPoints = 0;
    }
    if (typeof hasHdStream === 'boolean') {
      data.hasHdStream = hasHdStream;
    }
    if (priceZar !== undefined && priceZar !== null && priceZar !== '') {
      data.priceZar = Number(priceZar);
    }
    if (priceUsd !== undefined && priceUsd !== null && priceUsd !== '') {
      data.priceUsd = Number(priceUsd);
    }
    if (typeof isPublished === 'boolean') {
      data.isPublished = isPublished;
    }

    const nextVideo = promotionalVideoUrl ?? videoUrl;
    if (typeof nextVideo === 'string') {
      data.promotionalVideoUrl = nextVideo.trim() || null;
      // Uploading/pasting a real stream URL implies HD unless explicitly cleared
      if (data.promotionalVideoUrl && hasHdStream === undefined) {
        data.hasHdStream = true;
      }
      if (!data.promotionalVideoUrl && hasHdStream === false) {
        data.hasHdStream = false;
      }
    }

    if (categoryId) {
      const category = await prisma.courseCategory.findUnique({ where: { id: String(categoryId) } });
      if (!category) {
        return NextResponse.json({ error: 'Selected course category was not found.' }, { status: 400 });
      }
      data.categoryId = category.id;
    }

    if (typeof code === 'string' && code.trim()) {
      const nextCode = code.trim().toUpperCase().replace(/\s+/g, '-');
      if (nextCode !== existing.code) {
        const clash = await prisma.course.findUnique({ where: { code: nextCode } });
        if (clash && clash.id !== existing.id) {
          return NextResponse.json({ error: `Course code ${nextCode} is already in use.` }, { status: 400 });
        }
        data.code = nextCode;
        data.slug = nextCode.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      }
    }

    const categoryForCover =
      (data.categoryId
        ? await prisma.courseCategory.findUnique({ where: { id: String(data.categoryId) } })
        : null) || existing.category;

    const titleChanged = typeof data.title === 'string' && data.title !== existing.title;
    const categoryChanged = typeof data.categoryId === 'string' && data.categoryId !== existing.categoryId;
    const descriptionChanged =
      typeof data.shortDescription === 'string' && data.shortDescription !== existing.shortDescription;
    if (
      regenerateImage ||
      isBrokenOrMissingCover(existing.featuredImage) ||
      ((titleChanged || categoryChanged) && body.refreshCoverOnEdit)
    ) {
      data.featuredImage = await persistCourseCoverImage({
        title: String(data.title || existing.title),
        code: String(data.code || existing.code),
        categoryName: categoryForCover?.name,
        categorySlug: categoryForCover?.slug,
        shortDescription: String(data.shortDescription || existing.shortDescription || ''),
        seed: String(data.code || existing.code),
      });
    }

    if (titleChanged || categoryChanged || descriptionChanged || !existing.learningObjectives) {
      data.learningObjectives = buildLearningObjectivesText({
        title: String(data.title || existing.title),
        shortDescription: String(data.shortDescription || existing.shortDescription || ''),
        cpdPoints: Number(data.cpdPoints ?? existing.cpdPoints) || 0,
        deliveryMethod: String(data.deliveryMethod || existing.deliveryMethod || ''),
        category: categoryForCover,
      });
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    const course = await prisma.course.update({
      where: { id },
      data,
      include: { category: true, modules: { include: { lessons: true } } },
    });

    await logAuditEvent(
      user.email,
      'COURSE_UPDATE',
      'COURSE',
      `Updated course ${course.code}: "${course.title}"`,
      user.userId,
      course.id
    );

    return NextResponse.json({ success: true, course });
  } catch (error: any) {
    console.error('Admin course update error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update course' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized. Course management access required.' }, { status: 403 });
    }

    const {
      code,
      title,
      shortDescription,
      fullDescription,
      categoryId,
      deliveryMethod,
      durationDays,
      cpdPoints,
      priceZar,
      priceUsd,
      videoUrl,
      hasHdStream,
      moduleTitle,
      lessonTitle,
      meetingPlatform,
      meetingUrl,
      documents = [],
      curriculum = null,
    } = await request.json();

    if (!title) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }

    await ensureDefaultCategories();

    const docList = Array.isArray(documents) ? documents.filter((d: any) => d?.url) : [];
    const parsedModules = Array.isArray(curriculum?.modules) ? curriculum.modules : [];
    const curriculumText = parsedModules
      .map((m: any) =>
        [m.title, ...(Array.isArray(m.lessons) ? m.lessons.map((l: any) => l.title) : [])].join(' ')
      )
      .join(' ');

    let category = categoryId
      ? await prisma.courseCategory.findUnique({ where: { id: String(categoryId) } })
      : null;
    if (!category) {
      category = await resolveCourseCategory({
        title,
        shortDescription: shortDescription || '',
        curriculumText,
        deliveryMethod,
      });
    }

    const resolvedShortDescription =
      (typeof shortDescription === 'string' && shortDescription.trim()) ||
      buildShortDescription({
        title,
        categoryName: category.name,
        categoryDescription: category.description,
        curriculum: curriculum?.modules
          ? {
              sourceName: title,
              headingCount: parsedModules.length,
              modules: parsedModules,
            }
          : null,
      });

    const resolvedCode = await allocateCourseCode({
      categorySlug: category.slug,
      categoryName: category.name,
      preferredCode: code,
    });
    const slug = resolvedCode.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const featuredImage = await persistCourseCoverImage({
      title,
      code: resolvedCode,
      categoryName: category.name,
      categorySlug: category.slug,
      shortDescription: resolvedShortDescription,
      seed: resolvedCode,
    });

    let modulesCreate: any[];

    if (parsedModules.length > 0) {
      modulesCreate = parsedModules.map((mod: any, mIdx: number) => {
        const lessons = Array.isArray(mod.lessons) ? mod.lessons : [];
        const lessonCreates = lessons.map((lesson: any, lIdx: number) => ({
          title: lesson.title || `Lesson ${lIdx + 1}`,
          summary: lesson.summary || undefined,
          contentType: lesson.contentType || 'RICH_TEXT',
          textContent: lesson.textContent || undefined,
          assetUrl: lesson.assetUrl || undefined,
          videoUrl: lesson.contentType === 'VIDEO' ? lesson.videoUrl || videoUrl : undefined,
          durationMinutes: lesson.durationMinutes || 10,
          displayOrder: lesson.displayOrder || lIdx + 1,
        }));

        // Prepend intro video on first module when a video URL is provided
        if (mIdx === 0 && videoUrl) {
          lessonCreates.unshift({
            title: lessonTitle || 'Welcome video lecture',
            summary: 'Introductory video for this course',
            contentType: 'VIDEO',
            textContent: undefined,
            assetUrl: undefined,
            videoUrl,
            durationMinutes: 45,
            displayOrder: 0,
          });
          lessonCreates.forEach((l: any, i: number) => {
            l.displayOrder = i + 1;
          });
        }

        return {
          title: mod.title || moduleTitle || `Module ${mIdx + 1}`,
          description: mod.description || undefined,
          displayOrder: mod.displayOrder || mIdx + 1,
          lessons: { create: lessonCreates },
        };
      });
    } else {
      const lessonsToCreate: any[] = [];

      if (videoUrl) {
        lessonsToCreate.push({
          title: lessonTitle || 'Lesson 1.1: Core Masterclass Video Lecture',
          summary: 'Comprehensive executive video lecture material uploaded by admin.',
          contentType: 'VIDEO',
          videoUrl,
          durationMinutes: 45,
          displayOrder: 1,
        });
      }

      docList.forEach((doc: any, index: number) => {
        const isPdf =
          String(doc.contentType || '').toUpperCase() === 'PDF' ||
          String(doc.url || '').toLowerCase().endsWith('.pdf') ||
          String(doc.name || '').toLowerCase().endsWith('.pdf');
        lessonsToCreate.push({
          title: doc.name || `Study Material ${index + 1}`,
          summary: isPdf
            ? 'Downloadable PDF study material for self-paced learning.'
            : 'Downloadable Word document for self-paced learning.',
          contentType: isPdf ? 'PDF' : 'DOC',
          assetUrl: doc.url,
          durationMinutes: 10,
          displayOrder: lessonsToCreate.length + 1,
        });
      });

      if (lessonsToCreate.length === 0) {
        lessonsToCreate.push({
          title: lessonTitle || 'Lesson 1.1: Course Orientation',
          summary: 'Orientation and study guidance for this programme.',
          contentType: 'RICH_TEXT',
          textContent: resolvedShortDescription,
          durationMinutes: 10,
          displayOrder: 1,
        });
      }

      modulesCreate = [
        {
          title: moduleTitle || 'Module 1: Course Materials',
          description: 'Core study materials for this programme',
          displayOrder: 1,
          lessons: { create: lessonsToCreate },
        },
      ];
    }

    // Topic-category uploads belong under Online Self-Paced (main catalogue branch)
    const rawMethod = String(deliveryMethod || 'ONLINE_SELF_PACED').trim();
    const method =
      !rawMethod ||
      rawMethod === 'SELF_PACED' ||
      rawMethod === 'SELF_PACED_VIDEOS'
        ? 'ONLINE_SELF_PACED'
        : rawMethod;
    const parsedCpd = parseInt(String(cpdPoints), 10);
    const resolvedCpd = Number.isFinite(parsedCpd) && parsedCpd > 0 ? parsedCpd : 0;
    const resolvedHasHd =
      typeof hasHdStream === 'boolean' ? hasHdStream : Boolean(videoUrl && String(videoUrl).trim());

    const learningObjectives = buildLearningObjectivesText({
      title,
      shortDescription: resolvedShortDescription,
      cpdPoints: resolvedCpd,
      deliveryMethod: method,
      category: { name: category.name },
      modules: parsedModules.length
        ? parsedModules.map((mod: any) => ({
            title: mod.title,
            lessons: Array.isArray(mod.lessons)
              ? mod.lessons.map((lesson: any) => ({ title: lesson.title }))
              : [],
          }))
        : [
            {
              title: moduleTitle || 'Module 1',
              lessons: [
                { title: lessonTitle || undefined },
                ...docList.map((doc: any) => ({ title: doc.name })),
              ].filter((l) => l.title),
            },
          ],
    });

    const newCourse = await prisma.course.create({
      data: {
        code: resolvedCode,
        title,
        slug,
        shortDescription: resolvedShortDescription,
        fullDescription: fullDescription || resolvedShortDescription,
        categoryId: category.id,
        deliveryMethod: method,
        durationDays: parseInt(durationDays) || 5,
        cpdPoints: resolvedCpd,
        priceZar: parseFloat(priceZar) || 0,
        priceUsd: parseFloat(priceUsd) || 0,
        promotionalVideoUrl: videoUrl || undefined,
        hasHdStream: resolvedHasHd,
        featuredImage,
        learningObjectives,
        modules: {
          create: modulesCreate,
        },
      },
      include: {
        category: true,
        modules: { include: { lessons: true } },
        examinations: true,
      },
    });

    let quiz = null;
    if (isSelfPacedDelivery(method)) {
      try {
        quiz = await ensureAutoQuizForCourse(newCourse.id);
      } catch (quizErr) {
        console.warn('Auto-quiz generation deferred:', quizErr);
      }
    }

    if (method === 'INSTRUCTOR_LED_LIVE' || method === 'VIRTUAL_IN_HOUSE') {
      const cohortCode = `${resolvedCode}-COHORT-1`;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 14);
      const endDate = new Date(startDate);
      const days = Number.parseInt(String(durationDays), 10);
      endDate.setDate(endDate.getDate() + (Number.isFinite(days) && days > 0 ? days : 5));

      await prisma.cohort.create({
        data: {
          courseId: newCourse.id,
          code: cohortCode,
          name: `Inaugural Online Session - ${resolvedCode}`,
          deliveryMethod: method,
          startDate,
          endDate,
          location: 'Online',
          meetingPlatform: meetingPlatform || 'ZOOM',
          meetingUrl: meetingUrl || undefined,
        },
      });
    }

    await logAuditEvent(
      user.email,
      'COURSE_CREATE',
      'COURSE',
      `Admin created course ${resolvedCode}: "${title}" · category ${category.name} · ${modulesCreate.length} modules${quiz ? ' · auto quiz ready' : ''}`,
      user.userId,
      newCourse.id
    );

    return NextResponse.json({
      success: true,
      course: newCourse,
      auto: {
        code: resolvedCode,
        category: { id: category.id, name: category.name, slug: category.slug },
        featuredImage,
        quizGenerated: Boolean(quiz),
        quizId: quiz?.id || null,
      },
    });
  } catch (error: any) {
    console.error('Super Admin Course Upload Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to upload course material' }, { status: 500 });
  }
}
