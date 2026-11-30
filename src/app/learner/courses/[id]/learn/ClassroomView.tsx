'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, ArrowRight, Award, BookOpen, CheckCircle2, ChevronDown, Circle,
  Download, FileText, Home, List, Send, Video, Volume2, X,
} from 'lucide-react';
import { coverFor, displayTitle } from '@/lib/course-display';
import { ReadingBody } from '@/components/learner/ReadingBody';
import { useLessonProgress } from '@/components/learner/useLessonProgress';

interface ClassroomViewProps {
  course: any;
  userId: string;
  userEmail: string;
  userName: string;
}

type Tab = 'notes' | 'ask' | 'downloads';
type Note = { id: string; lesson: string; text: string };

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
/** How long the end of a reading must stay on screen before it counts as read. */
const READ_DWELL_MS = 1500;

const typeOf = (lesson: any) => String(lesson?.contentType || '').toUpperCase();
const hasVideo = (lesson: any) =>
  Boolean(lesson?.videoUrl) && !/BigBuckBunny|dQw4w9WgXcQ|example\.com\/video/i.test(lesson.videoUrl);

function kindOf(lesson: any): 'video' | 'pdf' | 'document' | 'reading' {
  const type = typeOf(lesson);
  if (type === 'VIDEO' && hasVideo(lesson)) return 'video';
  if (lesson?.assetUrl && !lesson?.textContent) {
    return type === 'PDF' || String(lesson.assetUrl).toLowerCase().includes('.pdf') ? 'pdf' : 'document';
  }
  return 'reading';
}

const ICONS = { video: Video, pdf: FileText, document: Download, reading: BookOpen };

/** Uploads are titled "Download: some_file_name.docx". */
const lessonTitle = (lesson: any) =>
  /^download\s*:/i.test(lesson?.title || '') ? 'Course document' : lesson?.title || 'Lesson';

const moduleTitle = (title: string, index: number) =>
  /^(module|week|part|unit)\s*\d/i.test(title) ? title : `Module ${index + 1}: ${title}`;

