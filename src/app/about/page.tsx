import React from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, GraduationCap, MonitorPlay, Users, Video } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About SADI Online | Southern Africa Development Institute',
  description:
    'SADI Online is the eLearning Hub of the Southern Africa Development Institute — practical, affordable online training for individuals and teams across Africa.',
};

export default function AboutPage() {
  return (
    <div className="pb-20">
      <section className="relative px-4 sm:px-6 lg:px-8 pt-12 pb-12 overflow-hidden bg-gradient-to-br from-brand-navy via-brand-navyDark to-[#365E49]">
        <div
          className="absolute inset-0 opacity-50 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 25% 30%, rgba(162,206,183,0.45), transparent 45%)',
          }}
        />
        <div className="max-w-7xl mx-auto relative z-10 space-y-3">
          <p className="font-display text-brand-sage text-sm font-bold tracking-[0.14em] uppercase">
            SADI Online
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-white tracking-[-0.02em] max-w-3xl">
            About SADI Online
          </h1>
          <p className="text-sm sm:text-base text-white/85 max-w-2xl leading-relaxed">
            Build your skills. Equip your team. The eLearning Hub of the Southern Africa Development Institute.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 pt-12">
        <section className="max-w-3xl space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed">
          <p>
            SADI Online is the fully integrated online learning platform of the Southern Africa Development
            Institute (SADI Training), headquartered in Pretoria, South Africa, with a regional office in
            Nairobi, Kenya. It extends our face-to-face training to a wider community, making practical,
            affordable professional development more accessible to individuals and organisations across Africa
            and beyond.
          </p>
          <p>
            If you&apos;re looking to build a skill, grow in your current role or prepare for your next one,
            you can choose courses that fit your goals and schedule. If you&apos;re developing a team, your
            organisation can purchase training for staff and give colleagues across locations access to the
            same learning opportunities.
          </p>
          <p>
            Our courses draw on SADI Training&apos;s experience working with professionals and organisations
            across Africa. We use relevant examples and practical exercises so you can apply what you learn in
            your day-to-day work.
          </p>
        </section>

        <section className="space-y-6">
          <h2 className="font-display text-2xl sm:text-4xl font-semibold text-brand-navy tracking-[-0.02em]">
            Three ways to learn with SADI Online
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="space-y-3 border-t-2 border-brand-sage pt-5">
              <div className="w-10 h-10 rounded-lg bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                <Video className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-brand-navy">Instructor-Led Live Sessions</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Join a scheduled online class led by a facilitator on Microsoft Teams or Zoom. Learn alongside
                other professionals, ask questions in real time and work through practical case studies
                together.
              </p>
            </article>
            <article className="space-y-3 border-t-2 border-brand-sage pt-5">
              <div className="w-10 h-10 rounded-lg bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                <MonitorPlay className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-brand-navy">Self-Paced E-Learning</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Enrol at any time in technical and executive courses and learn on your own schedule. Access
                video lessons, download transcripts for reference and complete online assessments as part of
                your course.
              </p>
            </article>
            <article className="space-y-3 border-t-2 border-brand-sage pt-5">
              <div className="w-10 h-10 rounded-lg bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-brand-navy">Virtual In-House Training</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Commission a private online programme tailored to your organisation&apos;s priorities and the
                work your people do. Designed for companies, government ministries and other institutions,
                these programmes can be delivered on your preferred meeting platform.
              </p>
            </article>
          </div>
        </section>

        <section className="space-y-6">
          <h2 className="font-display text-2xl sm:text-4xl font-semibold text-brand-navy tracking-[-0.02em]">
            Who we serve
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <li className="flex gap-3 text-sm text-slate-600 leading-relaxed">
              <GraduationCap className="w-5 h-5 text-brand-sageDeep shrink-0 mt-0.5" />
              <span>
                Individuals and working professionals who want to build practical skills, grow in their current
                role or prepare for their next opportunity.
              </span>
            </li>
            <li className="flex gap-3 text-sm text-slate-600 leading-relaxed">
              <Users className="w-5 h-5 text-brand-sageDeep shrink-0 mt-0.5" />
              <span>
                Employers and HR teams looking for affordable staff development. Purchase course packs for your
                staff and give colleagues across departments or locations access to the same training.
              </span>
            </li>
            <li className="flex gap-3 text-sm text-slate-600 leading-relaxed">
              <Building2 className="w-5 h-5 text-brand-sageDeep shrink-0 mt-0.5" />
              <span>
                Government ministries, public agencies and other institutions seeking tailored training for a
                department, a project team or staff across multiple offices.
              </span>
            </li>
          </ul>
        </section>

        <section className="flex flex-wrap gap-3 border-t border-brand-line pt-8">
          <Link href="/courses" className="btn-primary">
            Explore Courses
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/course-packs" className="btn-secondary-light">
            Buy Course Packs for Staff
          </Link>
          <Link href="/request-custom" className="btn-secondary-light">
            Enquire About In-House Training
          </Link>
        </section>
      </div>
    </div>
  );
}
