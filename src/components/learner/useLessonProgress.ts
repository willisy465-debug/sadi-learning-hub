'use client';

import { useCallback, useRef, useState } from 'react';

type Quiz = { id: string; title: string };

/** Lessons count as done from this point, matching /api/learner/progress. */
const DONE_AT = 85;
const SAVE_STEP = 10;

type Payload = {
  lessonId: string;
  progressPercent: number;
  isCompleted: boolean;
  lastPosition: number;
  source: string;
};

export function useLessonProgress(lessons: any[], onQuizUnlocked: (quiz: Quiz) => void) {
  const isDone = (l: any) => Boolean(l.progresses?.[0]?.isCompleted);
  const [completed, setCompleted] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(lessons.filter(isDone).map((l) => [l.id, true]))
  );
  const [percent, setPercent] = useState<Record<string, number>>(() =>
    Object.fromEntries(lessons.filter(isDone).map((l) => [l.id, 100]))
  );
  const [saveFailed, setSaveFailed] = useState(false);

  // Refs, so scroll and video handlers never act on stale state.
  const done = useRef<Record<string, boolean>>({ ...completed });
  const best = useRef<Record<string, number>>({ ...percent });
  const saved = useRef<Record<string, number>>({ ...percent });
  const unmarked = useRef<Record<string, boolean>>({});
  const failed = useRef<Record<string, Payload>>({});
  // One request at a time, so an older save can never overwrite a newer one.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const send = useCallback(
    (payload: Payload) => {
      queue.current = queue.current.then(async () => {
        try {
          const res = await fetch('/api/learner/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: true,
          });
          if (!res.ok) throw new Error(`Progress save failed (${res.status})`);
          const data = await res.json();
          delete failed.current[payload.lessonId];
          setSaveFailed(Object.keys(failed.current).length > 0);
          if (data?.quizUnlocked?.id) {
            onQuizUnlocked({ id: data.quizUnlocked.id, title: data.quizUnlocked.title || '' });
          }
        } catch (err) {
          console.warn(err);
          failed.current[payload.lessonId] = payload;
          setSaveFailed(true);
        }
      });
    },
    [onQuizUnlocked]
  );

  /** Progress from reading, watching or downloading. Never lowers progress. */
  const track = useCallback(
    (lessonId: string, value: number, source: string, lastPosition = 0) => {
      if (!lessonId || done.current[lessonId] || unmarked.current[lessonId]) return;
      const next = Math.max(0, Math.min(100, Math.round(value)));
      if (next <= (best.current[lessonId] || 0)) return;
      best.current[lessonId] = next;
      const complete = next >= DONE_AT;
      setPercent((s) => ({ ...s, [lessonId]: complete ? 100 : next }));
      if (complete) {
        done.current[lessonId] = true;
        setCompleted((s) => ({ ...s, [lessonId]: true }));
      } else if (next - (saved.current[lessonId] || 0) < SAVE_STEP) {
        return;
      }
      saved.current[lessonId] = next;
      send({ lessonId, progressPercent: complete ? 100 : next, isCompleted: complete, lastPosition, source });
    },
    [send]
  );

  /** The learner's own choice; automatic tracking will not override an unmark. */
  const toggle = useCallback(
    (lessonId: string) => {
      const next = !done.current[lessonId];
      done.current[lessonId] = next;
      unmarked.current[lessonId] = !next;
      best.current[lessonId] = saved.current[lessonId] = next ? 100 : 0;
      setCompleted((s) => ({ ...s, [lessonId]: next }));
      setPercent((s) => ({ ...s, [lessonId]: next ? 100 : 0 }));
      send({ lessonId, progressPercent: next ? 100 : 0, isCompleted: next, lastPosition: 0, source: 'manual' });
    },
    [send]
  );

  const retry = useCallback(() => {
    const pending = Object.values(failed.current);
    pending.forEach(send);
  }, [send]);

  return { completed, percent, saveFailed, track, toggle, retry };
}
