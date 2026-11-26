'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Mail, RefreshCw, Loader2, ArrowLeft, Building2 } from 'lucide-react';

type DelegateRow = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  country: string;
  mobileNumber?: string | null;
  jobTitle?: string | null;
  department?: string | null;
  isActive: boolean;
  createdAt: string;
  organisations: string[];
  enrolments: Array<{ courseCode: string; courseTitle: string; progressPercent: number }>;
};

export default function AdminDelegatesPage() {
  const [delegates, setDelegates] = useState<DelegateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [resendingId, setResendingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/delegates');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setDelegates(data.delegates || []);
    } catch (err: any) {
      setMessage(err.message || 'Failed to load delegates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resendPassword = async (userId: string) => {
    setResendingId(userId);
    setMessage('');
    try {
      const res = await fetch('/api/admin/delegates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setMessage(data.message || 'Password email sent');
    } catch (err: any) {
      setMessage(err.message || 'Could not resend password');
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/dashboard" className="text-xs font-bold text-brand-navy hover:underline inline-flex items-center gap-1 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            Dashboard
          </Link>
          <h1 className="text-2xl font-semibold text-brand-ink flex items-center gap-2">
            <Users className="w-6 h-6 text-brand-navy" />
            Registered Delegates
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            All delegate accounts stored in the SADI database. Passwords are emailed on registration.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-2 rounded-lg border border-brand-line text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {message ? (
        <div className="p-3 rounded-xl border border-brand-line bg-white text-xs font-medium text-slate-700">
          {message}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-brand-line bg-white shadow-sm">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-brand-line">
            <tr>
              <th className="p-3">Delegate</th>
              <th className="p-3">Email / Mobile</th>
              <th className="p-3">Country</th>
              <th className="p-3">Organisation</th>
              <th className="p-3">Enrolments</th>
              <th className="p-3">Registered</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-line">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                  Loading delegates…
                </td>
              </tr>
            ) : delegates.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-500">
                  No delegates registered yet.
                </td>
              </tr>
            ) : (
              delegates.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <p className="font-bold text-brand-ink">
                      {d.firstName} {d.lastName}
                    </p>
                    <p className="text-[10px] text-slate-500">{d.jobTitle || d.department || '—'}</p>
                  </td>
                  <td className="p-3">
                    <p className="font-medium text-brand-navy">{d.email}</p>
                    <p className="text-[10px] text-slate-500">{d.mobileNumber || '—'}</p>
                  </td>
                  <td className="p-3">{d.country}</td>
                  <td className="p-3">
                    {d.organisations.length ? (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        {d.organisations.join(', ')}
                      </span>
                    ) : (
                      'Self-sponsored'
                    )}
                  </td>
                  <td className="p-3">
                    {d.enrolments.length
                      ? d.enrolments.map((e) => (
                          <div key={e.courseCode} className="text-[10px]">
                            <span className="font-mono font-bold text-brand-navy">{e.courseCode}</span>{' '}
                            · {Math.round(e.progressPercent)}%
                          </div>
                        ))
                      : '—'}
                  </td>
                  <td className="p-3 font-mono text-slate-500">
                    {new Date(d.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => resendPassword(d.id)}
                      disabled={resendingId === d.id}
                      className="px-2.5 py-1.5 rounded bg-brand-navy text-white text-[10px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {resendingId === d.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Mail className="w-3 h-3" />
                      )}
                      Email password
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
