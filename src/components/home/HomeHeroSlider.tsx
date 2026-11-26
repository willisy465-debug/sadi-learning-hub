'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Users } from 'lucide-react';

const SLIDE_COUNT = 3;
const AUTO_MS = 7000;

export function HomeHeroSlider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % SLIDE_COUNT);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const go = (next: number) => setIndex((next + SLIDE_COUNT) % SLIDE_COUNT);

  const slideClass = (i: number) =>
    `relative [grid-area:1/1] flex items-center transition-opacity duration-700 ${
      index === i
        ? 'opacity-100 z-10 pointer-events-auto'
        : 'opacity-0 z-0 pointer-events-none invisible'
    }`;

  return (
    <section
      className="relative overflow-hidden rounded-b-[2rem] bg-brand-navy"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="grid">
        {/* Slide 1 — Welcome + tagline */}
        <div className={slideClass(0)} aria-hidden={index !== 0}>
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, #1B2A4A 0%, #243556 48%, #365E49 100%), radial-gradient(circle at 20% 20%, rgba(162,206,183,0.45), transparent 42%)',
            }}
          />
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-24 space-y-5">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-brand-sage">
              SADI Online · Southern Africa Development Institute
            </p>
            <h1 className="font-display text-[2.25rem] sm:text-5xl lg:text-6xl font-semibold tracking-[-0.02em] text-white max-w-3xl leading-[1.08]">
              Build your skills. Equip your team.
            </h1>
            <p className="text-base text-white/85 max-w-2xl leading-[1.6]">
              Affordable, practical online training for individuals and teams. Join a live class, learn at your
              own pace or arrange tailored training for your organisation.
            </p>
            <div className="relative z-20 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 pt-2">
              <Link href="/courses" className="btn-hero-primary cursor-pointer justify-center">
                <BookOpen className="w-4 h-4" />
                Browse courses
              </Link>
              <Link href="/course-packs" className="btn-secondary-dark cursor-pointer justify-center">
                <Users className="w-4 h-4 text-brand-sage" />
                Course packs for teams
              </Link>
              <Link href="/request-custom" className="btn-text-link cursor-pointer">
                In-house training
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="relative z-20 flex flex-wrap gap-2 pt-3">
              <Link
                href="/about"
                className="inline-flex items-center px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-white/90 hover:bg-white/20 cursor-pointer"
              >
                ISO 9001 Compliant
              </Link>
              <Link
                href="/courses"
                className="inline-flex items-center px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-white/90 hover:bg-white/20 cursor-pointer"
              >
                CPD accredited
              </Link>
            </div>
          </div>
        </div>

        {/* Slide 2 — Three ways to learn */}
        <div className={slideClass(1)} aria-hidden={index !== 1}>
          <div className="absolute inset-0 bg-gradient-to-br from-brand-navy via-brand-navyDark to-[#2F5340]" />
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-24 space-y-6">
            <h2 className="font-display text-[1.75rem] sm:text-4xl font-semibold text-white tracking-[-0.02em]">
              Three ways to learn with SADI Online
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  href: '/courses?delivery=INSTRUCTOR_LED_LIVE',
                  src: '/hero/slide-live-sessions.jpg',
                  title: 'Instructor-Led Live Sessions',
                  text: 'Join a scheduled online class on Microsoft Teams or Zoom. Ask questions in real time and work through practical case studies together.',
                },
                {
                  href: '/courses?delivery=ONLINE_SELF_PACED',
                  src: '/hero/slide-self-paced.jpg',
                  title: 'Self-Paced E-Learning',
                  text: 'Enrol any time and learn on your schedule. Read the course notes online or download them, then complete a short assessment.',
                },
                {
                  href: '/request-custom',
                  src: '/hero/slide-in-house.jpg',
                  title: 'Virtual In-House Training',
                  text: 'Private online programmes tailored to your organisation — for companies, ministries and institutions on your preferred platform.',
                },
              ].map((card) => (
                <Link
                  key={card.title}
                  href={card.href}
                  className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 backdrop-blur-sm hover:border-brand-sage/60 hover:bg-white/10 transition-colors cursor-pointer block"
                >
                  <div className="hidden sm:block aspect-video overflow-hidden">
                    <img src={card.src} alt={card.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 space-y-2">
                    <h3 className="font-display text-base font-semibold text-white tracking-[-0.02em]">
                      {card.title}
                    </h3>
                    <p className="text-sm text-white/80 leading-[1.6]">{card.text}</p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-sage">
                      Learn more <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Slide 3 — Who we serve */}
        <div className={slideClass(2)} aria-hidden={index !== 2}>
          <div className="absolute inset-0 bg-gradient-to-br from-[#1B2A4A] via-[#243556] to-[#365E49]" />
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-24 space-y-6">
            <h2 className="font-display text-[1.75rem] sm:text-4xl font-semibold text-white tracking-[-0.02em]">
              Who we serve
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  href: '/courses',
                  src: '/hero/slide-individuals.jpg',
                  title: 'Individuals & professionals',
                  text: 'Build practical skills, grow in your current role or prepare for your next opportunity.',
                },
                {
                  href: '/course-packs',
                  src: '/hero/slide-employers.jpg',
                  title: 'Employers & HR teams',
                  text: 'Affordable staff development — buy course packs and give colleagues across locations the same training.',
                },
                {
                  href: '/request-custom',
                  src: '/hero/slide-government.jpg',
                  title: 'Government & institutions',
                  text: 'Tailored training for a department, project team or staff across multiple offices.',
                },
              ].map((card) => (
                <Link
                  key={card.title}
                  href={card.href}
                  className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 backdrop-blur-sm hover:border-brand-sage/60 hover:bg-white/10 transition-colors cursor-pointer block"
                >
                  <div className="hidden sm:block aspect-video overflow-hidden">
                    <img src={card.src} alt={card.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 space-y-2">
                    <h3 className="font-display text-base font-semibold text-white tracking-[-0.02em]">
                      {card.title}
                    </h3>
                    <p className="text-sm text-white/80 leading-[1.6]">{card.text}</p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-sage">
                      Get started <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-5 left-0 right-0 z-30 flex items-center justify-center gap-4 px-4 pointer-events-none">
        <div className="flex items-center gap-4 pointer-events-auto">
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() => go(index - 1)}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  i === index ? 'w-8 bg-brand-sage' : 'w-2.5 bg-white/40 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => go(index + 1)}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
