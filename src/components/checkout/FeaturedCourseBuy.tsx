'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';

interface FeaturedCourseBuyProps {
  course: {
    id: string;
    code: string;
    title: string;
    slug: string;
    priceZar: number;
    priceUsd: number;
    durationDays?: number;
    cpdPoints?: number;
  };
}

export function FeaturedCourseBuy({ course }: FeaturedCourseBuyProps) {
  const [open, setOpen] = useState(false);
  const isDemo = typeof course.id === 'string' && course.id.startsWith('demo-');

  if (isDemo) {
    return (
      <Link href={`/courses/${course.slug}`} className="btn-primary w-full text-sm !py-2.5">
        View & Enroll
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-primary w-full text-sm !py-2.5">
        Buy Course
      </button>
      <InstantCheckoutModal course={course} isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}
