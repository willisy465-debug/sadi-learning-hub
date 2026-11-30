'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CourseCard } from '@/components/courses/CourseCard';

interface FeaturedCoursesProps {
  courses: any[];
  currentUser?: any;
}

const PREVIEW_COUNT = 8;

/** Course grid with topic pills. Pills only list topics that have courses to show. */
export function FeaturedCourses({ courses, currentUser }: FeaturedCoursesProps) {
  const [topic, setTopic] = useState('');

  const topics = useMemo(() => {
    const map = new Map<string, { name: string; slug: string }>();
    courses.forEach((c) => {
      if (c.category?.id) map.set(c.category.id, { name: c.category.name, slug: c.category.slug });
    });
    return Array.from(map, ([id, t]) => ({ id, ...t }));
  }, [courses]);

  const active = topics.find((t) => t.id === topic);
  const visible = (topic ? courses.filter((c) => c.category?.id === topic) : courses).slice(0, PREVIEW_COUNT);

  return (
    <div className="space-y-6">
      <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 py-1">
        <button
          type="button"
          aria-pressed={topic === ''}
          onClick={() => setTopic('')}
          className={`pill ${topic === '' ? 'pill-active' : ''}`}
        >
          All courses
        </button>
        {topics.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={topic === t.id}
            onClick={() => setTopic(t.id)}
            className={`pill ${topic === t.id ? 'pill-active' : ''}`}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {visible.map((course) => (
          <CourseCard key={course.id} course={course} currentUser={currentUser} />
        ))}
      </div>

      <Link
        href={active ? `/courses?category=${active.slug}` : '/courses'}
        className="inline-flex items-center gap-1.5 text-base font-bold text-brand-navy hover:underline"
      >
        {active ? `See all in ${active.name}` : 'Browse all courses'}
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
