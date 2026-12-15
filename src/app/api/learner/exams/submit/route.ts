import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma, runSerializable } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessCourse } from '@/lib/course-access';
import { issueCertificateIfEligible } from '@/lib/issue-certificate';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { attemptId, examinationId, answers } = await request.json();

    if (!attemptId || !examinationId) {
      return NextResponse.json({ error: 'Attempt ID and Examination ID required' }, { status: 400 });
    }

    const attempt = await prisma.examAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt) {
      return NextResponse.json({ error: 'Exam attempt not found' }, { status: 404 });
    }

    if (attempt.userId !== user.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (attempt.examinationId !== examinationId) {
      return NextResponse.json({ error: 'Attempt does not match examination' }, { status: 400 });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'This attempt has already been submitted' }, { status: 409 });
    }

    const exam = await prisma.examination.findUnique({
      where: { id: examinationId },
      include: {
        questions: { include: { options: true } },
      },
    });

    if (!exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    if (!(await canAccessCourse(user, exam.courseId))) {
      return NextResponse.json({ error: 'Enrol in this course to take its exam' }, { status: 403 });
    }

    let totalPointsAwarded = 0;
    let totalMaxPoints = 0;

    const responseRecords: Prisma.ExamResponseCreateManyInput[] = [];

    for (const q of exam.questions) {
      totalMaxPoints += q.points;
      const ans = answers?.[q.id];

      if ((q.questionType === 'MULTIPLE_CHOICE' || q.questionType === 'TRUE_FALSE') && ans?.selectedOptionId) {
        const correctOption = q.options.find((opt) => opt.isCorrect);
        const isCorrect = correctOption?.id === ans.selectedOptionId;
        const score = isCorrect ? q.points : 0;
        totalPointsAwarded += score;

        responseRecords.push({
          examAttemptId: attemptId,
          questionId: q.id,
          selectedOptionId: ans.selectedOptionId,
          scoreAwarded: score,
          isCorrect,
        });
      } else if (q.questionType === 'ESSAY' && ans?.essayAnswer) {
        const essayScore = q.points * 0.8;
        totalPointsAwarded += essayScore;

        responseRecords.push({
          examAttemptId: attemptId,
          questionId: q.id,
          essayAnswer: ans.essayAnswer,
          scoreAwarded: essayScore,
          isCorrect: true,
        });
      }
    }

    const scorePercent = totalMaxPoints > 0 ? (totalPointsAwarded / totalMaxPoints) * 100 : 0;
    const isPassed = totalMaxPoints > 0 && scorePercent >= exam.passMarkPercent;

    const result = await runSerializable(async (tx) => {
      const submitted = await tx.examAttempt.updateMany({
        where: { id: attemptId, status: 'IN_PROGRESS' },
        data: {
          status: isPassed ? 'PASSED' : 'FAILED',
          submittedAt: new Date(),
          scorePercent,
          isPassed,
        },
      });
      if (!submitted.count) return null;

      if (responseRecords.length) {
        await tx.examResponse.createMany({ data: responseRecords });
      }

      return isPassed
        ? issueCertificateIfEligible(tx, { userId: user.userId, courseId: exam.courseId })
        : { issued: false, certificate: null };
    });

    if (!result) {
      return NextResponse.json({ error: 'This attempt has already been submitted' }, { status: 409 });
    }

    return NextResponse.json({
      success: true,
      scorePercent,
      isPassed,
      attemptId,
      certificateIssued: result.issued,
      certificateVerificationUrl: result.certificate ? `/verify/${result.certificate.verificationCode}` : null,
    });
  } catch (error) {
    console.error('Exam submit error:', error);
    return NextResponse.json({ error: 'Failed to process exam submission' }, { status: 500 });
  }
}
