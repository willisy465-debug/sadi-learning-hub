'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  CreditCard,
  Loader2,
  BookOpen,
  BadgeCheck,
} from 'lucide-react';
import { getCertificationBySlug } from '@/lib/certifications-catalog';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';

export default function CertificationDetailPage() {
  const params = useParams();
  const slug = String(params.slug || '');
  const cert = useMemo(() => getCertificationBySlug(slug), [slug]);
  const [checkoutCourse, setCheckoutCourse] = useState<any>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!cert) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-black text-brand-navy">Certification not found</h1>
        <Link href="/certifications" className="text-sm font-bold text-udemy-purple hover:underline">
          Back to catalogue
        </Link>
      </div>
    );
  }

  const startCheckout = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/certifications/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: cert.slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not prepare certification');
      setCheckoutCourse({ ...data.course, certificationSlug: cert.slug });
      setCheckoutOpen(true);
    } catch (err: any) {
      setError(err.message || 'Checkout failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-20">
      <section className="bg-gradient-to-br from-brand-navy via-brand-navyDark to-[#365E49] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14">
          <Link
            href={`/certifications?body=${cert.body}`}
            className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            All {cert.body} certifications
          </Link>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-sage">
            {cert.body} · {cert.tier}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-black tracking-tight max-w-3xl">
            {cert.title}
          </h1>
          <p className="mt-4 text-white/85 max-w-2xl text-sm sm:text-base leading-relaxed">{cert.summary}</p>
          <div className="mt-6 flex flex-wrap items-end gap-6">
            <div>
              <p className="text-3xl font-black text-brand-sage">ZAR {cert.priceZar.toLocaleString()}</p>
              <p className="text-sm text-white/70">USD {cert.priceUsd.toLocaleString()} · {cert.cpdPoints} CPD pts</p>
            </div>
            <button
              type="button"
              onClick={startCheckout}
              disabled={loading}
              className="px-6 py-3 rounded-xl bg-brand-sage text-brand-navyDark font-bold text-sm inline-flex items-center gap-2 hover:bg-[#8FC4A8] disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
              Enrol, pay & start
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-rose-200 font-semibold">{error}</p>}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-8">
          <div>
            <h2 className="text-xl font-black text-brand-navy mb-3">What you get</h2>
            <ul className="space-y-2 text-sm text-slate-700">
              {[
                'Instant enrolment into the online certification classroom after payment',
                'Structured study modules you can read online',
                'Automatic progress tracking as you learn',
                'Certification assessment with 70% pass mark',
                'SADI completion pathway aligned to the board designation process',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-sage shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-black text-brand-navy mb-3">Examination</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{cert.examNote}</p>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="border border-udemy-grayBorder rounded-2xl p-5 bg-white space-y-3">
            <div className="flex items-center gap-2 text-brand-navy font-bold">
              <Award className="w-4 h-4 text-brand-sage" />
              Programme facts
            </div>
            <dl className="text-xs space-y-2 text-slate-600">
              <div className="flex justify-between gap-3">
                <dt>Code</dt>
                <dd className="font-mono font-bold text-slate-800">{cert.code}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Body</dt>
                <dd className="font-bold text-slate-800">{cert.body}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Access window</dt>
                <dd className="font-bold text-slate-800">{cert.durationDays} days</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Delivery</dt>
                <dd className="font-bold text-slate-800">Online self-paced</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={startCheckout}
              disabled={loading}
              className="w-full mt-2 px-4 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Pay & open classroom
            </button>
            <Link
              href="/verify"
              className="w-full px-4 py-2 rounded-xl border border-udemy-grayBorder text-xs font-bold text-slate-700 inline-flex items-center justify-center gap-2 hover:bg-slate-50"
            >
              <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
              Verify certificates
            </Link>
          </div>
        </aside>
      </section>

      {checkoutCourse && (
        <InstantCheckoutModal
          course={checkoutCourse}
          isOpen={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
        />
      )}
    </div>
  );
}
