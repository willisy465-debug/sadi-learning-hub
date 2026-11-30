'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Receipt, RefreshCw, ShoppingBag } from 'lucide-react';

type EnrolmentRow = {
  id: string;
  enrolledAt: string;
  progressPercent: number;
  isCompleted: boolean;
  delegate: { name: string; email: string; country: string; jobTitle?: string | null };
  course: { code: string; title: string; priceZar: number };
  organisationName: string | null;
  sponsorshipType: 'ORGANISATION' | 'SELF';
  billedToName: string;
  registrationNumber: string | null;
  invoiceNumber: string | null;
  invoiceStatus: string | null;
  receiptNumber: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  paidAmount: number | null;
  currency: string;
};

type PendingOrder = {
  id: string;
  invoiceNumber: string;
  createdAt: string;
  dueDate: string;
  currency: string;
  totalAmount: number;
  billedToName: string;
  delegateName: string;
  delegateEmail: string;
  course: { code: string; title: string };
};

export default function AdminEnrolmentsPage() {
  const [pending, setPending] = useState<PendingOrder[]>([]);
  const [canConfirm, setCanConfirm] = useState(false);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [rows, setRows] = useState<EnrolmentRow[]>([]);
  const [paidZar, setPaidZar] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/enrolments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setRows(data.enrolments || []);
      setPending(data.pending || []);
      setCanConfirm(Boolean(data.canConfirmPayments));
      setPaidZar(Number(data.totals?.paidZar) || 0);
    } catch (err: any) {
      setError(err.message || 'Failed to load enrolments');
    } finally {
      setLoading(false);
    }
  };

  const confirmPayment = async (order: PendingOrder) => {
    const amount = `${order.currency} ${order.totalAmount.toLocaleString('en-US')}`;
    if (!window.confirm(`Confirm that ${amount} was received for ${order.invoiceNumber}? This opens the course for ${order.delegateName}.`)) {
      return;
    }
    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/enrolments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: order.id, reference: refs[order.id] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to confirm payment');
      await load();
      setNotice(
        `Payment confirmed. ${order.delegateName} can now open ${order.course.title}. Receipt ${data.receiptNumber}${data.emailSent ? ' was emailed.' : ' could not be emailed.'}`
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/dashboard"
            className="text-xs font-bold text-brand-navy hover:underline inline-flex items-center gap-1 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Dashboard
          </Link>
          <h1 className="text-2xl font-semibold text-brand-ink flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-brand-navy" />
            Enrolments & Payments
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Confirm payments for new orders, and review every enrolment with its invoice and receipt.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
            <p className="text-[10px] uppercase font-bold text-emerald-700">Recorded payments</p>
            <p className="font-black text-emerald-800 font-mono">ZAR {paidZar.toLocaleString()}</p>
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
      </div>

      {error ? (
        <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700">{error}</div>
      ) : null}

      {notice ? (
        <div role="status" className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      {pending.length > 0 ? (
        <section className="rounded-xl border border-brand-line bg-white">
          <h2 className="px-5 pt-5 text-lg font-semibold text-brand-ink">Awaiting payment ({pending.length})</h2>
          <p className="px-5 pt-1 text-sm text-slate-600">
            Confirm an order only after the money shows in your bank account. Confirming opens the course.
          </p>
          <ul className="mt-3 divide-y divide-brand-line">
            {pending.map((o) => (
              <li key={o.id} className="px-5 py-4 flex flex-wrap items-center gap-4 justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-brand-ink">
                    {o.delegateName} · {o.course.title}
                  </p>
                  <p className="text-sm text-slate-600">
                    {o.delegateEmail} · {o.invoiceNumber} · billed to {o.billedToName}
                  </p>
                  <p className="text-sm text-slate-600">
                    <strong className="text-brand-ink tabular-nums">
                      {o.currency} {o.totalAmount.toLocaleString('en-US')}
                    </strong>{' '}
                    due {new Date(o.dueDate).toLocaleDateString('en-ZA')}
                  </p>
                </div>
                {canConfirm ? (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      confirmPayment(o);
                    }}
                  >
                    <input
                      required
                      minLength={3}
                      value={refs[o.id] || ''}
                      onChange={(e) => setRefs((r) => ({ ...r, [o.id]: e.target.value }))}
                      aria-label={`Payment reference for ${o.invoiceNumber}`}
                      placeholder="Payment reference"
                      className="h-10 w-44 px-3 rounded-[10px] border border-brand-line text-sm"
                    />
                    <button type="submit" disabled={busyId === o.id} className="btn-outline disabled:opacity-50">
                      {busyId === o.id ? 'Confirming…' : 'Confirm payment'}
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-brand-line bg-white shadow-sm">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-brand-line">
            <tr>
              <th className="p-3">When</th>
              <th className="p-3">Delegate</th>
              <th className="p-3">Billed to / Sponsorship</th>
              <th className="p-3">Course</th>
              <th className="p-3">Invoice</th>
              <th className="p-3">Receipt</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Progress</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-line">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                  Loading enrolments…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  No enrolments recorded yet.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(row.enrolledAt).toLocaleString()}
                  </td>
                  <td className="p-3">
                    <p className="font-bold text-brand-ink">{row.delegate.name}</p>
                    <p className="text-[10px] text-brand-navy">{row.delegate.email}</p>
                    <p className="text-[10px] text-slate-500">{row.delegate.country}</p>
                  </td>
                  <td className="p-3">
                    <p className="font-bold text-brand-ink">{row.billedToName}</p>
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      {row.sponsorshipType === 'ORGANISATION'
                        ? `Org · ${row.organisationName}`
                        : 'Self-sponsored'}
                    </p>
                  </td>
                  <td className="p-3">
                    <p className="font-mono font-bold text-brand-navy">{row.course.code}</p>
                    <p className="text-[10px] text-slate-600 max-w-[14rem] truncate">{row.course.title}</p>
                    {row.registrationNumber ? (
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{row.registrationNumber}</p>
                    ) : null}
                  </td>
                  <td className="p-3">
                    {row.invoiceNumber ? (
                      <>
                        <p className="font-mono font-bold">{row.invoiceNumber}</p>
                        <p className="text-[10px] uppercase text-emerald-700 font-bold">{row.invoiceStatus}</p>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="p-3">
                    {row.receiptNumber ? (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700">
                        <Receipt className="w-3.5 h-3.5" />
                        {row.receiptNumber}
                      </span>
                    ) : (
                      '—'
                    )}
                    {row.paymentMethod ? (
                      <p className="text-[10px] text-slate-500 mt-0.5">{row.paymentMethod}</p>
                    ) : null}
                  </td>
                  <td className="p-3 font-mono font-bold text-emerald-700">
                    {row.paidAmount != null
                      ? `${row.currency} ${Number(row.paidAmount).toLocaleString()}`
                      : '—'}
                  </td>
                  <td className="p-3">
                    <span className="font-mono font-bold">{Math.round(row.progressPercent)}%</span>
                    {row.isCompleted ? (
                      <span className="ml-1 text-[10px] text-emerald-700 font-bold">DONE</span>
                    ) : null}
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
