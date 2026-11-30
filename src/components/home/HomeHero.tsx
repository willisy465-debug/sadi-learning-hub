import React from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';

interface HomeHeroProps {
  topics: { name: string; slug: string }[];
}

export function HomeHero({ topics }: HomeHeroProps) {
  return (
    <section className="bg-brand-ink text-white overflow-hidden">
      <div className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 lg:py-20 grid lg:grid-cols-[1.15fr_1fr] gap-12 lg:gap-16 items-center">
        <div className="min-w-0">
          <h1 className="font-display text-[2.5rem] sm:text-6xl xl:text-[4.25rem] font-semibold leading-[1.06] tracking-[-0.02em]">
            Build your skills. <br />
            <span className="hero-underline">Equip your team.</span>
          </h1>
          <p className="mt-6 text-lg text-white/80 max-w-xl">
            Affordable, practical online training for individuals and teams. Join a live class, learn at your own
            pace or arrange tailored training for your organisation.
          </p>

          <form action="/courses" method="get" role="search" className="mt-8 max-w-xl relative">
            <label htmlFor="hero-search" className="sr-only">
              What do you want to learn?
            </label>
            <Search className="w-5 h-5 hidden sm:block text-slate-500 absolute left-5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="hero-search"
              name="q"
              type="search"
              placeholder="What do you want to learn?"
              className="w-full h-[3.75rem] rounded-full bg-white pl-6 sm:pl-[3.25rem] pr-16 sm:pr-32 text-base text-brand-ink placeholder-slate-500"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1.5 top-1.5 bottom-1.5 w-12 sm:w-auto sm:px-6 inline-flex items-center justify-center rounded-full bg-brand-sage hover:bg-emerald-400 text-brand-ink text-base font-bold transition-colors"
            >
              <Search className="w-5 h-5 sm:hidden" />
              <span className="hidden sm:inline">Search</span>
            </button>
          </form>

          {topics.length > 0 && (
            <div className="mt-6 hidden sm:flex flex-wrap gap-2 max-w-xl">
              {topics.slice(0, 5).map((t) => (
                <Link key={t.slug} href={`/courses?category=${t.slug}`} className="pill pill-dark">
                  {t.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-x-7 gap-y-3">
            <Link href="/course-packs" className="btn-text-link">
              Course packs for teams
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/request-custom" className="btn-text-link">
              In-house training
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="hidden lg:grid grid-cols-2 gap-4" aria-hidden="true">
          <img src="/hero/slide-self-paced.jpg" alt="" className="w-full aspect-[3/4] object-cover rounded-2xl" />
          <div className="grid grid-rows-2 gap-4 translate-y-10">
            <img src="/hero/slide-individuals.jpg" alt="" className="w-full h-full min-h-0 object-cover rounded-2xl" />
            <img src="/hero/slide-live-sessions.jpg" alt="" className="w-full h-full min-h-0 object-cover rounded-2xl" />
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap gap-x-8 gap-y-2 text-sm text-white/75">
          <Link href="/about" className="hover:text-white">
            ISO 9001 compliant
          </Link>
          <Link href="/courses" className="hover:text-white">
            CPD accredited
          </Link>
          <Link href="/verify" className="hover:text-white">
            Certificates verified by QR or reference number
          </Link>
        </div>
      </div>
    </section>
  );
}
