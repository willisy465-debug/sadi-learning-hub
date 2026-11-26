import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookOpen, Award, ArrowRight, CheckCircle2 } from 'lucide-react';
import { FeaturedCourseBuy } from '@/components/checkout/FeaturedCourseBuy';
import { HomeHeroSlider } from '@/components/home/HomeHeroSlider';

export const dynamic = 'force-dynamic';

function displayTitle(title: string) {
  return String(title || '')
    .replace(/Manangement/gi, 'Management')
    .replace(/Communication:\s*Writing/gi, 'Communication: Writing')
    .replace(/Communication:Writing/gi, 'Communication: Writing');
}

function formatPrice(course: { priceZar?: number | null; priceUsd?: number | null }) {
  const zar = Number(course.priceZar) || 0;
  const usd = Number(course.priceUsd) || 0;
  if (zar <= 0 && usd <= 0) {
    return { ready: false as const };
  }
  return {
    ready: true as const,
    zar,
    usd,
  };
}

export default async function HomePage() {
  let courses: any[] = [];

  try {
    courses = await prisma.course.findMany({
      where: { isPublished: true },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
      take: 12,
    });
  } catch (err) {
    console.error('HomePage database query error:', err);
    courses = [];
  }

  return (
    <div className="space-y-24 pb-24">
      <HomeHeroSlider />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-brand-line pb-6">
          <div>
            <h2 className="font-display text-[1.75rem] sm:text-4xl font-semibold text-brand-navy tracking-[-0.02em]">
              Course catalogue
            </h2>
            <p className="text-base text-slate-600 mt-2 leading-[1.6]">
              Published programmes available for enrolment now.
            </p>
          </div>
          <Link
            href="/courses"
            className="text-sm font-semibold text-brand-navy hover:text-brand-navyDark inline-flex items-center gap-1"
          >
            View full catalogue
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="py-16 text-center space-y-3 border border-dashed border-brand-line rounded-2xl">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">No published courses yet</p>
            <p className="text-sm text-slate-500">Courses appear here once an admin publishes them.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {courses.map((course) => {
              const price = formatPrice(course);
              const title = displayTitle(course.title);
              return (
                <article
                  key={course.id}
                  className="course-card group bg-white rounded-2xl border border-brand-line overflow-hidden flex flex-col"
                >
                  <Link href={`/courses/${course.slug}`} className="block overflow-hidden">
                    <div className="aspect-video bg-brand-mist overflow-hidden relative">
                      <img
                        src={
                          course.featuredImage ||
                          'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop'
                        }
                        alt={title}
                        className="course-card-image w-full h-full object-cover"
                      />
                    </div>
                  </Link>

                  <div className="p-4 flex flex-col flex-1 gap-3">
                    <div className="space-y-1.5 flex-1">
                      <p className="category-label">{course.category?.name || 'Programme'}</p>
                      <h3 className="text-[0.95rem] font-semibold text-brand-navy leading-snug line-clamp-2 tracking-[-0.01em]">
                        <Link href={`/courses/${course.slug}`}>{title}</Link>
                      </h3>
                      <p className="text-sm text-slate-500">
                        {(course.deliveryMethod || 'ONLINE_SELF_PACED').replace(/_/g, ' ')}
                        {course.durationDays ? ` · ${course.durationDays} days` : ''}
                        {course.cpdPoints ? ` · ${course.cpdPoints} CPD` : ''}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-brand-line space-y-3">
                      {price.ready ? (
                        <div>
                          <p className="text-lg font-semibold text-brand-gold">
                            ZAR {price.zar.toLocaleString()}
                          </p>
                          {price.usd > 0 && (
                            <p className="text-sm text-slate-500">USD {price.usd.toLocaleString()}</p>
                          )}
                        </div>
                      ) : null}

                      <div className="flex flex-col gap-2">
                        {price.ready ? (
                          <FeaturedCourseBuy course={{ ...course, title }} />
                        ) : (
                          <Link
                            href={`/course-packs?course=${encodeURIComponent(course.code || course.title)}`}
                            className="btn-primary w-full text-sm !py-2.5"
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
                </article>
              );
            })}
          </div>
        )}

        {courses.length > 0 && (
          <div className="text-center pt-2">
            <Link href="/courses" className="btn-primary inline-flex">
              Browse all courses
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-brand-line bg-white p-8 sm:p-10 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full bg-brand-navy text-white text-xs font-semibold tracking-wide">
                AAPM®
              </span>
              <span className="px-3 py-1 rounded-full bg-brand-sage text-brand-navyDark text-xs font-semibold tracking-wide">
                GAFM®
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-brand-navy tracking-[-0.02em]">
              Professional board certifications
            </h2>
            <p className="text-base text-slate-600 leading-[1.6]">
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

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-base text-slate-600 border-t border-brand-line pt-10">
          <p className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-brand-sageDeep" />
            Verify SADI certificates by QR or reference number
          </p>
          <Link href="/verify" className="font-semibold text-brand-navy hover:underline inline-flex items-center gap-1">
            Open verification
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
