'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award, Clock, Video, Download, CheckCircle2,
  Play, Check, ChevronDown, ChevronRight, Globe, Smartphone, FileText, Radio, ClipboardCheck, PenLine,
} from 'lucide-react';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';
import { CourseCard } from '@/components/courses/CourseCard';
import {
  coverFor,
  displayTitle,
  getPrice,
  priceLabel,
  quoteHref,
  shortDelivery,
} from '@/lib/course-display';
import { isOnlineSelfPaced } from '@/lib/delivery-modes';
import {
  getCourseLearningOutcomes,
  getLearningOutcomesHeading,
} from '@/lib/course-learning-outcomes';
import {
  courseHasCpd,
  courseHasDownloadableMaterials,
  courseHasHdStream,
  getCourseCpdPoints,
} from '@/lib/course-features';

interface CourseDetailClientProps {
  course: any;
  isEnrolled: boolean;
  currentUser?: any;
  relatedCourses?: any[];
}

export function CourseDetailClient({ course, isEnrolled, currentUser, relatedCourses = [] }: CourseDetailClientProps) {
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const first = course.modules?.[0];
    return first ? { [first.id || 'mod-0']: true } : {};
  });
  const [showAllModules, setShowAllModules] = useState(false);

  const learningOutcomes = getCourseLearningOutcomes(course);
  const learningOutcomesHeading = getLearningOutcomesHeading(course);
  const hasHd = courseHasHdStream(course);
  const hasCpd = courseHasCpd(course);
  const cpdPoints = getCourseCpdPoints(course);
  const hasDownloads = courseHasDownloadableMaterials(course);

  const toggleModule = (id: string) => {
    setExpandedModules(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const modules: any[] = course.modules || [];
  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const totalMinutes = modules.reduce(
    (acc, m) => acc + (m.lessons || []).reduce((a: number, l: any) => a + (l.durationMinutes || 0), 0),
    0,
  );
  const visibleModules = showAllModules ? modules : modules.slice(0, MODULE_PREVIEW_COUNT);
  const allExpanded =
    visibleModules.length > 0 && visibleModules.every((m, i) => expandedModules[m.id || `mod-${i}`]);

  const title = displayTitle(course.title);
  const price = getPrice(course);
  const selfPaced = isOnlineSelfPaced(course.deliveryMethod);
  const sections = [
    ...(learningOutcomes.length > 0 ? [{ id: 'outcomes', label: 'What you will learn' }] : []),
    { id: 'content', label: 'Course content' },
    ...(relatedCourses.length > 0 ? [{ id: 'related', label: 'More courses' }] : []),
  ];

  const cta = (className = '') =>
    isEnrolled ? (
      <Link href={`/learner/courses/${course.id}/learn`} className={`btn-primary ${className}`}>
        <Play className="w-4 h-4" />
        Continue learning
      </Link>
    ) : price.ready ? (
      <button type="button" onClick={() => setShowCheckoutModal(true)} className={`btn-primary ${className}`}>
        Enrol now
      </button>
    ) : (
      <Link href={quoteHref(course)} className={`btn-primary ${className}`}>
        Request a quote
      </Link>
    );

  const purchaseCard = (
    <div className="bg-white rounded-2xl border border-brand-line shadow-brand overflow-hidden">
      <img
        src={coverFor(course)}
        alt=""
        className="w-full aspect-video object-cover bg-brand-mist"
      />
      <div className="p-6 space-y-5">
        {isEnrolled ? (
          <p className="flex items-center gap-2 text-sm font-bold text-emerald-700">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            You&apos;re enrolled in this course
          </p>
        ) : (
          <div>
            <p className="text-3xl font-bold text-brand-ink tabular-nums">
              {price.ready ? priceLabel(course) : 'Price on request'}
            </p>
            {price.zar > 0 && price.usd > 0 ? (
              <p className="mt-1 text-sm text-slate-500 tabular-nums">
                USD {price.usd.toLocaleString('en-US')} for international delegates
              </p>
            ) : null}
          </div>
        )}

        <div className="space-y-3">
          {cta('w-full !py-3.5 !text-base')}
          {!isEnrolled && price.ready && selfPaced ? (
            <p className="text-sm text-center text-slate-500">
              Your course opens once payment is confirmed.
            </p>
          ) : null}
        </div>

        {/* Only claim what this course actually offers */}
        <div className="pt-1">
          <p className="text-sm font-bold text-brand-ink">This course includes</p>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
            {hasHd ? (
              <li className="flex gap-3">
                <Video className="w-4 h-4 mt-1 text-slate-500 shrink-0" />
                Video lessons
              </li>
            ) : null}
            {hasDownloads ? (
              <li className="flex gap-3">
                <Download className="w-4 h-4 mt-1 text-slate-500 shrink-0" />
                Downloadable study notes
              </li>
            ) : null}
            {selfPaced ? (
              <li className="flex gap-3">
                <Clock className="w-4 h-4 mt-1 text-slate-500 shrink-0" />
                Self-paced: study when it suits you
              </li>
            ) : null}
            <li className="flex gap-3">
              <Smartphone className="w-4 h-4 mt-1 text-slate-500 shrink-0" />
              Works on phone and computer
            </li>
            <li className="flex gap-3">
              <Award className="w-4 h-4 mt-1 text-slate-500 shrink-0" />
              {hasCpd ? `Verifiable SADI certificate · ${cpdPoints} CPD points` : 'Verifiable SADI certificate'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );

  const COLUMN = 'max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8';
  const LEFT = 'lg:pr-[26rem] xl:pr-[28rem]';

  return (
    <div className="pb-24 lg:pb-0">
      <div className="relative lg:min-h-[52rem]">
        {/* Dark course header */}
        <div className="bg-brand-ink text-white">
          <div className={COLUMN}>
            <div className={`py-10 sm:py-14 ${LEFT}`}>
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-brand-sage">
                <Link href="/courses" className="hover:text-white">
                  Courses
                </Link>
                {course.category ? (
                  <>
                    <ChevronRight className="w-4 h-4 text-white/50" />
                    <Link
                      href={course.category.slug ? `/courses?category=${course.category.slug}` : '/courses'}
                      className="hover:text-white"
                    >
                      {course.category.name}
                    </Link>
                  </>
                ) : null}
              </nav>

              <h1 className="mt-5 font-display text-[2rem] sm:text-5xl font-semibold leading-[1.1] tracking-[-0.02em]">
                {title}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/85 max-w-2xl">{course.shortDescription}</p>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/85">
                {hasCpd ? <span className="tag-sage">{cpdPoints} CPD points</span> : null}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-sage" />
                  {totalMinutes > 0 ? `${formatDuration(totalMinutes)} of study` : shortDelivery(course.deliveryMethod)}
                </span>
                {totalMinutes > 0 ? <span>{shortDelivery(course.deliveryMethod)}</span> : null}
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-brand-sage" />
                  English
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-brand-sage" />
                  SADI certificate on completion
                </span>
                <span className="text-white/65">{course.code}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Section tabs */}
        <div className="border-b border-brand-line">
          <div className={COLUMN}>
            <nav aria-label="Course sections" className={`flex gap-7 overflow-x-auto scrollbar-none ${LEFT}`}>
              {sections.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="py-4 text-sm font-bold text-slate-600 hover:text-brand-ink whitespace-nowrap border-b-[3px] border-transparent hover:border-brand-sageDeep"
                >
                  {sec.label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        {/* Purchase card: inline on small screens, floating over the header on desktop */}
        <div className={`lg:hidden ${COLUMN} pt-8`}>{purchaseCard}</div>
        <div className="hidden lg:block absolute inset-0 pointer-events-none">
          <div className={`${COLUMN} h-full`}>
            <div className="ml-auto w-[22rem] xl:w-[24rem] h-full pt-10 pb-10">
              <div className="sticky top-[9rem] pointer-events-auto">{purchaseCard}</div>
            </div>
          </div>
        </div>

        <div className={COLUMN}>
          <div className={`py-10 sm:py-12 space-y-14 ${LEFT}`}>
            {learningOutcomes.length > 0 ? (
              <section id="outcomes" className="scroll-mt-36">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-brand-ink">
                  {learningOutcomesHeading}
                </h2>
                <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 rounded-2xl bg-brand-mist p-6 sm:p-8 text-[0.9375rem] text-slate-700">
                  {learningOutcomes.map((outcome) => (
                    <li key={outcome} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-brand-sageDeep shrink-0 mt-0.5" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{outcome}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section id="content" className="scroll-mt-36">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-brand-ink">Course content</h2>
                  {modules.length > 0 ? (
                    <p className="text-sm text-slate-600 mt-2">
                      {[
                        `${modules.length} ${modules.length === 1 ? 'module' : 'modules'}`,
                        `${totalLessons} ${totalLessons === 1 ? 'lesson' : 'lessons'}`,
                        ...(totalMinutes > 0 ? [formatDuration(totalMinutes)] : []),
                      ].join(' · ')}
                    </p>
                  ) : null}
                </div>
                {modules.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedModules(
                        allExpanded
                          ? {}
                          : Object.fromEntries(visibleModules.map((m, i) => [m.id || `mod-${i}`, true])),
                      )
                    }
                    className="text-sm font-bold text-brand-navy hover:underline py-2"
                  >
                    {allExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                ) : null}
              </div>

              {modules.length === 0 ? (
                <p className="mt-5 rounded-2xl bg-brand-mist p-6 text-base text-slate-600">
                  The curriculum for {title} will appear here once modules are published.
                </p>
              ) : (
                <div className="mt-5 rounded-2xl border border-brand-line overflow-hidden divide-y divide-brand-line">
                  {visibleModules.map((mod: any, idx: number) => {
                    const modKey = mod.id || `mod-${idx}`;
                    const isOpen = Boolean(expandedModules[modKey]);
                    const count = mod.lessons?.length || 0;
                    return (
                      <div key={modKey}>
                        <button
                          type="button"
                          onClick={() => toggleModule(modKey)}
                          aria-expanded={isOpen}
                          className="w-full px-4 sm:px-5 py-4 flex items-center gap-3 text-left bg-brand-mist hover:bg-emerald-50 transition-colors"
                        >
                          <ChevronDown
                            className={`w-5 h-5 text-brand-ink shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                          />
                          <span className="flex-1 min-w-0 font-bold text-brand-ink text-[0.9375rem] [overflow-wrap:anywhere]">{mod.title}</span>
                          <span className="text-sm text-slate-500 shrink-0">
                            {count} {count === 1 ? 'lesson' : 'lessons'}
                          </span>
                        </button>
                        {isOpen && count > 0 ? (
                          <ul className="px-4 sm:px-5 py-2 bg-white">
                            {mod.lessons.map((lesson: any) => {
                              const kind = lessonKind(lesson);
                              const KindIcon = kind.icon;
                              return (
                                <li key={lesson.id} className="flex items-start gap-3 py-2.5 text-[0.9375rem]">
                                  <KindIcon className="w-4 h-4 mt-1 text-slate-500 shrink-0" />
                                  <span className="flex-1 min-w-0 text-slate-700 [overflow-wrap:anywhere]">{lesson.title}</span>
                                  <span className="text-sm text-slate-500 shrink-0">
                                    {kind.label}
                                    {lesson.durationMinutes ? ` · ${lesson.durationMinutes} min` : ''}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}

              {modules.length > MODULE_PREVIEW_COUNT ? (
                <button
                  type="button"
                  onClick={() => setShowAllModules((v) => !v)}
                  className="btn-outline w-full mt-4 !min-h-[48px]"
                >
                  {showAllModules ? 'Show fewer modules' : `Show all ${modules.length} modules`}
                </button>
              ) : null}
            </section>
          </div>
        </div>
      </div>

      {relatedCourses.length > 0 ? (
        <section id="related" className="scroll-mt-36 bg-brand-mist">
          <div className={`${COLUMN} py-14 sm:py-16`}>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-brand-ink">More courses to explore</h2>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {relatedCourses.map((c) => (
                <CourseCard key={c.id} course={c} currentUser={currentUser} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Small-screen action bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-brand-line px-4 py-3 flex items-center justify-between gap-4">
        <div className="min-w-0">
          {isEnrolled ? (
            <p className="text-sm font-bold text-emerald-700">You&apos;re enrolled</p>
          ) : (
            <p className="text-lg font-bold text-brand-ink tabular-nums">
              {price.ready ? priceLabel(course) : 'Price on request'}
            </p>
          )}
        </div>
        {cta('shrink-0')}
      </div>

      {showCheckoutModal && (
        <InstantCheckoutModal
          course={course}
          isOpen={showCheckoutModal}
          onClose={() => setShowCheckoutModal(false)}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

const MODULE_PREVIEW_COUNT = 8;

function formatDuration(minutes: number): string {
  if (!minutes) return 'Self-paced';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 30) / 2;
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

function lessonKind(lesson: { contentType?: string | null; videoUrl?: string | null }) {
  switch (String(lesson.contentType || '').toUpperCase()) {
    case 'VIDEO':
      return lesson.videoUrl ? { label: 'Video', icon: Play } : { label: 'Reading', icon: FileText };
    case 'LIVE_SESSION':
      return { label: 'Live session', icon: Radio };
    case 'QUIZ':
      return { label: 'Quiz', icon: ClipboardCheck };
    case 'ASSIGNMENT':
      return { label: 'Assignment', icon: PenLine };
    case 'PDF':
    case 'DOC':
    case 'DOCX':
      return { label: 'Download', icon: Download };
    default:
      return { label: 'Reading', icon: FileText };
  }
}
