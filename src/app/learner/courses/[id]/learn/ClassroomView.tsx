'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { 
  CheckCircle, Volume2, FileText, Download, Wifi, WifiOff, 
  ArrowLeft, Award, Video, BookOpen, MessageSquare, Edit3, 
  Send
} from 'lucide-react';

interface ClassroomViewProps {
  course: any;
  userId: string;
  userEmail: string;
  userName: string;
}

export const ClassroomView: React.FC<ClassroomViewProps> = ({ course, userId, userEmail, userName }) => {
  const allLessons = course.modules?.flatMap((m: any) => m.lessons) || [];
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [lowBandwidthMode, setLowBandwidthMode] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [activeTab, setActiveTab] = useState<'overview' | 'qa' | 'notes' | 'resources'>('overview');
  
  // Interactive Q&A State
  const [qaList, setQaList] = useState<Array<{ id: string; user: string; text: string; date: string }>>([
    {
      id: 'qa-1',
      user: 'Dr. Joseph Ndlovu',
      text: 'What are the main financial disclosures required under IPSAS 1 relative to public sector entities?',
      date: '2 hours ago',
    },
    {
      id: 'qa-2',
      user: 'SADI Faculty Expert',
      text: 'IPSAS 1 mandates presentation of Statement of Financial Position, Financial Performance, and Cash Flow Statement with accrual basis adjustments.',
      date: '1 hour ago',
    },
  ]);
  const [newQuestion, setNewQuestion] = useState('');

  // Interactive Personal Notes State
  const [notesList, setNotesList] = useState<Array<{ id: string; timestamp: string; text: string }>>([
    { id: 'note-1', timestamp: '03:45', text: 'Important: Accrual accounting requires revenue recognition when earned, not received.' },
  ]);
  const [newNote, setNewNote] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const readingScrollRef = useRef<HTMLDivElement | null>(null);
  const readingEndRef = useRef<HTMLDivElement | null>(null);
  const lastSavedRef = useRef<Record<string, number>>({});
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    allLessons.forEach((l: any) => {
      if (l.progresses && l.progresses.length > 0 && l.progresses[0].isCompleted) {
        initial[l.id] = true;
      }
    });
    return initial;
  });

  const [lessonProgress, setLessonProgress] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    allLessons.forEach((l: any) => {
      const p = l.progresses?.[0];
      if (p) initial[l.id] = p.isCompleted ? 100 : Math.round(p.progressPercent || 0);
    });
    return initial;
  });
  const [quizPrompt, setQuizPrompt] = useState<{ id: string; title: string } | null>(null);
  const [examId, setExamId] = useState<string | null>(
    () => course.examinations?.[0]?.id || null
  );

  const activeLesson = allLessons[currentLessonIndex] || allLessons[0] || {
    id: 'demo-lesson',
    title: 'Lesson 1.1: Executive Online Orientation & Overview',
    durationMinutes: 15,
    summary: 'Orientation to online hosted materials and capacity development platform.',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    textContent: 'Welcome to the SADI Executive Online Classroom. Review video material, download study notes, and complete your final assessment upon conclusion.',
  };

  const completedCount = Object.values(completedLessons).filter(Boolean).length;
  const progressPercent = allLessons.length > 0 ? Math.round((completedCount / allLessons.length) * 100) : 0;
  const activeItemProgress = lessonProgress[activeLesson?.id] || (completedLessons[activeLesson?.id] ? 100 : 0);

  const persistProgress = (
    lessonId: string,
    percent: number,
    opts?: { source?: string; lastPosition?: number; forceComplete?: boolean }
  ) => {
    if (!lessonId || lessonId === 'demo-lesson') return;

    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const prev = lessonProgress[lessonId] || 0;
    if (clamped < prev && !opts?.forceComplete) return;

    setLessonProgress((state) => ({ ...state, [lessonId]: Math.max(state[lessonId] || 0, clamped) }));
    if (clamped >= 85 || opts?.forceComplete) {
      setCompletedLessons((state) => ({ ...state, [lessonId]: true }));
    }

    const lastSaved = lastSavedRef.current[lessonId] || 0;
    if (clamped - lastSaved < 8 && clamped < 85 && !opts?.forceComplete) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      lastSavedRef.current[lessonId] = clamped;
      try {
        const res = await fetch('/api/learner/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lessonId,
            progressPercent: opts?.forceComplete ? 100 : clamped,
            isCompleted: opts?.forceComplete || clamped >= 85,
            lastPosition: opts?.lastPosition || 0,
            source: opts?.source || 'auto',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (data?.quizUnlocked?.id) {
          setExamId(data.quizUnlocked.id);
          setQuizPrompt({ id: data.quizUnlocked.id, title: data.quizUnlocked.title || 'Completion Quiz' });
        } else if (data?.courseComplete && course.examinations?.[0]?.id) {
          setExamId(course.examinations[0].id);
          setQuizPrompt({
            id: course.examinations[0].id,
            title: course.examinations[0].title || 'Completion Quiz',
          });
        }
      } catch (e) {
        console.warn('Auto progress save failed:', e);
      }
    }, 400);
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleToggleComplete = async (lessonId: string) => {
    const nextState = !completedLessons[lessonId];
    setCompletedLessons({ ...completedLessons, [lessonId]: nextState });
    setLessonProgress((s) => ({ ...s, [lessonId]: nextState ? 100 : Math.min(s[lessonId] || 0, 84) }));
    try {
      await fetch('/api/learner/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId,
          isCompleted: nextState,
          progressPercent: nextState ? 100 : 0,
          source: 'manual',
        }),
      });
    } catch (e) {
      console.warn('Manual progress save failed:', e);
    }
  };

  // Auto-track reading scroll depth
  useEffect(() => {
    const el = readingScrollRef.current;
    if (!el || !activeLesson?.id) return;

    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      const ratio = max <= 0 ? 100 : (el.scrollTop / max) * 100;
      persistProgress(activeLesson.id, Math.max(ratio, 12), { source: 'reading', lastPosition: Math.round(ratio) });
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    // Short readings that fit on screen
    if (el.scrollHeight <= el.clientHeight + 8) {
      persistProgress(activeLesson.id, 100, { source: 'reading', forceComplete: true });
    } else {
      persistProgress(activeLesson.id, Math.max(activeItemProgress, 8), { source: 'reading' });
    }

    return () => el.removeEventListener('scroll', onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id, currentLessonIndex]);

  // Complete when reader reaches end marker
  useEffect(() => {
    const end = readingEndRef.current;
    if (!end || !activeLesson?.id) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          persistProgress(activeLesson.id, 100, { source: 'reading', forceComplete: true });
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(end);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id, currentLessonIndex]);

  // Auto-track video watch percent
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeLesson?.id) return;

    const onTime = () => {
      if (!video.duration || !Number.isFinite(video.duration)) return;
      const pct = (video.currentTime / video.duration) * 100;
      persistProgress(activeLesson.id, pct, {
        source: 'video',
        lastPosition: Math.floor(video.currentTime),
      });
    };
    const onEnded = () => {
      persistProgress(activeLesson.id, 100, { source: 'video', forceComplete: true });
    };

    video.addEventListener('timeupdate', onTime);
    video.addEventListener('ended', onEnded);
    return () => {
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('ended', onEnded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id, currentLessonIndex, lowBandwidthMode]);

  // Auto-track PDF/document viewing time (dwell)
  useEffect(() => {
    if (!activeLesson?.id) return;
    const type = String(activeLesson.contentType || '').toUpperCase();
    const isDoc =
      type === 'PDF' ||
      type === 'DOC' ||
      type === 'FILE' ||
      (Boolean(activeLesson.assetUrl) && !activeLesson.textContent && type !== 'VIDEO');
    if (!isDoc || !activeLesson.assetUrl) return;

    persistProgress(activeLesson.id, Math.max(activeItemProgress, 15), { source: 'document' });
    const t1 = setTimeout(() => persistProgress(activeLesson.id, 55, { source: 'document' }), 12000);
    const t2 = setTimeout(
      () => persistProgress(activeLesson.id, 100, { source: 'document', forceComplete: true }),
      28000
    );
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id, currentLessonIndex]);

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    setQaList([
      ...qaList,
      {
        id: `qa-${Date.now()}`,
        user: userName || 'Delegate',
        text: newQuestion,
        date: 'Just now',
      },
    ]);
    setNewQuestion('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    const currentTime = videoRef.current ? Math.floor(videoRef.current.currentTime) : 0;
    const mins = Math.floor(currentTime / 60);
    const secs = currentTime % 60;
    const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

    setNotesList([
      ...notesList,
      {
        id: `note-${Date.now()}`,
        timestamp: timeStr,
        text: newNote,
      },
    ]);
    setNewNote('');
  };

  const isReadingLesson = (lesson: any) => {
    const type = String(lesson?.contentType || '').toUpperCase();
    return type === 'RICH_TEXT' || (Boolean(lesson?.textContent) && type !== 'VIDEO');
  };

  const isDocumentLesson = (lesson: any) => {
    const type = String(lesson?.contentType || '').toUpperCase();
    if (type === 'VIDEO' || type === 'LIVE_SESSION' || type === 'QUIZ' || type === 'RICH_TEXT') return false;
    return type === 'PDF' || type === 'DOC' || type === 'FILE' || Boolean(lesson?.assetUrl && !lesson?.textContent);
  };

  const isPdfLesson = (lesson: any) => {
    const type = String(lesson?.contentType || '').toUpperCase();
    const url = String(lesson?.assetUrl || '').toLowerCase();
    return type === 'PDF' || url.endsWith('.pdf');
  };

  const renderReadingBody = (raw: string) => {
    const parts = String(raw || '')
      .split(/\n(?=### )/)
      .filter(Boolean);
    return parts.map((part, idx) => {
      if (part.startsWith('### ')) {
        const [headingLine, ...rest] = part.split('\n');
        return (
          <section key={idx} className="space-y-2">
            <h3 className="text-sm font-bold text-udemy-black border-b border-udemy-grayBorder pb-1">
              {headingLine.replace(/^###\s*/, '')}
            </h3>
            {rest
              .join('\n')
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((para, pIdx) => (
                <p key={pIdx} className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {para.trim()}
                </p>
              ))}
          </section>
        );
      }
      return part
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((para, pIdx) => (
          <p key={`${idx}-${pIdx}`} className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {para.trim()}
          </p>
        ));
    });
  };

  const downloadableMaterials = allLessons.filter((l: any) => l.assetUrl);

  const handleDownloadMaterials = (lesson: any) => {
    if (lesson?.id) {
      persistProgress(lesson.id, 100, { source: 'download', forceComplete: true });
    }

    if (lesson?.assetUrl) {
      const link = document.createElement('a');
      link.href = lesson.assetUrl;
      link.download = lesson.title || 'study-material';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
      return;
    }

    const content = `SADI EXECUTIVE LEARNING HUB — ONLINE STUDY MATERIAL\n\nCourse: ${course.code} - ${course.title}\nLesson: ${lesson?.title || 'Material'}\nDelegate: ${userName} (${userEmail})\n\nOfficial Course Materials & Digital Notes:\n\n1. Executive Summary & Regulatory Framework\n2. Case Studies & Pan-African Implementation Protocols\n3. Self-Assessment Review Questions\n\n(c) 2026 Southern Africa Development Institute. All Rights Reserved.`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SADI_${course.code}_${String(lesson?.title || 'Material').replace(/[^a-zA-Z0-9]/g, '_')}_StudyPack.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  /** Prefer lesson file, else first course document asset for download alongside reading */
  const readingDownloadUrl =
    activeLesson?.assetUrl ||
    downloadableMaterials.find((l: any) => l.assetUrl)?.assetUrl ||
    null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* Udemy Classroom Top Bar */}
      <div className="bg-white px-6 py-3 border-b border-udemy-grayBorder flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-4">
          <Link href="/learner/dashboard" className="p-2 rounded border border-udemy-grayBorder bg-white text-slate-500 hover:text-udemy-black hover:border-udemy-purple/30 transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-mono text-udemy-purple uppercase font-bold">{course.code}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[9px] font-bold border border-emerald-500/20">UDEMY PLAYER</span>
            </div>
            <h1 className="text-sm font-bold text-udemy-black truncate max-w-md">{course.title}</h1>
          </div>
        </div>

        {/* Udemy Progress Bar Indicator */}
        <div className="flex items-center space-x-6">
          <div className="hidden md:flex items-center space-x-3 text-xs">
            <div className="w-32 bg-slate-100 rounded-full h-2 overflow-hidden border border-udemy-grayBorder">
              <div className="bg-udemy-purple h-full transition-all duration-300" style={{ width: `${progressPercent}%` }} />
            </div>
            <span className="text-udemy-black font-mono font-bold">{progressPercent}%</span>
            <span className="text-slate-500 font-medium text-[11px]">({completedCount}/{allLessons.length || 1} complete)</span>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => setLowBandwidthMode(!lowBandwidthMode)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-2 border transition-colors ${
                lowBandwidthMode
                  ? 'bg-udemy-purple/10 text-udemy-purple border-udemy-purple/30'
                  : 'bg-white text-slate-500 border-udemy-grayBorder hover:border-udemy-purple/30 hover:text-udemy-black'
              }`}
            >
              {lowBandwidthMode ? <WifiOff className="w-3.5 h-3.5 text-udemy-purple" /> : <Wifi className="w-3.5 h-3.5 text-emerald-600" />}
              <span className="hidden sm:inline">{lowBandwidthMode ? 'Audio Mode' : 'HD Video'}</span>
            </button>

            {examId && (
              <Link
                href={`/learner/exams/${examId}`}
                className="udemy-button-primary px-4 py-1.5 rounded text-xs flex items-center space-x-1"
              >
                <Award className="w-3.5 h-3.5" />
                <span>CPD Exam</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {quizPrompt && (
        <div className="mx-4 mt-4 sm:mx-6 p-4 rounded-xl border border-emerald-200 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Course complete</p>
            <p className="text-sm font-semibold text-emerald-900">
              Your auto-generated quiz is ready: {quizPrompt.title}
            </p>
          </div>
          <Link
            href={`/learner/exams/${quizPrompt.id}`}
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-800"
          >
            <Award className="w-3.5 h-3.5" />
            Take quiz now
          </Link>
        </div>
      )}

      {/* Main Grid: Udemy Player & Classroom Sidebar */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 overflow-hidden">
        
        {/* Main Content & Video Player Area */}
        <div className="lg:col-span-3 p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-60px)]">
          
          {/* Media / Document / Reading Viewer */}
          {isReadingLesson(activeLesson) ? (
            <div className="bg-white rounded-xl border border-udemy-grayBorder shadow-sm overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-udemy-grayBorder px-6 py-4">
                <div>
                  <span className="text-[10px] uppercase font-bold text-udemy-purple tracking-wider">Read online</span>
                  <h2 className="text-lg font-bold text-udemy-black">{activeLesson?.title}</h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Progress auto-tracks as you scroll · {activeItemProgress}% of this item
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {readingDownloadUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadMaterials(
                          activeLesson?.assetUrl
                            ? activeLesson
                            : { ...activeLesson, assetUrl: readingDownloadUrl }
                        )
                      }
                      className="udemy-button-primary px-4 py-2 rounded text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download document
                    </button>
                  )}
                </div>
              </div>
              <div className="h-1.5 bg-slate-100">
                <div
                  className="h-full bg-udemy-purple transition-all duration-300"
                  style={{ width: `${activeItemProgress}%` }}
                />
              </div>
              <div
                ref={readingScrollRef}
                className="max-h-[min(70vh,640px)] overflow-y-auto p-6 sm:p-8 space-y-4"
              >
                <div className="space-y-4 max-w-3xl mx-auto">
                  {activeLesson?.textContent ? (
                    renderReadingBody(activeLesson.textContent)
                  ) : (
                    <p className="text-sm text-slate-500">No reading content for this item yet.</p>
                  )}
                  <div ref={readingEndRef} className="h-4" aria-hidden />
                  <p className="text-[10px] text-slate-400 text-center pt-4 border-t border-udemy-grayBorder">
                    End of reading · progress saved automatically
                  </p>
                </div>
              </div>
            </div>
          ) : (
          <div className="aspect-video bg-black rounded-xl overflow-hidden relative border border-udemy-grayBorder shadow-sm flex flex-col justify-between group">
            
            {/* Dynamic Security Watermark */}
            <div className="absolute top-4 right-4 z-20 pointer-events-none text-[10px] font-mono text-slate-400/50 select-none bg-black/50 backdrop-blur-md px-2.5 py-1 rounded border border-slate-800">
              SADI Classroom • {userEmail} • {userName}
            </div>

            {isDocumentLesson(activeLesson) && activeLesson?.assetUrl ? (
              isPdfLesson(activeLesson) ? (
                <div className="relative w-full h-full flex flex-col bg-white">
                  <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 bg-slate-50">
                    <span className="text-[11px] font-bold text-slate-600">
                      Reading online · auto-progress {activeItemProgress}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDownloadMaterials(activeLesson)}
                      className="text-[11px] font-bold text-udemy-purple inline-flex items-center gap-1 hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </button>
                  </div>
                  <iframe
                    key={activeLesson.id}
                    src={activeLesson.assetUrl}
                    title={activeLesson.title}
                    className="w-full flex-1 bg-white"
                  />
                </div>
              ) : (
                <div className="flex-1 p-8 text-center flex flex-col items-center justify-center space-y-4 max-w-md mx-auto">
                  <FileText className="w-16 h-16 text-udemy-purple" />
                  <h3 className="text-lg font-bold text-white">Word Document Study Material</h3>
                  <p className="text-xs text-slate-400">
                    Download to read offline. Opening the file also updates your progress automatically.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleDownloadMaterials(activeLesson)}
                    className="udemy-button-primary px-5 py-2.5 rounded text-xs font-bold inline-flex items-center space-x-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Document</span>
                  </button>
                </div>
              )
            ) : lowBandwidthMode ? (
              <div className="flex-1 p-8 text-center flex flex-col items-center justify-center space-y-4 max-w-md mx-auto">
                <Volume2 className="w-16 h-16 text-udemy-purple animate-pulse" />
                <h3 className="text-lg font-bold text-white">Audio Stream Fallback Active</h3>
                <p className="text-xs text-slate-400">
                  Consuming minimal internet data. Listen to the executive lecture audio stream while reviewing lesson notes below.
                </p>
                <audio controls className="w-full mt-4">
                  <source src={activeLesson?.videoUrl || ''} type="audio/mp3" />
                  Your browser does not support audio playback.
                </audio>
              </div>
            ) : (
              <video
                ref={videoRef}
                key={activeLesson?.id}
                controls
                controlsList="nodownload"
                poster={course.featuredImage || 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop'}
                className="w-full h-full object-contain"
              >
                <source src={activeLesson?.videoUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'} type="video/mp4" />
                Your browser does not support HTML5 video playback.
              </video>
            )}

            {/* Speed / type overlay */}
            <div className="bg-slate-950/90 backdrop-blur-md px-6 py-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300">
              {isDocumentLesson(activeLesson) && activeLesson?.assetUrl ? (
                <>
                  <div className="flex items-center space-x-2 text-[11px]">
                    <FileText className="w-3.5 h-3.5 text-udemy-purple" />
                    <span>{isPdfLesson(activeLesson) ? 'PDF Study Material' : 'Word Document'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadMaterials(activeLesson)}
                    className="flex items-center space-x-1 text-[11px] text-slate-300 hover:text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center space-x-3">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Speed:</span>
                    {[0.75, 1.0, 1.25, 1.5, 2.0].map((s) => (
                      <button
                        key={s}
                        onClick={() => handleSpeedChange(s)}
                        className={`px-2 py-0.5 rounded font-mono text-[11px] transition-colors ${
                          playbackSpeed === s
                            ? 'bg-udemy-purple text-slate-950 font-bold'
                            : 'bg-udemy-black text-slate-400 hover:text-white'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center space-x-2 text-[11px] text-slate-400">
                    <Video className="w-3.5 h-3.5 text-udemy-purple" />
                    <span>HD 1080p Stream</span>
                  </div>
                </>
              )}
            </div>
          </div>
          )}

          {/* Lesson Header & Auto Progress */}
          <div className="bg-white p-6 rounded-xl border border-udemy-grayBorder flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-udemy-purple tracking-wider">
                {isReadingLesson(activeLesson)
                  ? 'Reading Item'
                  : isDocumentLesson(activeLesson) && activeLesson?.assetUrl
                    ? 'Study Document'
                    : 'Active Video Lecture'}
              </span>
              <h2 className="text-xl font-bold text-udemy-black">{activeLesson?.title}</h2>
              <p className="text-xs text-slate-500 font-medium">
                {activeLesson?.summary || 'Progress is tracked automatically as you learn.'}
              </p>
              <div className="pt-2 flex items-center gap-3">
                <div className="w-40 bg-slate-100 rounded-full h-1.5 overflow-hidden border border-udemy-grayBorder">
                  <div className="bg-emerald-500 h-full transition-all" style={{ width: `${activeItemProgress}%` }} />
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-600">{activeItemProgress}%</span>
                <span className="text-[10px] text-slate-400">auto-tracked</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              {(activeLesson?.assetUrl || readingDownloadUrl) && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadMaterials(
                      activeLesson?.assetUrl
                        ? activeLesson
                        : { ...activeLesson, assetUrl: readingDownloadUrl }
                    )
                  }
                  className="px-5 py-3 rounded text-xs font-bold flex items-center space-x-2 border border-udemy-grayBorder bg-white text-udemy-black hover:bg-slate-50"
                >
                  <Download className="w-4 h-4 text-udemy-purple" />
                  <span>Download</span>
                </button>
              )}
              <button
                onClick={() => handleToggleComplete(activeLesson.id)}
                className={`px-5 py-3 rounded text-xs font-bold flex items-center space-x-2 transition-all ${
                  completedLessons[activeLesson?.id]
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'udemy-button-primary shadow-sm'
                }`}
              >
                <CheckCircle className="w-4 h-4" />
                <span>
                  {completedLessons[activeLesson?.id] ? 'Completed (auto) ✓' : 'Mark complete'}
                </span>
              </button>
            </div>
          </div>

          {/* Udemy Multi-Tab Navigation */}
          <div className="bg-white rounded-xl border border-udemy-grayBorder overflow-hidden shadow-sm">
            
            {/* Tab Navigation Headers */}
            <div className="flex items-center border-b border-udemy-grayBorder bg-slate-50 overflow-x-auto">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-6 py-4 text-xs font-bold flex items-center space-x-2 border-b-2 whitespace-nowrap transition-all ${
                  activeTab === 'overview'
                    ? 'border-udemy-purple text-udemy-purple bg-white'
                    : 'border-transparent text-slate-500 hover:text-udemy-black hover:bg-slate-100'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Overview</span>
              </button>

              <button
                onClick={() => setActiveTab('qa')}
                className={`px-6 py-4 text-xs font-bold flex items-center space-x-2 border-b-2 whitespace-nowrap transition-all ${
                  activeTab === 'qa'
                    ? 'border-udemy-purple text-udemy-purple bg-white'
                    : 'border-transparent text-slate-500 hover:text-udemy-black hover:bg-slate-100'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Q&A Discussion ({qaList.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('notes')}
                className={`px-6 py-4 text-xs font-bold flex items-center space-x-2 border-b-2 whitespace-nowrap transition-all ${
                  activeTab === 'notes'
                    ? 'border-udemy-purple text-udemy-purple bg-white'
                    : 'border-transparent text-slate-500 hover:text-udemy-black hover:bg-slate-100'
                }`}
              >
                <Edit3 className="w-4 h-4" />
                <span>Notes ({notesList.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('resources')}
                className={`px-6 py-4 text-xs font-bold flex items-center space-x-2 border-b-2 whitespace-nowrap transition-all ${
                  activeTab === 'resources'
                    ? 'border-udemy-purple text-udemy-purple bg-white'
                    : 'border-transparent text-slate-500 hover:text-udemy-black hover:bg-slate-100'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>Downloads</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div className="p-6 sm:p-8">
              
              {/* Overview Tab */}
              {activeTab === 'overview' && (
                <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
                  <h4 className="font-bold text-udemy-black text-base">About this lesson</h4>
                  {isReadingLesson(activeLesson) && activeLesson?.textContent ? (
                    <div className="space-y-3">{renderReadingBody(activeLesson.textContent)}</div>
                  ) : (
                  <p>
                    {activeLesson?.summary || `This executive online video lecture covers fundamental concepts for ${course.title}.`}
                  </p>
                  )}
                  
                  <div className="pt-4 border-t border-udemy-grayBorder grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-slate-50 border border-udemy-grayBorder">
                      <span className="font-bold text-udemy-purple uppercase tracking-wider block mb-1">Instructor</span>
                      <p className="text-udemy-black font-semibold">SADI Executive Panel & Pan-African Experts</p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-udemy-grayBorder">
                      <span className="font-bold text-emerald-700 uppercase tracking-wider block mb-1">CPD Credits</span>
                      <p className="text-udemy-black font-semibold">{course.cpdPoints || 20} Accredited CPD Points</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Q&A Discussion Tab */}
              {activeTab === 'qa' && (
                <div className="space-y-6">
                  <form onSubmit={handleAddQuestion} className="space-y-3">
                    <textarea
                      value={newQuestion}
                      onChange={(e) => setNewQuestion(e.target.value)}
                      placeholder="Ask a question about this lesson or regulatory concept..."
                      className="w-full p-4 rounded-xl bg-white border border-udemy-grayBorder text-udemy-black text-xs focus:border-udemy-purple focus:outline-none focus:ring-1 focus:ring-udemy-purple/20"
                      rows={3}
                    />
                    <button
                      type="submit"
                      className="udemy-button-primary px-5 py-2.5 rounded font-bold text-xs flex items-center space-x-2"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Post Question</span>
                    </button>
                  </form>

                  <div className="space-y-3 border-t border-udemy-grayBorder pt-4">
                    {qaList.map((qa) => (
                      <div key={qa.id} className="p-4 rounded-xl bg-slate-50 border border-udemy-grayBorder space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-udemy-purple">{qa.user}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{qa.date}</span>
                        </div>
                        <p className="text-xs text-slate-700">{qa.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Personal Notes Tab */}
              {activeTab === 'notes' && (
                <div className="space-y-6">
                  <form onSubmit={handleAddNote} className="space-y-3">
                    <textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Type a personal study note... (will tag current video time)"
                      className="w-full p-4 rounded-xl bg-white border border-udemy-grayBorder text-udemy-black text-xs focus:border-udemy-purple focus:outline-none focus:ring-1 focus:ring-udemy-purple/20"
                      rows={3}
                    />
                    <button
                      type="submit"
                      className="udemy-button-primary px-5 py-2.5 rounded font-bold text-xs flex items-center space-x-2"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Save Study Note</span>
                    </button>
                  </form>

                  <div className="space-y-3 border-t border-udemy-grayBorder pt-4">
                    {notesList.map((n) => (
                      <div key={n.id} className="p-4 rounded-xl bg-slate-50 border border-udemy-grayBorder flex items-start justify-between text-xs">
                        <div className="space-y-1">
                          <span className="px-2 py-0.5 rounded bg-udemy-purple/10 text-udemy-purple font-mono text-[10px] font-bold border border-udemy-purple/20">
                            Timestamp {n.timestamp}
                          </span>
                          <p className="text-slate-700 pt-1 font-medium">{n.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Downloads Tab */}
              {activeTab === 'resources' && (
                <div className="space-y-4">
                  <h4 className="font-bold text-udemy-black text-sm">Course Study Materials</h4>
                  <p className="text-xs text-slate-500">
                    Read online in the syllabus, or download here. Downloading also counts toward progress.
                  </p>

                  {downloadableMaterials.length === 0 ? (
                    <div className="p-5 rounded-xl bg-slate-50 border border-udemy-grayBorder text-xs text-slate-500">
                      No uploaded documents yet for this course.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      {downloadableMaterials.map((lesson: any) => (
                        <div
                          key={lesson.id}
                          className="p-5 rounded-xl bg-slate-50 border border-udemy-grayBorder flex items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <p className="font-bold text-udemy-black truncate">{lesson.title}</p>
                            <p className="text-[10px] text-slate-500 font-medium">
                              {isPdfLesson(lesson) ? 'PDF document' : 'Word document'} · Self-paced material
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadMaterials(lesson)}
                            className="p-2.5 rounded-lg bg-udemy-purple/10 text-udemy-purple border border-udemy-purple/30 hover:bg-udemy-purple/20 transition-colors shrink-0"
                            aria-label={`Download ${lesson.title}`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>

          </div>

        </div>

        {/* Sidebar: Course Module Syllabus Navigation */}
        <div className="lg:col-span-1 border-l border-udemy-grayBorder bg-white p-4 space-y-4 overflow-y-auto max-h-[calc(100vh-60px)]">
          <div className="space-y-1 pb-2 border-b border-udemy-grayBorder">
            <h3 className="text-xs font-bold text-udemy-black uppercase tracking-wider">Course Syllabus</h3>
            <p className="text-[11px] text-slate-500 font-medium">{allLessons.length || 1} Total Lessons</p>
          </div>

          <div className="space-y-4">
            {(course.modules || []).map((mod: any, mIdx: number) => (
              <div key={mod.id || mIdx} className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Module {mIdx + 1}: {mod.title}
                </h4>
                <div className="space-y-1">
                  {(mod.lessons || []).map((lesson: any) => {
                    const lIndex = allLessons.findIndex((al: any) => al.id === lesson.id);
                    const isActive = currentLessonIndex === lIndex;
                    const isDone = completedLessons[lesson.id];

                    return (
                      <button
                        key={lesson.id}
                        onClick={() => setCurrentLessonIndex(lIndex >= 0 ? lIndex : 0)}
                        className={`w-full text-left p-3 rounded text-xs transition-colors flex items-center justify-between border ${
                          isActive
                            ? 'bg-udemy-purple/5 text-udemy-purple border-udemy-purple/20 font-bold'
                            : 'bg-white border-transparent text-slate-600 hover:bg-slate-50 hover:border-udemy-grayBorder hover:text-udemy-black font-medium'
                        }`}
                      >
                        <div className="flex items-center space-x-2 truncate">
                          {isDone ? (
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : isReadingLesson(lesson) ? (
                            <BookOpen className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : isDocumentLesson(lesson) && lesson.assetUrl ? (
                            <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Video className="w-3.5 h-3.5 text-udemy-purple shrink-0" />
                          )}
                          <span className="truncate">{lesson.title}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono shrink-0 ml-1">
                          {lesson.durationMinutes || 15}m
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
};
