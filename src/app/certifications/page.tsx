'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Award,
  Search,
  BadgeCheck,
  Loader2,
  CreditCard,
} from 'lucide-react';
import {
  CERTIFICATIONS_CATALOG,
  getCertificationsByBody,
  type CatalogCertification,
  type CertificationBody,
} from '@/lib/certifications-catalog';
import { InstantCheckoutModal } from '@/components/checkout/InstantCheckoutModal';

type PricedCert = CatalogCertification & {
  courseId?: string | null;
  priceManaged?: boolean;
};

function formatFee(zar?: number, usd?: number) {
  const z = Number(zar) || 0;
  const u = Number(usd) || 0;
  if (z <= 0 && u <= 0) return { label: 'Price set by SADI admin', ready: false };
  return {
    label: `ZAR ${z.toLocaleString()}`,
    sub: u > 0 ? `USD ${u.toLocaleString()}` : undefined,
    ready: z > 0 || u > 0,
  };
}

function CertificationsCatalogue() {
  const searchParams = useSearchParams();
  const initialBody =
    (searchParams.get('body') || 'AAPM').toUpperCase() === 'GAFM' ? 'GAFM' : 'AAPM';

  const [body, setBody] = useState<CertificationBody>(initialBody);
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState<string>('ALL');
  const [certs, setCerts] = useState<PricedCert[]>(CERTIFICATIONS_CATALOG);
  const [loadingList, setLoadingList] = useState(true);
  const [checkoutCourse, setCheckoutCourse] = useState<any>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ensuringSlug, setEnsuringSlug] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const b = (searchParams.get('body') || '').toUpperCase();
    if (b === 'AAPM' || b === 'GAFM') setBody(b);
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingList(true);
      try {
        const res = await fetch(`/api/certifications?body=${body}`);
        const data = await res.json();
        if (!cancelled && res.ok) setCerts(data.certifications || []);
      } catch {
        if (!cancelled) setCerts(getCertificationsByBody(body));
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [body]);

  const list = useMemo(() => {
    let items = certs;
    const q = query.trim().toLowerCase();
    if (q) {
      items = items.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.tier.toLowerCase().includes(q)
      );
    }
    if (tier !== 'ALL') items = items.filter((c) => c.tier === tier);
    return items;
  }, [certs, query, tier]);

  const counts = {
    aapm: getCertificationsByBody('AAPM').length,
    gafm: getCertificationsByBody('GAFM').length,
    total: CERTIFICATIONS_CATALOG.length,
  };

  const startCheckout = async (cert: PricedCert) => {
    const fee = formatFee(cert.priceZar, cert.priceUsd);
    if (!fee.ready) {
      setError('This certification fee has not been set yet. Please contact SADI or check back after pricing is published.');
      return;
    }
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
          className="absolute inset-0 opacity-55 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 15% 30%, rgba(162,206,183,0.35), transparent 40%), radial-gradient(circle at 85% 20%, rgba(255,255,255,0.1), transparent 35%)',
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16">
          <p className="font-display text-brand-sage text-sm font-semibold tracking-[0.2em] uppercase mb-3">
            Southern Africa Development Institute
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white tracking-tight max-w-3xl leading-[1.05]">
            AAPM® & GAFM® Certification Catalogue
          </h1>
          <p className="mt-4 text-base text-white/85 max-w-2xl leading-relaxed">
            Browse {counts.total} board designations. Tuition is set by SADI — choose a pathway, pay the published fee, then study and sit the assessment online.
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
        <div className="bg-white border border-brand-line rounded-2xl shadow-sm p-2 flex flex-col sm:flex-row gap-2">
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
              className="w-full pl-10 pr-3 py-3 rounded-xl border border-brand-line bg-white text-sm focus:border-brand-navy focus:outline-none"
            />
          </div>
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="px-4 py-3 rounded-xl border border-brand-line bg-white text-sm font-semibold text-slate-700"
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

        {loadingList ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading catalogue…
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((cert) => {
              const fee = formatFee(cert.priceZar, cert.priceUsd);
              return (
                <article
                  key={cert.slug}
                  className="bg-white border border-brand-line rounded-2xl p-5 flex flex-col gap-4 hover:border-brand-sage/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-brand-navy">
                        {cert.body} · {cert.tier}
                      </p>
                      <h2 className="mt-1 text-base font-black text-brand-navy leading-snug">{cert.title}</h2>
                      <p className="mt-1 text-[11px] font-mono text-slate-500">{cert.code}</p>
                    </div>
                    <Award className="w-5 h-5 text-brand-sage shrink-0" />
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed flex-1">{cert.summary}</p>
                  <div className="flex items-end justify-between gap-3 pt-2 border-t border-brand-line">
                    <div>
                      <p className={`text-lg font-black ${fee.ready ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {fee.label}
                      </p>
                      {fee.sub && <p className="text-[11px] text-slate-500">{fee.sub} · {cert.cpdPoints} CPD</p>}
                      {!fee.ready && (
                        <p className="text-[11px] text-slate-500">{cert.cpdPoints} CPD · fee pending</p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <Link
                        href={`/certifications/${cert.slug}`}
                        className="text-[11px] font-bold text-brand-navy hover:underline text-right"
                      >
                        View details
                      </Link>
                      <button
                        type="button"
                        onClick={() => startCheckout(cert)}
                        disabled={ensuringSlug === cert.slug || !fee.ready}
                        className="px-3 py-2 rounded-lg bg-brand-navy text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-brand-navyDark disabled:opacity-50"
                      >
                        {ensuringSlug === cert.slug ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5" />
                        )}
                        {fee.ready ? 'Enrol & pay' : 'Fee not set'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loadingList && list.length === 0 && (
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
