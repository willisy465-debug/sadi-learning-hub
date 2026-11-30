import React from 'react';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { MyLearning, type LearningTab } from '@/components/learner/MyLearning';

export const dynamic = 'force-dynamic';

export default async function LearnerDashboardPage({
  searchParams,
}: {
  searchParams?: { tab?: string };
}) {
  const user = await getCurrentUser();
  if (!user) return null;

  let enrolments: any[] = [];
  let certificates: any[] = [];

  try {
    enrolments = await prisma.enrolment.findMany({
      where: { userId: user.userId },
      include: {
        course: {
          include: {
            modules: {
              include: { lessons: true },
            },
            examinations: true,
          },
        },
        cohort: true,
      },
    });

    certificates = await prisma.certificate.findMany({
      where: { userId: user.userId },
    });
  } catch (dbErr) {
    console.error('Error fetching learner dashboard data:', dbErr);
  }

  const requested = searchParams?.tab;
  const tab: LearningTab = requested === 'in-progress' || requested === 'completed' ? requested : 'all';

  return (
    <MyLearning
      firstName={user.firstName}
      enrolments={enrolments}
      certificateCount={certificates.length}
      tab={tab}
    />
  );
}
