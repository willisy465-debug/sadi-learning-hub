import React from 'react';
import Link from 'next/link';
import { Award, BookOpen, FileText, Play } from 'lucide-react';
import { coverFor, displayTitle } from '@/lib/course-display';

export type LearningTab = 'all' | 'in-progress' | 'completed';

interface MyLearningProps {
  firstName: string;
  enrolments: any[];
  certificateCount: number;
  tab: LearningTab;
}

const percentOf = (e: any) => Math.max(0, Math.min(100, Math.round(Number(e.progressPercent) || 0)));
const isDone = (e: any) => percentOf(e) >= 100;

const CONTAINER = 'max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8';

export function MyLearning({ firstName, enrolments, certificateCount, tab }: MyLearningProps) {
  const inProgress = enrolments.filter((e) => !isDone(e));
  const completed = enrolments.filter(isDone);
  const visible = tab === 'in-progress' ? inProgress : tab === 'completed' ? completed : enrolments;

  // Furthest-along unfinished course is the one to pick up again.
  const resume = [...inProgress].sort((a, b) => percentOf(b) - percentOf(a))[0];

  const tabs: { id: LearningTab; label: string; href: string; count: number }[] = [
    { id: 'all', label: 'All courses', href: '/learner/dashboard', count: enrolments.length },
    { id: 'in-progress', label: 'In progress', href: '/learner/dashboard?tab=in-progress', count: inProgress.length },
    { id: 'completed', label: 'Completed', href: '/learner/dashboard?tab=completed', count: completed.length },
  ];

  return (
    <div>
      <section className="bg-brand-ink text-white">
        <div className={`${CONTAINER} pt-10 sm:pt-14`}>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.02em]">My learning</h1>
              <p className="mt-3 text-base text-white/80">Welcome back, {firstName}.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/learner/certificates" className="btn-secondary-dark">
                <Award className="w-4 h-4" />
                Certificates ({certificateCount})
              </Link>
              <Link href="/courses" className="btn-hero-primary">
                Explore courses
              </Link>
            </div>
          </div>

          <nav aria-label="Filter my courses" className="mt-8 flex gap-7 overflow-x-auto scrollbar-none">
            {tabs.map((t) => (
              <Link
                key={t.id}
                href={t.href}
                scroll={false}
                aria-current={tab === t.id ? 'page' : undefined}
                className={`pb-3.5 text-base font-bold whitespace-nowrap border-b-4 transition-colors ${
                  tab === t.id
                    ? 'border-brand-sage text-white'
                    : 'border-transparent text-white/70 hover:text-white'
                }`}
              >
                {t.label} <span className="font-semibold tabular-nums">({t.count})</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <div className={`${CONTAINER} py-10 sm:py-12 space-y-12`}>
        {resume && tab !== 'completed' ? (
          <section aria-label="Continue learning" className="grid md:grid-cols-[minmax(0,24rem)_1fr] rounded-2xl overflow-hidden bg-brand-mist">
            <img
              src={coverFor(resume.course)}
              alt=""
              className="w-full h-full aspect-video md:aspect-auto object-cover"
            />
            <div className="p-6 sm:p-8 flex flex-col justify-center">
              <p className="text-sm font-semibold text-emerald-700">
                {percentOf(resume) > 0 ? 'Pick up where you left off' : 'Ready when you are'}
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-brand-ink">
                {displayTitle(resume.course.title)}
              </h2>
              <Progress percent={percentOf(resume)} className="mt-5 max-w-md" />
              <div className="mt-6">
                <Link href={`/learner/courses/${resume.course.id}/learn`} className="btn-primary">
                  <Play className="w-4 h-4" />
                  {percentOf(resume) > 0 ? 'Continue learning' : 'Start course'}
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        {visible.length === 0 ? (
          <div className="py-16 px-6 text-center rounded-2xl bg-brand-mist">
            <BookOpen className="w-9 h-9 text-brand-navy mx-auto" />
            <h2 className="mt-4 text-2xl font-semibold text-brand-ink">
              {enrolments.length === 0
                ? 'No enrolments yet'
                : tab === 'completed'
                  ? 'No completed courses yet'
                  : 'Nothing in progress'}
            </h2>
            <p className="mt-2 text-base text-slate-600 max-w-md mx-auto">
              {enrolments.length === 0
                ? 'Choose a course and complete checkout to start learning in your classroom.'
                : tab === 'completed'
                  ? 'Courses you finish will appear here.'
                  : 'You have finished every course you enrolled in.'}
            </p>
            <Link href="/courses" className="btn-primary mt-6">
              Explore courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {visible.map((e) => {
              const percent = percentOf(e);
              const exam = e.course.examinations?.[0];
              return (
                <article key={e.id} className="course-card">
                  <div className="course-card-media">
                    <img
                      src={coverFor(e.course)}
                      alt=""
                      loading="lazy"
                      className="course-card-image w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col flex-1 pt-3.5">
                    <h3 className="text-base font-bold text-brand-ink leading-snug line-clamp-2">
                      <Link href={`/learner/courses/${e.course.id}/learn`} className="course-card-link">
                        {displayTitle(e.course.title)}
                      </Link>
                    </h3>
                    <p className="mt-1.5 text-[0.8125rem] text-slate-500">
                      {[e.course.code, e.cohort?.name].filter(Boolean).join(' · ')}
                    </p>
                    <div className="mt-auto pt-4">
                      <Progress percent={percent} />
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy">
                          <Play className="w-4 h-4" />
                          {percent >= 100 ? 'Review' : percent > 0 ? 'Continue' : 'Start course'}
                        </span>
                        {exam && percent >= 100 ? (
                          <Link href={`/learner/exams/${exam.id}`} className="btn-outline relative z-10 gap-1.5 !px-3">
                            <FileText className="w-4 h-4" />
                            {Number(e.course.cpdPoints) > 0 ? 'CPD exam' : 'Final quiz'}
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Progress({ percent, className = '' }: { percent: number; className?: string }) {
  return (
    <div className={className}>
      <div
        role="progressbar"
        aria-label="Course progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 rounded-full bg-brand-line overflow-hidden"
      >
        <div className="h-full bg-brand-sageDeep" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-sm text-slate-600 tabular-nums">
        {percent >= 100 ? 'Completed' : `${percent}% complete`}
      </p>
    </div>
  );
}
