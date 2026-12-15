import { NextResponse } from 'next/server';
import { prisma, runSerializable } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessCourse } from '@/lib/course-access';
import { ensureAutoQuizForCourse, isSelfPacedDelivery } from '@/lib/auto-quiz';
import { issueCertificateIfEligible } from '@/lib/issue-certificate';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { lessonId, source } = body;

    if (!lessonId) return NextResponse.json({ error: 'Lesson ID required' }, { status: 400 });

    const target = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { module: { select: { course: { select: { id: true, deliveryMethod: true } } } } },
    });
    if (!target) return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
    const { id: courseId, deliveryMethod } = target.module.course;
    if (!(await canAccessCourse(user, courseId))) {
      return NextResponse.json({ error: 'Enrol in this course to track progress' }, { status: 403 });
    }

    const progressPercent = Math.max(
      0,
      Math.min(100, Number(body.progressPercent ?? (body.isCompleted ? 100 : 0)))
    );
    const lastPosition = Number.isFinite(Number(body.lastPosition))
      ? Math.max(0, Math.floor(Number(body.lastPosition)))
      : 0;

    const result = await runSerializable(async (tx) => {
      const lessonKey = { userId: user.userId, lessonId };
      const where = { userId_lessonId: lessonKey };
      const existing = await tx.learnerProgress.findUnique({ where });
      const isCompleted = source === 'manual' && typeof body.isCompleted === 'boolean'
        ? body.isCompleted
        : Boolean(existing?.isCompleted) || body.isCompleted === true || progressPercent >= 85 || source === 'download';
      const now = new Date();
      const completedAt = isCompleted ? existing?.completedAt || now : null;
      const record = await tx.learnerProgress.upsert({
        where,
        update: { isCompleted, completedAt },
        create: { ...lessonKey, isCompleted, completedAt },
      });

      if (source === 'video' && lastPosition > 0) {
        const videoProgress = {
          watchedSeconds: lastPosition,
          completionPercent: Math.max(progressPercent, isCompleted ? 100 : 0),
          isCompleted,
          lastWatchedPosition: lastPosition,
        };
        await tx.videoProgress.upsert({
          where,
          update: videoProgress,
          create: { ...lessonKey, ...videoProgress },
        });
      }

      const totalLessons = await tx.lesson.count({
        where: { module: { courseId } },
      });
      const completedCount = await tx.learnerProgress.count({
        where: {
          userId: user.userId,
          isCompleted: true,
          lesson: { module: { courseId } },
        },
      });

      const courseProgressPercent = totalLessons > 0 ? (completedCount / totalLessons) * 100 : 0;
      const courseComplete = totalLessons > 0 && completedCount === totalLessons;
      const enrolmentWhere = { userId: user.userId, courseId };

      const enrolments = await tx.enrolment.updateMany({
        where: enrolmentWhere,
        data: {
          progressPercent: courseProgressPercent,
          isCompleted: courseComplete,
          ...(courseComplete ? {} : { completedAt: null }),
        },
      });
      let certificateIssued = false;
      if (courseComplete && enrolments.count > 0) {
        await tx.enrolment.updateMany({
          where: { ...enrolmentWhere, completedAt: null },
          data: { completedAt: now },
        });
        const certificate = await issueCertificateIfEligible(tx, enrolmentWhere);
        certificateIssued = certificate.issued;
      }

      return {
        record,
        progressPercent: isCompleted ? 100 : progressPercent,
        courseProgressPercent,
        courseComplete,
        certificateIssued,
      };
    });

    let quizUnlocked = null;
    if (result.courseComplete && isSelfPacedDelivery(deliveryMethod)) {
      try {
        quizUnlocked = await ensureAutoQuizForCourse(courseId);
      } catch (e) {
        console.warn('Auto quiz unlock failed:', e);
      }
    }
    return NextResponse.json({
      success: true,
      ...result,
      quizUnlocked: quizUnlocked
        ? { id: quizUnlocked.id, title: quizUnlocked.title, code: quizUnlocked.code }
        : null,
    });
  } catch (error) {
    console.error('Progress update error:', error);
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
  }
}
