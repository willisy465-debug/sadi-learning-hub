import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { BookOpen, ArrowRight, Award } from 'lucide-react';
import { coverFor } from '@/lib/course-display';
import { HomeHero } from '@/components/home/HomeHero';
import { FeaturedCourses } from '@/components/home/FeaturedCourses';

export const dynamic = 'force-dynamic';

const WAYS_TO_LEARN = [
  {
    href: '/courses?delivery=INSTRUCTOR_LED_LIVE',
    src: '/hero/slide-live-sessions.jpg',
    title: 'Instructor-led live sessions',
    text: 'Join a scheduled online class on Microsoft Teams or Zoom. Ask questions in real time and work through practical case studies together.',
  },
  {
    href: '/courses?delivery=ONLINE_SELF_PACED',
    src: '/hero/slide-self-paced.jpg',
    title: 'Self-paced e-learning',
    text: 'Enrol any time and learn on your schedule. Read the course notes online or download them, then complete a short assessment.',
  },
  {
    href: '/request-custom',
    src: '/hero/slide-in-house.jpg',
    title: 'Virtual in-house training',
    text: 'Private online programmes tailored to your organisation, for companies, ministries and institutions on your preferred platform.',
  },
];

const AUDIENCES = [
  {
    href: '/courses',
    src: '/hero/slide-individuals.jpg',
    title: 'Individuals and professionals',
    text: 'Build practical skills, grow in your current role or prepare for your next opportunity.',
    cta: 'Browse courses',
  },
  {
    href: '/course-packs',
    src: '/hero/slide-employers.jpg',
    title: 'Employers and HR teams',
    text: 'Buy course packs and give colleagues across locations the same training.',
    cta: 'See course packs',
  },
  {
    href: '/request-custom',
    src: '/hero/slide-government.jpg',
    title: 'Government and institutions',
    text: 'Tailored training for a department, project team or staff across multiple offices.',
    cta: 'Request training',
  },
];

const CONTAINER = 'max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8';
const HEADING = 'font-display text-[1.875rem] sm:text-4xl font-semibold text-brand-ink tracking-[-0.02em]';

export default async function HomePage() {
  let courses: any[] = [];
  let currentUser: any = null;

  try {
    currentUser = await getCurrentUser();
    courses = await prisma.course.findMany({
      where: { isPublished: true },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
      take: 24,
    });
  } catch (err) {
    console.error('HomePage database query error:', err);
    courses = [];
  }

  // One tile per topic that has courses, using its newest course cover.
  const topicMap = new Map<string, { name: string; slug: string; image: string; count: number }>();
  courses.forEach((c) => {
    if (!c.category) return;
    const found = topicMap.get(c.category.id);
    if (found) found.count += 1;
    else
      topicMap.set(c.category.id, {
        name: c.category.name,
        slug: c.category.slug,
        image: c.category.imageUrl || coverFor(c),
        count: 1,
      });
  });
  const topics = Array.from(topicMap.values());

  return (
    <div>
      <HomeHero topics={topics} />

      <section className={`${CONTAINER} pt-16 sm:pt-20 space-y-6`}>
        <h2 className={HEADING}>Pick your next course</h2>
        {courses.length === 0 ? (
          <div className="py-16 text-center space-y-3 border border-dashed border-brand-line rounded-2xl">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-base font-semibold text-slate-700">No published courses yet</p>
            <p className="text-sm text-slate-500">Courses appear here once an admin publishes them.</p>
          </div>
        ) : (
          <FeaturedCourses courses={courses} currentUser={currentUser} />
        )}
      </section>

      {topics.length > 2 && (
        <section className="pt-20 sm:pt-24">
          <div className={`${CONTAINER} pb-6`}>
            <h2 className={HEADING}>Explore by topic</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {topics.slice(0, 6).map((t) => (
              <Link
                key={t.slug}
                href={`/courses?category=${t.slug}`}
                className="group relative aspect-square xl:aspect-[4/5] overflow-hidden bg-brand-ink"
              >
                <img
                  src={t.image}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:opacity-90 group-hover:scale-105 transition duration-500"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-brand-ink via-brand-ink/40 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-white">
                  <span className="block text-base sm:text-lg font-bold leading-snug">{t.name}</span>
                  <span className="block text-sm text-white/80 mt-1">
                    {t.count} {t.count === 1 ? 'course' : 'courses'}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className={`${CONTAINER} py-20 sm:py-24`}>
        <h2 className={HEADING}>Three ways to learn</h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-10">
          {WAYS_TO_LEARN.map((card) => (
            <Link key={card.title} href={card.href} className="group block">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-brand-mist">
                <img
                  src={card.src}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <h3 className="mt-4 text-xl font-bold text-brand-ink group-hover:underline underline-offset-4">
                {card.title}
              </h3>
              <p className="mt-2 text-base text-slate-600">{card.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-brand-mist">
        <div className={`${CONTAINER} py-20 sm:py-24`}>
          <h2 className={HEADING}>Who we serve</h2>
          <div className="mt-8 divide-y divide-brand-line border-y border-brand-line">
            {AUDIENCES.map((a) => (
              <Link
                key={a.title}
                href={a.href}
                className="group grid sm:grid-cols-[11rem_1fr_auto] gap-4 sm:gap-8 items-center py-6"
              >
                <img
                  src={a.src}
                  alt=""
                  loading="lazy"
                  className="w-full sm:w-44 aspect-video object-cover rounded-xl"
                />
                <div>
                  <h3 className="text-xl font-bold text-brand-ink">{a.title}</h3>
                  <p className="mt-1 text-base text-slate-600 max-w-2xl">{a.text}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-base font-bold text-brand-navy group-hover:underline">
                  {a.cta}
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand-sage">
        <div
          className={`${CONTAINER} py-14 sm:py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8`}
        >
          <div className="max-w-2xl">
            <h2 className={HEADING}>Professional board certifications</h2>
            <p className="mt-3 text-lg text-brand-ink/85">
              AAPM® and GAFM® designation pathways with online study and assessment through SADI Online.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/certifications?body=AAPM" className="btn-primary">
              <Award className="w-4 h-4" />
              AAPM catalogue
            </Link>
            <Link href="/certifications?body=GAFM" className="btn-secondary-light">
              GAFM catalogue
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
