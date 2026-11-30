'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { CourseCard } from '@/components/courses/CourseCard';
import { DELIVERY_MODES, matchesDeliveryFilter } from '@/lib/delivery-modes';
import { displayTitle, getPrice } from '@/lib/course-display';

interface CoursesMarketplaceClientProps {
  initialCourses: any[];
  categories: any[];
  currentUser?: any;
  initialDelivery?: string;
  initialCategory?: string;
  initialQuery?: string;
}

type SortKey = 'newest' | 'title' | 'price-asc' | 'price-desc';

const courseCategoryId = (c: any) => c.category?.id || c.categoryId;

// Courses priced only in USD, or not priced at all, sort after ZAR-priced ones.
const sortPrice = (c: any) => getPrice(c).zar || Number.MAX_SAFE_INTEGER;

export function CoursesMarketplaceClient({
  initialCourses,
  categories,
  currentUser,
  initialDelivery = '',
  initialCategory = '',
  initialQuery = '',
}: CoursesMarketplaceClientProps) {
  const courses = initialCourses;
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [delivery, setDelivery] = useState(initialDelivery);
  const [cpdOnly, setCpdOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = query.trim().toLowerCase();

  const matchesOther = (c: any) =>
    (!q ||
      [c.title, c.code, c.shortDescription, c.category?.name].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )) &&
    (!cpdOnly || Number(c.cpdPoints) > 0);
  const inDelivery = (c: any, value: string) => matchesDeliveryFilter(c.deliveryMethod, value);
  const inCategory = (c: any, id: string) => !id || courseCategoryId(c) === id;

  const results = useMemo(() => {
    const list = courses.filter((c) => matchesOther(c) && inDelivery(c, delivery) && inCategory(c, category));
    if (sort === 'title') list.sort((a, b) => displayTitle(a.title).localeCompare(displayTitle(b.title)));
    if (sort === 'price-asc') list.sort((a, b) => sortPrice(a) - sortPrice(b));
    if (sort === 'price-desc') list.sort((a, b) => getPrice(b).zar - getPrice(a).zar);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, q, delivery, category, cpdOnly, sort]);

  // Only topics with published courses; empty ones would be dead ends.
  const topics = categories.filter((c) => courses.some((course) => courseCategoryId(course) === c.id));
  const activeTopic = categories.find((c) => c.id === category);

  const clearAll = () => {
    setQuery('');
    setCategory('');
    setDelivery('');
    setCpdOnly(false);
  };

  const chips: { label: string; clear: () => void }[] = [];
  if (q) chips.push({ label: `"${query.trim()}"`, clear: () => setQuery('') });
  if (activeTopic) chips.push({ label: activeTopic.name, clear: () => setCategory('') });
  if (delivery) {
    chips.push({
      label: DELIVERY_MODES.find((m) => m.value === delivery)?.label || delivery,
      clear: () => setDelivery(''),
    });
  }
  if (cpdOnly) chips.push({ label: 'Earns CPD points', clear: () => setCpdOnly(false) });

  const topicRow = (id: string, name: string) => {
    const selected = category === id;
    const count = courses.filter((c) => matchesOther(c) && inDelivery(c, delivery) && inCategory(c, id)).length;
    return (
      <li key={id || 'all'}>
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => setCategory(id)}
          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors ${
            selected ? 'bg-brand-ink text-white font-bold' : 'text-slate-700 hover:bg-brand-mist'
          }`}
        >
          <span>{name}</span>
          <span className={`text-xs tabular-nums ${selected ? 'text-white/80' : 'text-slate-500'}`}>{count}</span>
        </button>
      </li>
    );
  };

  const filters = (
    <div className="space-y-8">
      <div>
        <h2 className="!font-sans text-base !font-bold !tracking-normal text-brand-ink px-3 pb-2">Topics</h2>
        <ul className="space-y-0.5">
          {topicRow('', 'All topics')}
          {topics.map((t) => topicRow(t.id, t.name))}
        </ul>
      </div>

      <fieldset className="border-t border-brand-line pt-6">
        <legend className="sr-only">Delivery mode</legend>
        <p className="text-base font-bold text-brand-ink px-3 pb-2">Delivery mode</p>
        {[{ value: '', label: 'Any delivery mode' }, ...DELIVERY_MODES].map((m) => (
          <label
            key={m.value || 'any'}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-brand-mist cursor-pointer"
          >
            <input
              type="radio"
              name="delivery"
              checked={delivery === m.value}
              onChange={() => setDelivery(m.value)}
              className="w-4 h-4 accent-[#2B3960] shrink-0"
            />
            <span className="flex-1">{m.label}</span>
            <span className="text-xs text-slate-500 tabular-nums">
              {courses.filter((c) => matchesOther(c) && inCategory(c, category) && inDelivery(c, m.value)).length}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="border-t border-brand-line pt-6">
        <label className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-brand-mist cursor-pointer">
          <input
            type="checkbox"
            checked={cpdOnly}
            onChange={(e) => setCpdOnly(e.target.checked)}
            className="w-4 h-4 accent-[#2B3960] shrink-0"
          />
          Earns CPD points
        </label>
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[16rem_1fr] lg:gap-10">
      <aside className="hidden lg:block" aria-label="Filters">
        {filters}
      </aside>

      <div className="min-w-0">
        <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-brand-ink">
          {activeTopic ? activeTopic.name : q ? `Results for "${query.trim()}"` : 'All courses'}
        </h1>
        {activeTopic?.description ? (
          <p className="mt-3 text-base text-slate-600 max-w-2xl">{activeTopic.description}</p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 basis-full sm:basis-64 min-w-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filter courses by title, skill or code"
              placeholder="Filter by title, skill or code"
              className="w-full h-11 pl-11 pr-4 rounded-full bg-white border-[1.5px] border-brand-line text-sm text-brand-ink placeholder-slate-500 focus:border-brand-navy focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            className="lg:hidden btn-outline gap-2 !min-h-[44px]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
          <label className="flex items-center gap-2 text-sm text-slate-600 ml-auto">
            <span className="hidden sm:inline">Sort by</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort courses"
              className="h-11 px-3 rounded-[10px] border-[1.5px] border-brand-line bg-white text-sm font-semibold text-brand-ink"
            >
              <option value="newest">Newest</option>
              <option value="title">Title A–Z</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </label>
        </div>

        {filtersOpen && (
          <div className="lg:hidden mt-4 p-4 rounded-2xl border border-brand-line bg-white">
            {filters}
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="btn-primary w-full mt-6"
            >
              Show {results.length} {results.length === 1 ? 'course' : 'courses'}
            </button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 min-h-[2.25rem]">
          <p className="text-sm font-bold text-brand-ink mr-2" aria-live="polite">
            {results.length} {results.length === 1 ? 'course' : 'courses'}
          </p>
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.clear}
              aria-label={`Remove filter ${chip.label}`}
              className="inline-flex items-center gap-1.5 h-9 pl-3 pr-2.5 rounded-full bg-emerald-100 text-sm font-semibold text-brand-ink hover:bg-brand-sage transition-colors"
            >
              {chip.label}
              <X className="w-3.5 h-3.5" />
            </button>
          ))}
          {chips.length > 0 && (
            <button type="button" onClick={clearAll} className="text-sm font-bold text-brand-navy hover:underline px-2 h-9">
              Clear all
            </button>
          )}
        </div>

        {results.length === 0 ? (
          <div className="mt-6 py-16 px-6 text-center rounded-2xl bg-brand-mist">
            <h2 className="text-2xl font-semibold text-brand-ink">No courses match yet</h2>
            <p className="mt-2 text-base text-slate-600 max-w-md mx-auto">
              Clear a filter to see more, or ask us to run this training for your team.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={clearAll} className="btn-primary">
                Show all courses
              </button>
              <Link href="/request-custom" className="btn-secondary-light">
                Request training
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {results.map((course) => (
              <CourseCard key={course.id} course={course} currentUser={currentUser} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
