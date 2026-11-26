'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Search, BookOpen } from 'lucide-react';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';
import {
  DEFAULT_DELIVERY_MODE,
  DELIVERY_MODES,
  formatDeliveryLabel,
  matchesDeliveryFilter,
} from '@/lib/delivery-modes';

interface CoursesMarketplaceClientProps {
  initialCourses: any[];
  categories: any[];
  currentUser?: any;
  initialDelivery?: string;
}

export function CoursesMarketplaceClient({
  initialCourses,
  categories,
  currentUser,
  initialDelivery = DEFAULT_DELIVERY_MODE,
}: CoursesMarketplaceClientProps) {
  const [courses] = useState(initialCourses);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedDelivery, setSelectedDelivery] = useState(
    initialDelivery || DEFAULT_DELIVERY_MODE
  );
  const [selectedCourseForCheckout, setSelectedCourseForCheckout] = useState<any>(null);

  const underSelfPaced = selectedDelivery === 'ONLINE_SELF_PACED' || selectedDelivery === '';

  const filteredCourses = courses.filter((course) => {
    const matchesQuery = query
      ? course.title.toLowerCase().includes(query.toLowerCase()) ||
        course.code.toLowerCase().includes(query.toLowerCase()) ||
        (course.shortDescription &&
          course.shortDescription.toLowerCase().includes(query.toLowerCase()))
      : true;
    const matchesCat = selectedCategory
      ? course.categoryId === selectedCategory ||
        (course.category && course.category.id === selectedCategory)
      : true;
    const matchesDel = matchesDeliveryFilter(course.deliveryMethod, selectedDelivery);
    return matchesQuery && matchesCat && matchesDel;
  });

  return (
    <div className="space-y-8">
      {/* Delivery branch selector */}
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Delivery mode
        </p>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {DELIVERY_MODES.map((mode) => (
            <button
              key={mode.value}
              type="button"
              onClick={() => {
                setSelectedDelivery(mode.value);
                if (mode.value !== 'ONLINE_SELF_PACED') setSelectedCategory('');
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                selectedDelivery === mode.value
                  ? 'bg-brand-navy text-white shadow-lg shadow-brand-navy/20'
                  : 'bg-white text-brand-navy border border-brand-line hover:border-brand-navy/40'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categories under Online Self-Paced main branch */}
      {underSelfPaced && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Topic
          </p>
          <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === ''
                  ? 'bg-brand-sage text-brand-navyDark'
                  : 'bg-white text-brand-ink border border-brand-line hover:border-slate-300'
              }`}
            >
              All categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(selectedCategory === c.id ? '' : c.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === c.id
                    ? 'bg-brand-sage text-brand-navyDark'
                    : 'bg-white text-brand-ink border border-brand-line hover:border-slate-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="glass-panel p-5 rounded-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748b] absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses, skills, codes…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-black text-sm focus:border-[#2B3960] focus:outline-none focus:ring-1 focus:ring-[#2B3960]/30 placeholder-slate-400"
            />
          </div>

          {!underSelfPaced ? (
            <p className="text-sm text-slate-600 px-1">
              Showing {formatDeliveryLabel(selectedDelivery)} programmes
            </p>
          ) : null}
        </div>

        {(query || selectedCategory || selectedDelivery !== DEFAULT_DELIVERY_MODE) && (
          <div className="flex items-center justify-between pt-3 border-t border-brand-line text-xs">
            <span className="text-[#64748b] font-medium">
              Showing {filteredCourses.length} course{filteredCourses.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('');
                setSelectedDelivery(DEFAULT_DELIVERY_MODE);
              }}
              className="text-brand-navy font-semibold hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {filteredCourses.length === 0 ? (
        <div className="glass-panel p-12 text-center rounded-3xl space-y-3">
          <BookOpen className="w-10 h-10 text-[#64748b] mx-auto" />
          <h3 className="text-lg font-bold text-black">No courses match this filter</h3>
          <p className="text-xs text-[#64748b]">
            Try a different search term or topic.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredCourses.map((course) => {
            const zar = Number(course.priceZar) || 0;
            const usd = Number(course.priceUsd) || 0;
            const priceReady = zar > 0 || usd > 0;

            return (
              <div
                key={course.id}
                className="course-card bg-white rounded-2xl border border-brand-line overflow-hidden flex flex-col justify-between group relative"
              >
                <div className="space-y-4">
                  <div className="aspect-video rounded-t-2xl overflow-hidden relative bg-brand-mist">
                    <img
                      src={
                        course.featuredImage ||
                        'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop'
                      }
                      alt={course.title}
                      className="course-card-image w-full h-full object-cover"
                    />
                  </div>

                  <div className="px-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="category-label truncate">
                        {course.category?.name || 'Programme'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-brand-mist text-slate-600 border border-brand-line text-[10px] font-semibold shrink-0">
                        {formatDeliveryLabel(course.deliveryMethod)}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-brand-navy group-hover:text-brand-navyDark transition-colors line-clamp-2 leading-snug tracking-[-0.01em]">
                      <Link href={`/courses/${course.slug}`}>
                        {String(course.title || '')
                          .replace(/Manangement/gi, 'Management')
                          .replace(/Communication:\s*Writing/gi, 'Communication: Writing')
                          .replace(/Communication:Writing/gi, 'Communication: Writing')}
                      </Link>
                    </h3>

                    {course.shortDescription && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {course.shortDescription}
                      </p>
                    )}

                    <div className="flex items-center space-x-3 text-[11px] text-[#64748b] pt-1">
                      {course.durationDays ? <span>{course.durationDays} days</span> : null}
                      {course.durationDays && course.cpdPoints ? <span>•</span> : null}
                      {course.cpdPoints ? (
                        <span className="text-emerald-600 font-bold">{course.cpdPoints} CPD</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-4 border-t border-brand-mist space-y-3 bg-brand-mist/50 mt-4 rounded-b-2xl">
                  {priceReady ? (
                    <div className="flex items-baseline space-x-2 flex-wrap gap-y-1">
                      <span className="text-lg font-semibold text-brand-gold">
                        ZAR {zar.toLocaleString()}
                      </span>
                      {usd > 0 && (
                        <span className="text-sm text-[#64748b]">USD {usd.toLocaleString()}</span>
                      )}
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-2">
                    {priceReady ? (
                      <button
                        type="button"
                        onClick={() => setSelectedCourseForCheckout(course)}
                        className="btn-primary w-full text-sm !py-2.5"
                      >
                        Enrol
                      </button>
                    ) : (
                      <Link
                        href={`/course-packs?course=${encodeURIComponent(course.code || course.title)}`}
                        className="btn-primary w-full text-sm !py-2.5 text-center"
                      >
                        Request a quote
                      </Link>
                    )}
                    <Link
                      href={`/courses/${course.slug}`}
                      className="text-center text-sm font-semibold text-brand-navy hover:underline py-1"
                    >
                      View details
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedCourseForCheckout && (
        <InstantCheckoutModal
          course={selectedCourseForCheckout}
          isOpen={!!selectedCourseForCheckout}
          onClose={() => setSelectedCourseForCheckout(null)}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}
