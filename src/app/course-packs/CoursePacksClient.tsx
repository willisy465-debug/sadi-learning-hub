'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Users, Building2, CheckCircle, Send, BookOpen, ArrowRight } from 'lucide-react';

export type CoursePackOption = {
  id: string;
  code: string;
  title: string;
  priceZar: number;
  priceUsd: number;
  categoryName?: string | null;
};

export function CoursePacksClient({
  courses,
  initialCourse = '',
}: {
  courses: CoursePackOption[];
  initialCourse?: string;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    organisationName: '',
    contactPerson: '',
    contactEmail: '',
    contactPhone: '',
    country: 'South Africa',
    preferredCourse: initialCourse,
    participantCount: 25,
    preferredDates: '',
    comments: '',
  });

  const selected = courses.find(
    (c) => c.code === formData.preferredCourse || c.title === formData.preferredCourse
  );
  const seats = Math.max(1, Number(formData.participantCount) || 1);
  const unitZar = selected?.priceZar || 0;
  const estimateZar = unitZar > 0 ? unitZar * seats : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/corporate/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          deliveryMode: 'COURSE_PACKS',
          comments: [
            formData.comments,
            estimateZar
              ? `Estimated pack value: ZAR ${estimateZar.toLocaleString()} (${seats} seats × ZAR ${unitZar.toLocaleString()})`
              : null,
          ]
            .filter(Boolean)
            .join('\n'),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to submit course pack request');
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Failed to submit request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-3">
        <p className="font-display text-brand-sageDeep text-xs font-bold tracking-[0.14em] uppercase inline-flex items-center gap-2">
          <Users className="w-3.5 h-3.5" />
          SADI Online · Organisations
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-brand-navy tracking-tight">
          Buy Course Packs for Staff
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
          Purchase training in bulk for your team. Give colleagues across departments or locations access to
          the same SADI Online courses — affordable staff development for employers and HR teams.
        </p>
      </div>

      {submitted ? (
        <div className="border border-emerald-200 bg-emerald-50/60 rounded-2xl p-8 space-y-4 text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-brand-navy">Course pack request received</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            A SADI Online advisor will confirm seats, pricing, and access for your staff — usually within one
            business day.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/courses"
              className="px-5 py-2.5 rounded-xl bg-brand-navy text-white text-sm font-bold inline-flex items-center gap-2"
            >
              Explore Courses
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/request-custom"
              className="px-5 py-2.5 rounded-xl border border-brand-line text-sm font-bold text-brand-navy"
            >
              Enquire About In-House Training
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-brand-line rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Organisation name</label>
              <input
                required
                value={formData.organisationName}
                onChange={(e) => setFormData({ ...formData, organisationName: e.target.value })}
                placeholder="e.g. Ministry of Finance / Acme Holdings"
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Contact person</label>
              <input
                required
                value={formData.contactPerson}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Work email</label>
              <input
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Phone</label>
              <input
                required
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Country</label>
              <input
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Course for the pack</label>
              {courses.length > 0 ? (
                <select
                  required
                  value={formData.preferredCourse}
                  onChange={(e) => setFormData({ ...formData, preferredCourse: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
                >
                  <option value="">Select a published course…</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code} — {c.title}
                      {c.priceZar > 0 ? ` (ZAR ${c.priceZar.toLocaleString()}/seat)` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={formData.preferredCourse}
                  onChange={(e) => setFormData({ ...formData, preferredCourse: e.target.value })}
                  placeholder="Course title or code"
                  className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
                />
              )}
              <p className="text-[11px] text-slate-500 mt-1.5 inline-flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                Or{' '}
                <Link href="/courses" className="text-brand-navy font-semibold hover:underline">
                  browse the catalogue
                </Link>{' '}
                first, then return here.
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Number of staff seats</label>
              <input
                type="number"
                min={2}
                required
                value={formData.participantCount}
                onChange={(e) =>
                  setFormData({ ...formData, participantCount: parseInt(e.target.value, 10) || 2 })
                }
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Preferred start (optional)</label>
              <input
                value={formData.preferredDates}
                onChange={(e) => setFormData({ ...formData, preferredDates: e.target.value })}
                placeholder="e.g. April 2026 / ASAP"
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-brand-navy mb-1.5">Notes for SADI Online</label>
              <textarea
                rows={3}
                value={formData.comments}
                onChange={(e) => setFormData({ ...formData, comments: e.target.value })}
                placeholder="Departments to cover, multiple courses needed, invoice requirements…"
                className="w-full px-4 py-2.5 rounded-xl bg-brand-mist border border-brand-line text-sm focus:border-brand-navy focus:outline-none"
              />
            </div>
          </div>

          {estimateZar !== null && (
            <div className="rounded-xl bg-brand-navy/5 border border-brand-sage/40 px-4 py-3 text-sm">
              <p className="font-bold text-brand-navy">
                Indicative pack total: ZAR {estimateZar.toLocaleString()}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {seats} seats × ZAR {unitZar.toLocaleString()} published seat price. Final quote confirmed by
                SADI Online.
              </p>
            </div>
          )}

          {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 rounded-xl bg-brand-navy text-white text-sm font-bold inline-flex items-center gap-2 hover:bg-brand-navyDark disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Submitting…' : 'Request course pack quote'}
            </button>
            <Link
              href="/request-custom"
              className="text-sm font-semibold text-slate-600 hover:text-brand-navy inline-flex items-center gap-1.5"
            >
              <Building2 className="w-4 h-4" />
              Need tailored in-house training instead?
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