export const ClassroomView: React.FC<ClassroomViewProps> = ({ course, userId, userEmail, userName }) => {
  const modules: any[] = useMemo(
    () => (course.modules || []).filter((m: any) => m.lessons?.length > 0),
    [course.modules]
  );
  const lessons: any[] = useMemo(() => modules.flatMap((m) => m.lessons), [modules]);

  const [examId, setExamId] = useState<string | null>(course.examinations?.[0]?.id || null);
  const onQuizUnlocked = useCallback((quiz: { id: string }) => setExamId(quiz.id), []);
  const { completed, percent, saveFailed, track, toggle, retry } = useLessonProgress(lessons, onQuizUnlocked);

  // Start where the learner left off.
  const [index, setIndex] = useState(() => {
    const firstOpen = lessons.findIndex((l) => !l.progresses?.[0]?.isCompleted);
    return Math.max(0, firstOpen);
  });
  const lesson = lessons[index];
  const kind = kindOf(lesson);
  const activeModule = modules.findIndex((m) => m.lessons.some((l: any) => l.id === lesson?.id));

  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});
  const [listOpen, setListOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('notes');
  const [audioOnly, setAudioOnly] = useState(false);
  const [speed, setSpeed] = useState(1);

  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const tabsRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerButtonRef = useRef<HTMLButtonElement>(null);

  const doneCount = lessons.filter((l) => completed[l.id]).length;
  const coursePercent = lessons.length > 0 ? Math.round((doneCount / lessons.length) * 100) : 0;
  const allDone = lessons.length > 0 && doneCount === lessons.length;
  const examName = Number(course.cpdPoints) > 0 ? 'CPD exam' : 'Final quiz';
  const itemPercent = percent[lesson?.id] || 0;

  const goTo = (next: number) => {
    if (next < 0 || next >= lessons.length) return;
    setIndex(next);
    setListOpen(false);
    window.scrollTo({ top: 0 });
  };
  const nextUnfinished = lessons.findIndex((l) => !completed[l.id]);

  // Show the current module open and the rest collapsed, with the current lesson visible in the sidebar.
  useEffect(() => {
    if (activeModule >= 0) {
      const key = modules[activeModule].id;
      setOpenModules({ [key]: true });
    }
  }, [activeModule, modules]);
  useEffect(() => {
    const box = sidebarRef.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && row) box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight / 2);
  }, [index]);

  // Announce the new lesson to keyboard and screen-reader users (not on first load).
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) titleRef.current?.focus({ preventScroll: true });
    mounted.current = true;
  }, [index]);

  // Reading progress follows the page scroll.
  useEffect(() => {
    if (kind !== 'reading' || !lesson) return;
    const onScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const seen = window.innerHeight - box.top;
      // Stays below "done": only reaching the end of the text completes a reading.
      track(lesson.id, Math.min(80, (seen / box.height) * 100), 'reading', Math.round(window.scrollY));
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) timer = setTimeout(() => track(lesson.id, 100, 'reading'), READ_DWELL_MS);
    });
    if (endRef.current) observer.observe(endRef.current);
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [lesson, kind, track]);

  // A PDF read in the page cannot report scrolling, so time spent counts instead.
  useEffect(() => {
    if (kind !== 'pdf' || !lesson) return;
    const timers = [
      setTimeout(() => track(lesson.id, 50, 'document'), 12000),
      setTimeout(() => track(lesson.id, 100, 'document'), 28000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [lesson, kind, track]);

  useEffect(() => {
    if (mediaRef.current) mediaRef.current.playbackRate = speed;
  }, [speed, audioOnly, index]);

  // Lesson drawer on small screens
  useEffect(() => {
    if (!listOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'center' });
    drawerRef.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setListOpen(false);
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const items = drawerRef.current.querySelectorAll<HTMLElement>('button, a[href]');
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onResize = () => desktop.matches && setListOpen(false);
    document.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onResize);
    const opener = drawerButtonRef.current;
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onResize);
      if (document.activeElement === document.body) opener?.focus({ preventScroll: true });
    };
  }, [listOpen]);

  // Notes are kept in this browser for this learner and course.
  const notesKey = `sadi-notes:${userId}:${course.id}`;
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState('');
  const [notesError, setNotesError] = useState('');
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(notesKey) || '[]');
      if (Array.isArray(saved)) setNotes(saved);
    } catch {
      /* storage unavailable or corrupt: start empty */
    }
  }, [notesKey]);
  const saveNotes = (next: Note[]) => {
    setNotes(next);
    try {
      localStorage.setItem(notesKey, JSON.stringify(next));
      setNotesError('');
    } catch {
      setNotesError('This browser is blocking storage, so notes will be lost when you leave.');
    }
  };
  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newNote.trim();
    if (!text) return;
    saveNotes([{ id: `note-${Date.now()}`, lesson: lessonTitle(lesson), text }, ...notes]);
    setNewNote('');
  };
  const openNotes = () => {
    setTab('notes');
    tabsRef.current?.scrollIntoView({ block: 'start' });
    requestAnimationFrame(() => document.getElementById('lesson-note')?.focus({ preventScroll: true }));
  };

  const downloads = lessons.filter((l) => l.assetUrl);
  const onMediaTime = (e: React.SyntheticEvent<HTMLMediaElement>) => {
    const m = e.currentTarget;
    if (m.duration && Number.isFinite(m.duration)) {
      track(lesson.id, (m.currentTime / m.duration) * 100, 'video', Math.floor(m.currentTime));
    }
  };

  const syllabus = (
    <ul>
      {modules.map((mod, mi) => {
        const open = Boolean(openModules[mod.id]);
        const done = mod.lessons.filter((l: any) => completed[l.id]).length;
        return (
          <li key={mod.id} className="border-b border-brand-line">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenModules((s) => ({ ...s, [mod.id]: !open }))}
              className="w-full flex items-start gap-3 px-5 py-4 text-left hover:bg-brand-mist"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-brand-ink leading-snug">{moduleTitle(mod.title, mi)}</span>
                <span className="block mt-1 text-sm text-slate-500 tabular-nums">
                  {done} of {mod.lessons.length} done
                </span>
              </span>
              <ChevronDown className={`w-5 h-5 mt-0.5 text-slate-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open ? (
              <ul className="pb-2">
                {mod.lessons.map((l: any) => {
                  const current = l.id === lesson?.id;
                  const Icon = ICONS[kindOf(l)];
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        aria-current={current ? 'true' : undefined}
                        onClick={() => goTo(lessons.findIndex((x) => x.id === l.id))}
                        className={`w-full flex items-start gap-3 px-5 py-2.5 text-left text-sm ${
                          current ? 'bg-emerald-100 font-bold text-brand-ink' : 'text-slate-700 hover:bg-brand-mist'
                        }`}
                      >
                        {completed[l.id] ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-label="Completed" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300 shrink-0" aria-hidden />
                        )}
                        <span className="flex-1 min-w-0">
                          {lessonTitle(l)}
                          <span className="mt-0.5 flex items-center gap-1.5 text-xs font-normal text-slate-500">
                            <Icon className="w-3.5 h-3.5" aria-hidden />
                            {l.durationMinutes ? `${l.durationMinutes} min` : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        );
      })}
      {examId ? (
        <li className="px-5 py-4">
          <p className="flex items-center gap-2 text-sm font-bold text-brand-ink">
            <Award className="w-5 h-5 text-brand-sageDeep" aria-hidden />
            {examName}
          </p>
          {allDone ? (
            <Link href={`/learner/exams/${examId}`} className="btn-primary w-full mt-3">
              Start {examName}
            </Link>
          ) : (
            <p className="mt-1 text-sm text-slate-500">Available when you finish all {lessons.length} lessons.</p>
          )}
        </li>
      ) : null}
    </ul>
  );

  const progressSummary = (
    <p className="text-sm text-slate-500 tabular-nums">
      {doneCount} of {lessons.length} lessons complete
    </p>
  );

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 bg-brand-ink text-white">
        <div className="h-16 px-3 sm:px-5 flex items-center gap-3 sm:gap-4">
          <Link
            href="/learner/dashboard"
            aria-label="Back to my learning"
            className="w-11 h-11 inline-flex items-center justify-center rounded-full hover:bg-white/10 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <Link
            href="/"
            aria-label="Home"
            className="w-11 h-11 inline-flex items-center justify-center rounded-full hover:bg-white/10 shrink-0"
          >
            <Home className="w-5 h-5" />
          </Link>
          <p className="flex-1 min-w-0 truncate text-base font-bold">{displayTitle(course.title)}</p>
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <div
              role="progressbar"
              aria-label="Course progress"
              aria-valuenow={coursePercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-28 lg:w-40 h-2 rounded-full bg-white/20 overflow-hidden"
            >
              <div className="h-full bg-brand-sage" style={{ width: `${coursePercent}%` }} />
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums shrink-0">{coursePercent}%</span>
          {allDone && examId ? (
            <Link href={`/learner/exams/${examId}`} className="btn-hero-primary !py-0 !px-4 !min-h-[40px] !text-sm shrink-0">
              {examName}
            </Link>
          ) : null}
        </div>
        {/* Progress through this lesson */}
        <div className="h-1 bg-white/10">
          <div className="h-full bg-brand-sage transition-[width] duration-200" style={{ width: `${itemPercent}%` }} />
        </div>
      </header>

      {saveFailed ? (
        <div role="alert" className="bg-amber-50 border-b border-amber-200 px-5 py-3 flex flex-wrap items-center gap-3 text-sm text-amber-900">
          Your progress could not be saved. Check your connection.
          <button type="button" onClick={retry} className="font-bold underline min-h-[40px]">
            Try again
          </button>
        </div>
      ) : null}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem]">
        <main className="min-w-0 pb-28 lg:pb-16">
          {!lesson ? (
            <div className="max-w-2xl mx-auto px-5 py-20 text-center">
              <h1 className="text-3xl font-semibold text-brand-ink">Lessons are on their way</h1>
              <p className="mt-3 text-lg text-slate-600">They will appear here as soon as SADI publishes them.</p>
            </div>
          ) : (
            <>
              {kind === 'video' ? (
                <div className="bg-black">
                  <div className="relative max-w-5xl mx-auto aspect-video max-h-[66vh] flex items-center justify-center">
                    {audioOnly ? (
                      <div className="w-full max-w-md px-6 text-center">
                        <Volume2 className="w-12 h-12 text-brand-sage mx-auto" aria-hidden />
                        <p className="mt-3 text-base font-bold text-white">Audio only</p>
                        <audio
                          key={lesson.id}
                          ref={mediaRef}
                          controls
                          src={lesson.videoUrl}
                          onLoadedMetadata={(e) => (e.currentTarget.playbackRate = speed)}
                          onTimeUpdate={onMediaTime}
                          onEnded={() => track(lesson.id, 100, 'video')}
                          className="w-full mt-4"
                        />
                      </div>
                    ) : (
                      <video
                        key={lesson.id}
                        ref={mediaRef}
                        controls
                        controlsList="nodownload"
                        poster={coverFor(course)}
                        src={lesson.videoUrl}
                        onLoadedMetadata={(e) => (e.currentTarget.playbackRate = speed)}
                        onTimeUpdate={onMediaTime}
                        onEnded={() => track(lesson.id, 100, 'video')}
                        className="w-full h-full object-contain"
                      />
                    )}
                    <p className="absolute top-3 right-3 pointer-events-none select-none rounded bg-black/50 px-2 py-1 text-[0.6875rem] text-white/50">
                      {userEmail} · {userName}
                    </p>
                  </div>
                  <div className="max-w-5xl mx-auto px-4 py-2 flex flex-wrap items-center gap-1 text-sm text-white">
                    <span className="mr-2 text-white/70">Speed</span>
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={speed === s}
                        onClick={() => setSpeed(s)}
                        className={`min-w-[44px] min-h-[40px] rounded-lg tabular-nums ${
                          speed === s ? 'bg-brand-sage text-brand-ink font-bold' : 'hover:bg-white/10'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                    <label className="ml-auto inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioOnly}
                        onChange={(e) => setAudioOnly(e.target.checked)}
                        className="w-4 h-4 accent-[#A2CEB7]"
                      />
                      Audio only
                    </label>
                  </div>
                </div>
              ) : null}

              <div className="max-w-[46rem] mx-auto px-5 sm:px-8 pt-8 sm:pt-12">
                <p className="text-sm text-slate-500">
                  {moduleTitle(modules[activeModule].title, activeModule)}
                </p>
                <h1
                  ref={titleRef}
                  tabIndex={-1}
                  className="mt-2 font-display text-3xl sm:text-[2.5rem] font-semibold leading-tight text-brand-ink !outline-none"
                >
                  {lessonTitle(lesson)}
                </h1>
                <p className="mt-3 text-sm text-slate-500 tabular-nums">
                  Lesson {index + 1} of {lessons.length}
                  {lesson.durationMinutes ? ` · ${lesson.durationMinutes} min` : ''}
                </p>

                <div className="mt-8">
                  {kind === 'pdf' ? (
                    <iframe
                      key={lesson.id}
                      src={lesson.assetUrl}
                      title={lessonTitle(lesson)}
                      className="w-full h-[75vh] rounded-xl border border-brand-line"
                    />
                  ) : null}
                  {kind === 'pdf' || kind === 'document' ? (
                    <div className={`rounded-2xl bg-brand-mist p-6 ${kind === 'pdf' ? 'mt-4' : ''}`}>
                      <p className="text-base text-slate-700">
                        {kind === 'pdf'
                          ? 'Prefer to read offline? Download the file.'
                          : 'This is the full course document, to read offline or print.'}
                      </p>
                      <a
                        href={lesson.assetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        onClick={() => track(lesson.id, 100, 'download')}
                        className="btn-primary mt-4"
                      >
                        <Download className="w-4 h-4" />
                        Download document
                      </a>
                    </div>
                  ) : null}

                  <div ref={articleRef}>
                    {lesson.textContent ? (
                      <ReadingBody text={lesson.textContent} onOpenNotes={openNotes} />
                    ) : lesson.summary && kind !== 'document' ? (
                      <ReadingBody text={lesson.summary} onOpenNotes={openNotes} />
                    ) : kind === 'reading' ? (
                      <p className="text-lg text-slate-600">This lesson has no content yet.</p>
                    ) : null}
                  </div>
                  <div ref={endRef} className="h-px" aria-hidden />
                </div>

                <div className="mt-12 pt-6 border-t border-brand-line flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    aria-pressed={Boolean(completed[lesson.id])}
                    onClick={() => toggle(lesson.id)}
                    className={`inline-flex items-center gap-2 min-h-[48px] px-5 rounded-[10px] text-[0.9375rem] font-bold border-[1.5px] ${
                      completed[lesson.id]
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-white border-brand-line text-brand-ink hover:border-brand-navy'
                    }`}
                  >
                    {completed[lesson.id] ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                    {completed[lesson.id] ? 'Completed' : 'Mark as complete'}
                  </button>
                  <div className="hidden lg:flex items-center gap-3">
                    <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} className="btn-outline !min-h-[48px] gap-2 disabled:opacity-40 disabled:pointer-events-none">
                      <ArrowLeft className="w-4 h-4" />
                      Previous
                    </button>
                    <NextButton
                      index={index}
                      count={lessons.length}
                      allDone={allDone}
                      examId={examId}
                      examName={examName}
                      nextUnfinished={nextUnfinished}
                      goTo={goTo}
                    />
                  </div>
                </div>

                <section ref={tabsRef} aria-label="Lesson tools" className="mt-12 scroll-mt-20">
                  <div role="tablist" className="flex gap-6 border-b border-brand-line overflow-x-auto scrollbar-none">
                    {(
                      [
                        ['notes', notes.length > 0 ? `Notes (${notes.length})` : 'Notes'],
                        ['ask', 'Ask a question'],
                        ...(downloads.length > 0 ? [['downloads', 'Downloads']] : []),
                      ] as [Tab, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        id={`tab-${id}`}
                        aria-selected={tab === id}
                        aria-controls="lesson-tools"
                        onClick={() => setTab(id)}
                        className={`py-3.5 text-base font-bold whitespace-nowrap border-b-[3px] ${
                          tab === id ? 'border-brand-sageDeep text-brand-ink' : 'border-transparent text-slate-600 hover:text-brand-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div id="lesson-tools" role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-6">
                    {tab === 'notes' ? (
                      <>
                        <form onSubmit={addNote}>
                          <label htmlFor="lesson-note" className="block text-sm font-bold text-brand-ink">
                            Add a note to this lesson
                          </label>
                          <textarea
                            id="lesson-note"
                            value={newNote}
                            onChange={(e) => setNewNote(e.target.value)}
                            rows={4}
                            className="mt-2 w-full p-4 rounded-xl border border-brand-line text-base text-brand-ink focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/30"
                          />
                          <div className="mt-2 flex flex-wrap items-center gap-4">
                            <button type="submit" className="btn-primary">
                              Save note
                            </button>
                            <p className="text-sm text-slate-500">Private, and saved in this browser only.</p>
                          </div>
                          {notesError ? (
                            <p role="alert" className="mt-2 text-sm text-rose-700">
                              {notesError}
                            </p>
                          ) : null}
                        </form>
                        {notes.length > 0 ? (
                          <ul className="mt-6 divide-y divide-brand-line border-t border-brand-line">
                            {notes.map((n) => (
                              <li key={n.id} className="py-4 flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                  <p className="text-sm text-slate-500">{n.lesson}</p>
                                  <p className="mt-1 text-base text-brand-ink whitespace-pre-wrap [overflow-wrap:anywhere]">{n.text}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => saveNotes(notes.filter((x) => x.id !== n.id))}
                                  className="text-sm font-semibold text-slate-600 hover:text-rose-700 shrink-0 min-h-[40px]"
                                >
                                  Delete
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    ) : null}

                    {tab === 'ask' ? (
                      <>
                        <p className="text-base text-slate-600 max-w-xl">
                          Email your question to the SADI team and we will reply to {userEmail}. Your course and lesson
                          are filled in for you.
                        </p>
                        <a
                          href={`mailto:info@saditraining.com?subject=${encodeURIComponent(`Question: ${course.code}`)}&body=${encodeURIComponent(
                            `Course: ${course.title}\nLesson: ${lessonTitle(lesson)}\n\nMy question:\n`
                          )}`}
                          className="btn-primary mt-4"
                        >
                          <Send className="w-4 h-4" />
                          Email a question
                        </a>
                      </>
                    ) : null}

                    {tab === 'downloads' ? (
                      <ul className="divide-y divide-brand-line border-y border-brand-line">
                        {downloads.map((l) => (
                          <li key={l.id} className="py-4 flex items-center justify-between gap-4">
                            <p className="min-w-0 text-base font-bold text-brand-ink">{lessonTitle(l)}</p>
                            <a
                              href={l.assetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              onClick={() => track(l.id, 100, 'download')}
                              className="btn-outline gap-2"
                            >
                              <Download className="w-4 h-4" />
                              Download
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </section>
              </div>
            </>
          )}
        </main>

        <aside aria-label="Course content" className="hidden lg:block border-l border-brand-line">
          <div ref={sidebarRef} className="sticky top-[4.25rem] h-[calc(100vh-4.25rem)] overflow-y-auto">
            <div className="px-5 py-4 border-b border-brand-line">
              <h2 className="!font-sans !tracking-normal text-base !font-bold text-brand-ink">Course content</h2>
              {progressSummary}
            </div>
            {syllabus}
          </div>
        </aside>
      </div>

      {lesson ? (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-brand-line px-3 py-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            aria-label="Previous lesson"
            className="btn-outline !min-h-[48px] !px-3.5 disabled:opacity-40"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button ref={drawerButtonRef} type="button" onClick={() => setListOpen(true)} className="btn-outline !min-h-[48px] flex-1 gap-2">
            <List className="w-5 h-5" />
            Lessons
          </button>
          <NextButton
            index={index}
            count={lessons.length}
            allDone={allDone}
            examId={examId}
            examName={examName}
            nextUnfinished={nextUnfinished}
            goTo={goTo}
            className="flex-1 !px-3"
          />
        </div>
      ) : null}

      {listOpen ? (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-brand-ink/60" onClick={() => setListOpen(false)} aria-hidden />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Course content"
            className="absolute inset-y-0 right-0 w-full max-w-sm bg-white flex flex-col"
          >
            <div className="pl-5 pr-3 py-3 flex items-center justify-between border-b border-brand-line">
              <div>
                <p className="text-base font-bold text-brand-ink">Course content</p>
                {progressSummary}
              </div>
              <button
                type="button"
                onClick={() => setListOpen(false)}
                aria-label="Close lessons"
                className="w-11 h-11 inline-flex items-center justify-center rounded-full hover:bg-brand-mist"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain">{syllabus}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

function NextButton({
  index,
  count,
  allDone,
  examId,
  examName,
  nextUnfinished,
  goTo,
  className = '',
}: {
  index: number;
  count: number;
  allDone: boolean;
  examId: string | null;
  examName: string;
  nextUnfinished: number;
  goTo: (i: number) => void;
  className?: string;
}) {
  const style = `btn-primary !min-h-[48px] !py-0 ${className}`;
  if (index < count - 1) {
    return (
      <button type="button" onClick={() => goTo(index + 1)} className={style}>
        Next
        <ArrowRight className="w-4 h-4" />
      </button>
    );
  }
  if (allDone) {
    return (
      <Link href={examId ? `/learner/exams/${examId}` : '/learner/dashboard'} className={style}>
        {examId ? `Start ${examName}` : 'Finish'}
      </Link>
    );
  }
  // Last lesson with earlier ones skipped. If only this one is left there is nowhere to go yet.
  if (nextUnfinished === index) {
    return (
      <button type="button" disabled className={`${style} opacity-40 pointer-events-none`}>
        Last lesson
      </button>
    );
  }
  return (
    <button type="button" onClick={() => goTo(nextUnfinished)} className={style}>
      Next unfinished
      <ArrowRight className="w-4 h-4" />
    </button>
  );
}
