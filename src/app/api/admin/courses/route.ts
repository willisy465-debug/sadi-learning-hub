import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, logAuditEvent } from '@/lib/auth';
import { canManageCourses } from '@/lib/rbac';
import { ensureDefaultCategories, resolveCourseCategory } from '@/lib/auto-category';
import {
  fallbackCourseImage,
  generateCourseFeaturedImageUrl,
} from '@/lib/auto-course-image';
import { ensureAutoQuizForCourse, isSelfPacedDelivery } from '@/lib/auto-quiz';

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
      deliveryMethod,
      durationDays,
      cpdPoints,
      priceZar,
      priceUsd,
      videoUrl,
      moduleTitle,
      lessonTitle,
      meetingPlatform,
      meetingUrl,
      documents = [],
      curriculum = null,
    } = await request.json();

    if (!code || !title || !shortDescription) {
      return NextResponse.json({ error: 'Code, title, and short description are required.' }, { status: 400 });
    }

    await ensureDefaultCategories();

    const slug = code.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const docList = Array.isArray(documents) ? documents.filter((d: any) => d?.url) : [];
    const parsedModules = Array.isArray(curriculum?.modules) ? curriculum.modules : [];

    const curriculumText = parsedModules
      .map((m: any) => {
        const lessons = Array.isArray(m.lessons) ? m.lessons : [];
        return [m.title, ...lessons.map((l: any) => `${l.title || ''} ${l.summary || ''} ${l.textContent || ''}`)].join(' ');
      })
      .join(' ');

    const category = await resolveCourseCategory({
      title,
      shortDescription,
      fullDescription,
      curriculumText,
      deliveryMethod,
    });

    const featuredImage =
      generateCourseFeaturedImageUrl({
        title,
        categoryName: category.name,
        shortDescription,
        seed: code,
      }) || fallbackCourseImage(category.slug);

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
      const lessonsToCreate: any[] = [
        {
          title: lessonTitle || 'Lesson 1.1: Core Masterclass Video Lecture',
          summary: 'Comprehensive executive video lecture material uploaded by admin.',
          contentType: 'VIDEO',
          videoUrl: videoUrl || 'https://www.youtube.com/embed/dQw4w9WgXcQ',
          durationMinutes: 45,
          displayOrder: 1,
        },
      ];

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
          displayOrder: index + 2,
        });
      });

      modulesCreate = [
        {
          title: moduleTitle || 'Module 1: Executive Foundation & Materials',
          description: 'Core lecture videos and downloadable reading materials',
          displayOrder: 1,
          lessons: { create: lessonsToCreate },
        },
      ];
    }

    const method = deliveryMethod || 'ONLINE_SELF_PACED';

    const newCourse = await prisma.course.create({
      data: {
        code,
        title,
        slug,
        shortDescription,
        fullDescription: fullDescription || shortDescription,
        categoryId: category.id,
        deliveryMethod: method,
        durationDays: parseInt(durationDays) || 5,
        cpdPoints: parseInt(cpdPoints) || 10,
        priceZar: parseFloat(priceZar) || 15000.0,
        priceUsd: parseFloat(priceUsd) || 950.0,
        promotionalVideoUrl: videoUrl || undefined,
        featuredImage,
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
      const cohortCode = `${code}-COHORT-1`;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 14);
      const endDate = new Date(startDate);
      const days = Number.parseInt(String(durationDays), 10);
      endDate.setDate(endDate.getDate() + (Number.isFinite(days) && days > 0 ? days : 5));

      await prisma.cohort.create({
        data: {
          courseId: newCourse.id,
          code: cohortCode,
          name: `Inaugural Online Session - ${code}`,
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
      `Admin created course ${code}: "${title}" · auto category ${category.name} · ${modulesCreate.length} modules${quiz ? ' · auto quiz ready' : ''}`,
      user.userId,
      newCourse.id
    );

    return NextResponse.json({
      success: true,
      course: newCourse,
      auto: {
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
