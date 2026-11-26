'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award, Clock, Video, Download, CheckCircle2,
  Play, BookOpen, Check, ChevronDown, ChevronUp, Globe, Smartphone, FileText, Radio, ClipboardCheck, PenLine,
} from 'lucide-react';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';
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
}

export function CourseDetailClient({ course, isEnrolled, currentUser }: CourseDetailClientProps) {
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

  return (
    <div className="space-y-12">
      
      {/* Top Breadcrumb */}
      <div className="flex items-center space-x-2 text-xs text-slate-500">
        <Link href="/courses" className="hover:text-brand-navy font-bold">Courses</Link>
        <span>/</span>
        <span className="text-slate-600 font-bold">{course.category?.name || 'Executive Online'}</span>
        <span>/</span>
        <span className="text-brand-navy font-mono font-bold">{course.code}</span>
      </div>

      {/* Main Course Hero Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        
        {/* Left Column: Details & Online Syllabus */}
        <div className="lg:col-span-2 space-y-8">
          
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-brand-navy/10 border border-brand-navy/30 text-brand-navy text-xs font-bold font-mono">
                {course.code}
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs font-bold flex items-center space-x-1">
                <span>100% Online Self-Paced</span>
              </span>
              {hasHd ? (
                <span className="px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-700 text-xs font-bold flex items-center space-x-1">
                  <Video className="w-3.5 h-3.5" />
                  <span>HD Stream</span>
                </span>
              ) : null}
              {hasCpd ? (
                <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 text-xs font-bold flex items-center space-x-1">
                  <Award className="w-3.5 h-3.5" />
                  <span>{cpdPoints} CPD</span>
                </span>
              ) : null}
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold text-brand-ink tracking-tight leading-tight">
              {course.title}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed font-medium">
              {course.shortDescription}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-400" />
                {formatDuration(totalMinutes)} of study
              </span>
              <span className="flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-slate-400" />
                English
              </span>
              <span className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-slate-400" />
                SADI certificate on completion
              </span>
            </div>
          </div>

          {/* Learning outcomes */}
          <div className="p-6 sm:p-8 rounded-xl border border-brand-line bg-brand-mist space-y-4">
            <h3 className="text-lg font-bold text-brand-ink flex items-center">
              <CheckCircle2 className="w-5 h-5 text-brand-navy mr-2" />
              <span>{learningOutcomesHeading}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 font-medium">
              {learningOutcomes.map((outcome) => (
                <div key={outcome} className="flex items-start space-x-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{outcome}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Curriculum */}
          <div className="p-6 sm:p-8 rounded-xl border border-brand-line bg-white space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xl font-bold text-brand-ink flex items-center">
                  <BookOpen className="w-5 h-5 text-brand-navy mr-2" />
                  <span>Course content</span>
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {modules.length} {modules.length === 1 ? 'module' : 'modules'} · {totalLessons} {totalLessons === 1 ? 'lesson' : 'lessons'} · {formatDuration(totalMinutes)}
                </p>
              </div>

              {modules.length > 1 ? (
                <button
                  onClick={() =>
                    setExpandedModules(
                      allExpanded
                        ? {}
                        : Object.fromEntries(visibleModules.map((m, i) => [m.id || `mod-${i}`, true])),
                    )
                  }
                  className="text-sm font-semibold text-brand-navy hover:underline"
                >
                  {allExpanded ? 'Collapse all' : 'Expand all'}
                </button>
              ) : null}
            </div>

            <div className="space-y-3">
              {modules.length === 0 ? (
                <p className="text-sm text-slate-600 font-medium py-2">
                  Curriculum for {course.title} will appear here once modules are published.
                </p>
              ) : (
                visibleModules.map((mod: any, idx: number) => {
                const modKey = mod.id || `mod-${idx}`;
                const isOpen = Boolean(expandedModules[modKey]);

                return (
                  <div key={modKey} className="rounded-lg border border-brand-line bg-white overflow-hidden">
                    <button
                      onClick={() => toggleModule(modKey)}
                      aria-expanded={isOpen}
                      className="w-full p-4 flex items-center justify-between text-left bg-brand-mist hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-brand-ink shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-brand-ink shrink-0" />
                        )}
                        <span className="font-bold text-brand-ink text-sm">
                          {mod.title}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0 pl-3">
                        {mod.lessons?.length || 0} {(mod.lessons?.length || 0) === 1 ? 'lesson' : 'lessons'}
                      </span>
                    </button>

                    {isOpen && mod.lessons && mod.lessons.length > 0 && (
                      <div className="p-4 border-t border-brand-line space-y-2 bg-white">
                        {mod.lessons.map((lesson: any) => {
                          const kind = lessonKind(lesson);
                          const KindIcon = kind.icon;
                          return (
                            <div key={lesson.id} className="flex items-center justify-between gap-3 text-sm py-2 px-3 rounded hover:bg-slate-50">
                              <div className="flex items-center gap-2.5 text-slate-700 min-w-0">
                                <KindIcon className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="truncate">{lesson.title}</span>
                              </div>
                              <div className="flex items-center gap-2 text-slate-500 text-xs shrink-0">
                                <span>{kind.label}</span>
                                {lesson.durationMinutes ? (
                                  <>
                                    <span aria-hidden>·</span>
                                    <span>{lesson.durationMinutes} min</span>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
              )}
            </div>

            {modules.length > MODULE_PREVIEW_COUNT ? (
              <button
                onClick={() => setShowAllModules((v) => !v)}
                className="w-full py-3 rounded-lg border border-brand-line text-sm font-semibold text-brand-navy hover:bg-brand-mist transition-colors"
              >
                {showAllModules ? 'Show fewer modules' : `Show all ${modules.length} modules`}
              </button>
            ) : null}
          </div>

        </div>

        {/* Right column: purchase card */}
        <div className="space-y-6">
          <div className="bg-white pb-6 rounded-xl border border-brand-line shadow-brand overflow-hidden lg:sticky lg:top-24">
            
            <div className="aspect-video bg-brand-mist border-b border-brand-line mb-5">
              <img
                src={course.featuredImage || '/hero/slide-self-paced.jpg'}
                alt=""
                className="w-full h-full object-cover"
              />
            </div>

            <div className="px-6 space-y-6">
              <div className="space-y-1">
                <p className="text-3xl font-semibold text-brand-ink tabular-nums">
                  ZAR {course.priceZar?.toLocaleString()}
                </p>
                {course.priceUsd ? (
                  <p className="text-sm text-slate-500 tabular-nums">
                    USD {Number(course.priceUsd).toLocaleString()} for international delegates
                  </p>
                ) : null}
              </div>

              {/* Purchase CTA */}
              {isEnrolled ? (
                <div className="space-y-3">
                  <div className="p-3 rounded border border-emerald-600/30 text-emerald-700 text-xs font-bold flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>You're enrolled in this course</span>
                  </div>

                  <Link
                    href={`/learner/courses/${course.id}/learn`}
                    className="btn-primary w-full py-4 text-sm flex items-center justify-center space-x-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Continue learning</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    onClick={() => setShowCheckoutModal(true)}
                    className="btn-primary w-full py-4 text-sm flex items-center justify-center space-x-2"
                  >
                    <span>Enrol now</span>
                  </button>

                  <p className="text-xs text-center text-slate-500">
                    Start straight after payment. Your receipt is emailed to you.
                  </p>
                </div>
              )}

              {/* Features checklist — only claim what this course actually offers */}
              <div className="pt-4 space-y-3 text-xs text-slate-700">
                <p className="text-sm font-semibold text-brand-ink">This course includes</p>

                {hasHd ? (
                  <div className="flex items-center space-x-3">
                    <Video className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Video lessons</span>
                  </div>
                ) : null}
                {hasDownloads ? (
                  <div className="flex items-center space-x-3">
                    <Download className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Downloadable study notes</span>
                  </div>
                ) : null}
                <div className="flex items-center space-x-3">
                  <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Self-paced: study when it suits you</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Smartphone className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Works on phone and computer</span>
                </div>
                {hasCpd ? (
                  <div className="flex items-center space-x-3">
                    <Award className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Verifiable SADI certificate · {cpdPoints} CPD points</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-3">
                    <Award className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Verifiable SADI certificate</span>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Instant Checkout Modal */}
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
