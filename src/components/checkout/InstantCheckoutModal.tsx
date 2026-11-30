'use client';

import React, { useEffect, useId, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { displayTitle, getPrice } from '@/lib/course-display';

interface InstantCheckoutModalProps {
  course: {
    id: string;
    code: string;
    title: string;
    priceZar: number;
    priceUsd: number;
    durationDays?: number;
    cpdPoints?: number;
    hasHdStream?: boolean;
    promotionalVideoUrl?: string | null;
    modules?: any[];
    certificationSlug?: string;
  };
  isOpen: boolean;
  onClose: () => void;
  currentUser?: any;
}

type Order = {
  invoiceNumber: string;
  currency: string;
  totalAmount: number;
  email: string;
  emailSent: boolean;
  alreadyOpen: boolean;
};

// Matches VAT_RATE in lib/billing.ts, which sets the invoiced amount.
const VAT_RATE = 0.15;

const amount = (currency: string, value: number) =>
  `${currency} ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const INPUT =
  'w-full h-11 px-3.5 rounded-[10px] bg-white border border-brand-line text-sm text-brand-ink focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/30';

export function InstantCheckoutModal({ course, isOpen, onClose, currentUser }: InstantCheckoutModalProps) {
  const fieldId = useId();
  const [email, setEmail] = useState(currentUser?.email || '');
  const [firstName, setFirstName] = useState(currentUser?.firstName || '');
  const [lastName, setLastName] = useState(currentUser?.lastName || '');
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [country, setCountry] = useState('South Africa');
  const [organisationName, setOrganisationName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const price = getPrice(course);
  const currency = price.zar > 0 ? 'ZAR' : 'USD';
  const subtotal = price.zar > 0 ? price.zar : price.usd;
  const vat = Math.round(subtotal * VAT_RATE * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: course.id,
          certificationSlug: course.certificationSlug,
          email,
          firstName,
          lastName,
          password: needsPassword ? password : undefined,
          country,
          organisationName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 && !currentUser) setNeedsPassword(true);
        throw new Error(data.error || 'Your order could not be placed.');
      }
      if (data.status === 'ENROLLED') {
        window.location.href = data.redirectUrl;
        return;
      }
      setOrder(data);
    } catch (err: any) {
      setError(err.message || 'Your order could not be placed.');
    } finally {
      setLoading(false);
    }
  };

  const field = (
    name: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    props: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (
    <div>
      <label htmlFor={`${fieldId}-${name}`} className="block mb-1.5 text-sm font-semibold text-brand-ink">
        {label}
      </label>
      <input
        id={`${fieldId}-${name}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
        {...props}
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-brand-ink/70">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${fieldId}-title`}
        className="relative bg-white w-full max-w-xl max-h-[95vh] overflow-y-auto rounded-2xl shadow-2xl p-6 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-10 h-10 inline-flex items-center justify-center rounded-full text-slate-600 hover:bg-brand-mist"
        >
          <X className="w-5 h-5" />
        </button>

        {order ? (
          <div>
            <CheckCircle2 className="w-10 h-10 text-brand-sageDeep" />
            <h2 id={`${fieldId}-title`} className="mt-4 text-2xl font-semibold text-brand-ink pr-10">
              {order.alreadyOpen ? 'You already have an order for this course' : 'Order received'}
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Your course opens once SADI confirms your payment.
            </p>
            <dl className="mt-5 rounded-xl bg-brand-mist p-5 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Invoice</dt>
                <dd className="font-bold text-brand-ink">{order.invoiceNumber}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Total due</dt>
                <dd className="font-bold text-brand-ink tabular-nums">{amount(order.currency, order.totalAmount)}</dd>
              </div>
            </dl>
            <p className="mt-5 text-sm text-slate-600">
              {order.emailSent
                ? `We emailed the invoice and payment details to ${order.email}. `
                : 'For payment details, contact info@saditraining.com and quote the invoice number. '}
              We will email your receipt when payment is confirmed.
            </p>
            <button type="button" onClick={onClose} className="btn-primary w-full mt-6">
              Done
            </button>
          </div>
        ) : (
          <>
            <h2 id={`${fieldId}-title`} className="text-2xl font-semibold text-brand-ink pr-10">
              Enrol in this course
            </h2>
            <p className="mt-1 text-base text-slate-600">{displayTitle(course.title)}</p>

            <dl className="mt-5 rounded-xl bg-brand-mist p-5 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Course fee</dt>
                <dd className="text-brand-ink tabular-nums">{amount(currency, subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">VAT (15%)</dt>
                <dd className="text-brand-ink tabular-nums">{amount(currency, vat)}</dd>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-brand-line text-base font-bold text-brand-ink">
                <dt>Total</dt>
                <dd className="tabular-nums">{amount(currency, subtotal + vat)}</dd>
              </div>
            </dl>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {currentUser ? (
                <p className="text-sm text-slate-600">
                  Ordering as <strong className="text-brand-ink">{currentUser.email}</strong>
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {field('first', 'First name', firstName, setFirstName, { required: true, autoComplete: 'given-name' })}
                    {field('last', 'Last name', lastName, setLastName, { required: true, autoComplete: 'family-name' })}
                  </div>
                  {field('email', 'Email', email, (v) => { setEmail(v); setNeedsPassword(false); setPassword(''); setError(''); }, { type: 'email', required: true, autoComplete: 'email' })}
                  {needsPassword
                    ? field('password', 'Password for your SADI account', password, setPassword, {
                        type: 'password',
                        required: true,
                        autoComplete: 'current-password',
                      })
                    : null}
                  {field('country', 'Country', country, setCountry, { autoComplete: 'country-name' })}
                </>
              )}
              <div>
                {field('org', 'Organisation to bill (optional)', organisationName, setOrganisationName, {
                  autoComplete: 'organization',
                })}
                <p className="mt-1.5 text-sm text-slate-500">Leave blank to have the invoice in your own name.</p>
              </div>

              {error ? (
                <p role="alert" className="rounded-[10px] bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
                  {error}
                </p>
              ) : null}

              <button type="submit" disabled={loading} className="btn-primary w-full !py-3.5 !text-base disabled:opacity-60">
                {loading ? 'Placing your order…' : 'Place order'}
              </button>
              <p className="text-sm text-center text-slate-500">
                You will get an invoice. Your course opens once payment is confirmed.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
