'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

/**
 * position: focal point kept in view when the picture is cropped.
 * zoom: enlarges from the left on wide screens, moving the subject clear of the headline.
 */
const SLIDES = [
  { src: '/hero/rolling/smiling-learner.jpg', position: '44% 0%', zoom: 1.12 },
  { src: '/hero/rolling/taking-notes.jpg', position: '78% 50%', zoom: 1 },
  { src: '/hero/rolling/elearning-ideas.jpg', position: '50% 45%', zoom: 1.2 },
  { src: '/hero/rolling/focused-learner.jpg', position: '35% 40%', zoom: 1 },
  { src: '/hero/rolling/global-education.jpg', position: '36% 45%', zoom: 1.2 },
];

const COUNT = SLIDES.length;
const AUTO_MS = 6000;
const SWIPE_PX = 50;

/** Hero section whose background is a set of rolling, decorative pictures. */
export function HeroCarousel({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const [view, setView] = useState({ index: 0, prev: -1, dir: 1 });
  const [playing, setPlaying] = useState(true);
  const [ready, setReady] = useState(false); // load the other pictures after first paint
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setReady(true);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
  }, []);

  const move = (dir: 1 | -1) =>
    setView((v) => ({ index: (v.index + dir + COUNT) % COUNT, prev: v.index, dir }));
  const jump = (to: number) =>
    setView((v) => (to === v.index ? v : { index: to, prev: v.index, dir: to > v.index ? 1 : -1 }));

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (!document.hidden) move(1);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [playing, view]);

  const control =
    'inline-flex items-center justify-center w-11 h-11 rounded-full bg-brand-ink/70 hover:bg-brand-ink border border-white/25 text-white transition-colors';

  return (
    <section
      className="relative isolate overflow-hidden bg-brand-ink text-white"
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="absolute inset-x-0 top-0 h-[28rem] sm:h-[34rem] lg:h-full -z-20" aria-hidden="true">
        {SLIDES.map((s, i) => {
          const current = i === view.index;
          const leaving = i === view.prev;
          if (!ready && !current) return null;
          return (
            <div
              key={s.src}
              data-slide={i + 1}
              className={`absolute inset-0 overflow-hidden ${
                current ? (view.prev >= 0 ? 'hero-slide-in' : '') : leaving ? 'hero-slide-out' : 'invisible'
              }`}
              style={{ '--dir': view.dir } as React.CSSProperties}
            >
              <img
                src={s.src}
                alt=""
                draggable={false}
                className="hero-picture"
                style={
                  {
                    objectPosition: s.position,
                    '--zoom': s.zoom,
                    animationPlayState: playing ? 'running' : 'paused',
                  } as React.CSSProperties
                }
              />
            </div>
          );
        })}
      </div>
      <div className="hero-shade absolute inset-0 -z-10" aria-hidden="true" />

      <div className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 pt-52 sm:pt-64 lg:pt-20 pb-8 lg:min-h-[38rem] flex flex-col">
        <div className="max-w-xl my-auto">{children}</div>

        <div role="group" aria-label="Background pictures" className="mt-8 flex items-center justify-between lg:justify-end gap-5">
          <div className="flex">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                onClick={() => jump(i)}
                aria-label={`Show picture ${i + 1}`}
                aria-current={i === view.index ? 'true' : undefined}
                className="group h-11 px-1 inline-flex items-center"
              >
                <span
                  className={`block h-2 rounded-full ring-1 ring-brand-ink/40 transition-all ${
                    i === view.index ? 'w-7 bg-brand-sage' : 'w-4 bg-white/70 group-hover:bg-white'
                  }`}
                />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause pictures' : 'Play pictures'}
              className={control}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button type="button" onClick={() => move(-1)} aria-label="Previous picture" className={control}>
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button type="button" onClick={() => move(1)} aria-label="Next picture" className={control}>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {footer}
    </section>
  );
}
