'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Award,
  ArrowRight,
  Search,
  BadgeCheck,
  Loader2,
  CreditCard,
} from 'lucide-react';
import {
  CERTIFICATIONS_CATALOG,
  getCertificationsByBody,
  searchCertifications,
  type CatalogCertification,
  type CertificationBody,
} from '@/lib/certifications-catalog';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';

function CertificationsCatalogue() {
  const searchParams = useSearchParams();
  const initialBody =
    (searchParams.get('body') || 'AAPM').toUpperCase() === 'GAFM' ? 'GAFM' : 'AAPM';

  const [body, setBody] = useState<CertificationBody>(initialBody);
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState<string>('ALL');
  const [checkoutCourse, setCheckoutCourse] = useState<any>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ensuringSlug, setEnsuringSlug] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const b = (searchParams.get('body') || '').toUpperCase();
    if (b === 'AAPM' || b === 'GAFM') setBody(b);
  }, [searchParams]);

  const list = useMemo(() => {
    let items = searchCertifications(query, body);
    if (tier !== 'ALL') items = items.filter((c) => c.tier === tier);
    return items;
  }, [body, query, tier]);

  const counts = {
    aapm: getCertificationsByBody('AAPM').length,
    gafm: getCertificationsByBody('GAFM').length,
    total: CERTIFICATIONS_CATALOG.length,
  };

  const startCheckout = async (cert: CatalogCertification) => {
    setError('');
    setEnsuringSlug(cert.slug);
    try {
      const res = await fetch('/api/certifications/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: cert.slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not prepare certification');
      setCheckoutCourse({
        ...data.course,
        certificationSlug: cert.slug,
      });
      setCheckoutOpen(true);
    } catch (err: any) {
      setError(err.message || 'Checkout preparation failed');
    } finally {
      setEnsuringSlug(null);
    }
  };

  return (
    <div className="pb-20">
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-navy via-brand-navyDark to-[#365E49]">
        <div
          className="absolute inset-0 opacity-40 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 15% 30%, rgba(162,206,183,0.35), transparent 40%), radial-gradient(circle at 85% 20%, rgba(255,255,255,0.1), transparent 35%)',
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-18 sm:pb-20">
          <p className="font-display text-brand-sage text-sm font-semibold tracking-[0.2em] uppercase mb-3">
            Southern Africa Development Institute
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-black text-white tracking-tight max-w-3xl leading-[1.05]">
            AAPM® & GAFM® Certification Catalogue
          </h1>
          <p className="mt-4 text-base text-white/85 max-w-2xl leading-relaxed">
            Browse {counts.total} board designations from SADI’s affiliated certification bodies. Choose a
            pathway, pay securely, then study and sit the assessment online.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-xs text-white/80">
            <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/20">
              {counts.aapm} AAPM programmes
            </span>
            <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/20">
              {counts.gafm} GAFM programmes
            </span>
            <Link
              href="/verify"
              className="px-3 py-1.5 rounded-full bg-brand-sage/20 border border-brand-sage/40 text-brand-sage font-semibold inline-flex items-center gap-1"
            >
              <BadgeCheck className="w-3.5 h-3.5" />
              Verify certificate
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-20 space-y-6">
        <div className="bg-white border border-udemy-grayBorder rounded-2xl shadow-sm p-2 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => setBody('AAPM')}
            className={`flex-1 px-5 py-4 rounded-xl text-left transition-colors ${
              body === 'AAPM' ? 'bg-brand-navy text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">Project & operations</p>
            <p className="text-lg font-black">AAPM® · {counts.aapm} certifications</p>
          </button>
          <button
            type="button"
            onClick={() => setBody('GAFM')}
            className={`flex-1 px-5 py-4 rounded-xl text-left transition-colors ${
              body === 'GAFM' ? 'bg-brand-navy text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">Finance & management</p>
            <p className="text-lg font-black">GAFM® · {counts.gafm} certifications</p>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${body} certifications…`}
              className="w-full pl-10 pr-3 py-3 rounded-xl border border-udemy-grayBorder bg-white text-sm focus:border-udemy-purple focus:outline-none"
            />
          </div>
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="px-4 py-3 rounded-xl border border-udemy-grayBorder bg-white text-sm font-semibold text-slate-700"
          >
            <option value="ALL">All tiers</option>
            <option value="MASTER">Master</option>
            <option value="CHARTERED">Chartered</option>
            <option value="CERTIFIED">Certified</option>
            <option value="ACCREDITED">Accredited</option>
            <option value="REGISTERED">Registered</option>
          </select>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {list.map((cert) => (
            <article
              key={cert.slug}
              className="bg-white border border-udemy-grayBorder rounded-2xl p-5 flex flex-col gap-4 hover:border-brand-sage/60 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-udemy-purple">
                    {cert.body} · {cert.tier}
                  </p>
                  <h2 className="mt-1 text-base font-black text-brand-navy leading-snug">{cert.title}</h2>
                  <p className="mt-1 text-[11px] font-mono text-slate-500">{cert.code}</p>
                </div>
                <Award className="w-5 h-5 text-brand-sage shrink-0" />
              </div>
              <p className="text-xs text-slate-600 leading-relaxed flex-1">{cert.summary}</p>
              <div className="flex items-end justify-between gap-3 pt-2 border-t border-udemy-grayBorder">
                <div>
                  <p className="text-lg font-black text-emerald-700">
                    ZAR {cert.priceZar.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    USD {cert.priceUsd.toLocaleString()} · {cert.cpdPoints} CPD
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Link
                    href={`/certifications/${cert.slug}`}
                    className="text-[11px] font-bold text-udemy-purple hover:underline text-right"
                  >
                    View details
                  </Link>
                  <button
                    type="button"
                    onClick={() => startCheckout(cert)}
                    disabled={ensuringSlug === cert.slug}
                    className="px-3 py-2 rounded-lg bg-brand-navy text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-brand-navyDark disabled:opacity-60"
                  >
                    {ensuringSlug === cert.slug ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="w-3.5 h-3.5" />
                    )}
                    Enrol & pay
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {list.length === 0 && (
          <p className="text-center text-sm text-slate-500 py-12">No certifications match your filters.</p>
        )}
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

export default function CertificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-sm text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading catalogue…
        </div>
      }
    >
      <CertificationsCatalogue />
    </Suspense>
  );
}
