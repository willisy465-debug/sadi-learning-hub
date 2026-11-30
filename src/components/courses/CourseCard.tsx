'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';
import {
  coverFor,
  displayTitle,
  getPrice,
  priceLabel,
  quoteHref,
  shortDelivery,
} from '@/lib/course-display';

interface CourseCardProps {
  course: any;
  currentUser?: any;
}

/** Catalogue card: image-led top, price and action in the footer. The whole card opens the course. */
export function CourseCard({ course, currentUser }: CourseCardProps) {
  const [open, setOpen] = useState(false);
  const price = getPrice(course);
  const title = displayTitle(course.title);
  const isDemo = String(course.id).startsWith('demo-');
  const meta = [shortDelivery(course.deliveryMethod)];
  if (course.durationDays) meta.push(`${course.durationDays} ${course.durationDays === 1 ? 'day' : 'days'}`);

  return (
    <>
      <article className="course-card">
        <div className="course-card-media">
          <img
            src={coverFor(course)}
            alt=""
            loading="lazy"
            className="course-card-image w-full h-full object-cover"
          />
          {course.cpdPoints ? (
            <span className="absolute top-3 left-3 tag-sage">{course.cpdPoints} CPD</span>
          ) : null}
        </div>

        <div className="flex flex-col flex-1 pt-3.5">
          <p className="text-[0.8125rem] text-slate-500 truncate">{course.category?.name || 'Programme'}</p>
          <h3 className="mt-1 text-base font-bold text-brand-ink leading-snug line-clamp-2">
            {/* Stretched link: covers the card and sits under the action button */}
            <Link href={`/courses/${course.slug}`} className="course-card-link">
              {title}
            </Link>
          </h3>
          <p className="mt-1.5 text-[0.8125rem] text-slate-500">{meta.join(' · ')}</p>

          <div className="mt-auto pt-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              {price.ready ? (
                <>
                  <p className="text-base font-bold text-brand-ink tabular-nums">{priceLabel(course)}</p>
                  {price.zar > 0 && price.usd > 0 ? (
                    <p className="text-xs text-slate-500 tabular-nums">USD {price.usd.toLocaleString('en-US')}</p>
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-slate-500">Price on request</p>
              )}
            </div>
            {price.ready && !isDemo ? (
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={`Enrol in ${title}`}
                className="btn-outline relative z-10"
              >
                Enrol
              </button>
            ) : (
              <Link
                href={isDemo ? `/courses/${course.slug}` : quoteHref(course)}
                className="btn-outline relative z-10"
              >
                {isDemo ? 'View' : 'Get a quote'}
              </Link>
            )}
          </div>
        </div>
      </article>

      {open && (
        <InstantCheckoutModal
          course={{ ...course, title }}
          isOpen={open}
          onClose={() => setOpen(false)}
          currentUser={currentUser}
        />
      )}
    </>
  );
}
