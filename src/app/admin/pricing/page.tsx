'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Save, Award, BookOpen } from 'lucide-react';
import {
  CERTIFICATIONS_CATALOG,
  type CatalogCertification,
  type CertificationBody,
} from '@/lib/certifications-catalog';

type PricedCert = CatalogCertification & {
  courseId?: string | null;
  priceManaged?: boolean;
};

export default function AdminPricingPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [certs, setCerts] = useState<PricedCert[]>([]);
  const [body, setBody] = useState<CertificationBody | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { zar: string; usd: string }>>({});

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, certRes] = await Promise.all([
        fetch('/api/admin/courses'),
        fetch('/api/certifications'),
      ]);
      const cData = await cRes.json();
      const certData = await certRes.json();
      if (cRes.ok) setCourses(cData.courses || []);
      const list: PricedCert[] = certData.certifications || CERTIFICATIONS_CATALOG;
      setCerts(list);
      const nextDrafts: Record<string, { zar: string; usd: string }> = {};
      (cData.courses || []).forEach((c: any) => {
        nextDrafts[`course:${c.id}`] = {
          zar: String(c.priceZar ?? 0),
          usd: String(c.priceUsd ?? 0),
        };
      });
      list.forEach((cert) => {
        nextDrafts[`cert:${cert.slug}`] = {
          zar: String(cert.priceZar ?? 0),
          usd: String(cert.priceUsd ?? 0),
        };
      });
      setDrafts(nextDrafts);
    } catch (e) {
      setMessage('Failed to load pricing data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredCerts = useMemo(
    () => (body === 'ALL' ? certs : certs.filter((c) => c.body === body)),
    [certs, body]
  );

  const saveCoursePrice = async (courseId: string) => {
    const draft = drafts[`course:${courseId}`];
    if (!draft) return;
    setSavingId(`course:${courseId}`);
    setMessage('');
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: courseId,
          priceZar: Number(draft.zar) || 0,
          priceUsd: Number(draft.usd) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setMessage(`Saved ${data.course.code}: ZAR ${data.course.priceZar} / USD ${data.course.priceUsd}`);
      await load();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSavingId(null);
    }
  };

  const saveCertPrice = async (cert: PricedCert) => {
    const draft = drafts[`cert:${cert.slug}`];
    if (!draft) return;
    setSavingId(`cert:${cert.slug}`);
    setMessage('');
    try {
      // Ensure DB programme exists, then patch price
      const ensureRes = await fetch('/api/certifications/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: cert.slug }),
      });
      const ensureData = await ensureRes.json();
      if (!ensureRes.ok) throw new Error(ensureData.error || 'Could not prepare certification');

      const res = await fetch('/api/admin/courses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: ensureData.course.id,
          priceZar: Number(draft.zar) || 0,
          priceUsd: Number(draft.usd) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setMessage(`Saved ${cert.code}: ZAR ${data.course.priceZar} / USD ${data.course.priceUsd}`);
      await load();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/courses"
          className="p-2.5 rounded border border-brand-line bg-white text-slate-500 hover:text-brand-ink"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-brand-ink">Price management</h1>
          <p className="text-xs text-slate-500 font-medium">
            You control all course and certification tuition (ZAR & USD). Learners see the prices you save.
          </p>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl border border-brand-line bg-white text-xs font-semibold text-slate-700">
          {message}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-16 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading prices…
        </div>
      ) : (
        <>
          <section className="p-6 rounded-xl border border-brand-line bg-white space-y-4 shadow-sm">
            <h2 className="text-lg font-bold text-brand-ink flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-brand-navy" />
              Courses ({courses.length})
            </h2>
            <div className="overflow-x-auto rounded-lg border border-brand-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-600">
                  <tr>
                    <th className="p-3">Code</th>
                    <th className="p-3">Title</th>
                    <th className="p-3">ZAR</th>
                    <th className="p-3">USD</th>
                    <th className="p-3">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-line">
                  {courses.map((course) => {
                    const key = `course:${course.id}`;
                    const draft = drafts[key] || { zar: '0', usd: '0' };
                    return (
                      <tr key={course.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-brand-navy">{course.code}</td>
                        <td className="p-3 font-semibold text-slate-800 max-w-sm truncate">{course.title}</td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            value={draft.zar}
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [key]: { ...draft, zar: e.target.value } }))
                            }
                            className="w-28 px-2 py-1.5 rounded border border-brand-line font-mono font-bold text-emerald-700"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            value={draft.usd}
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [key]: { ...draft, usd: e.target.value } }))
                            }
                            className="w-24 px-2 py-1.5 rounded border border-brand-line font-mono font-bold text-emerald-700"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            disabled={savingId === key}
                            onClick={() => saveCoursePrice(course.id)}
                            className="px-3 py-1.5 rounded bg-brand-navy text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            {savingId === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            Save
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="p-6 rounded-xl border border-brand-line bg-white space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-brand-ink flex items-center gap-2">
                <Award className="w-5 h-5 text-brand-sage" />
                Certifications ({filteredCerts.length})
              </h2>
              <div className="flex gap-2">
                {(['ALL', 'AAPM', 'GAFM'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBody(b)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      body === b
                        ? 'bg-brand-navy text-white border-brand-navy'
                        : 'bg-white text-slate-600 border-brand-line'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Set each designation’s fee. Saving creates/updates the certification programme with your price.
            </p>
            <div className="overflow-x-auto rounded-lg border border-brand-line max-h-[28rem]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-3">Body</th>
                    <th className="p-3">Code</th>
                    <th className="p-3">Designation</th>
                    <th className="p-3">ZAR</th>
                    <th className="p-3">USD</th>
                    <th className="p-3">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-line">
                  {filteredCerts.map((cert) => {
                    const key = `cert:${cert.slug}`;
                    const draft = drafts[key] || { zar: '0', usd: '0' };
                    return (
                      <tr key={cert.slug} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-600">{cert.body}</td>
                        <td className="p-3 font-mono text-brand-navy font-bold">{cert.code}</td>
                        <td className="p-3 font-semibold text-slate-800 max-w-sm truncate">{cert.title}</td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            value={draft.zar}
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [key]: { ...draft, zar: e.target.value } }))
                            }
                            className="w-28 px-2 py-1.5 rounded border border-brand-line font-mono font-bold text-emerald-700"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            value={draft.usd}
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [key]: { ...draft, usd: e.target.value } }))
                            }
                            className="w-24 px-2 py-1.5 rounded border border-brand-line font-mono font-bold text-emerald-700"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            disabled={savingId === key}
                            onClick={() => saveCertPrice(cert)}
                            className="px-3 py-1.5 rounded bg-brand-navy text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            {savingId === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            Save
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
