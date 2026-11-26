'use client';

import React, { useState } from 'react';
import { ShieldCheck, Video, Download, Award, CheckCircle2, Lock, CreditCard, Sparkles, Building, Globe, X } from 'lucide-react';
import { courseHasCpd, courseHasHdStream, getCourseCpdPoints } from '@/lib/course-features';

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

export function InstantCheckoutModal({ course, isOpen, onClose, currentUser }: InstantCheckoutModalProps) {
  const hasHd = courseHasHdStream(course);
  const hasCpd = courseHasCpd(course);
  const cpdPoints = getCourseCpdPoints(course);
  const [email, setEmail] = useState(currentUser?.email || '');
  const [firstName, setFirstName] = useState(currentUser?.firstName || '');
  const [lastName, setLastName] = useState(currentUser?.lastName || '');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('South Africa');
  const [organisationName, setOrganisationName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'EFT' | 'INSTANT_DEMO'>('CARD');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleCheckout = async (e: React.FormEvent) => {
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
          password,
          country,
          organisationName,
          paymentMethod,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete online checkout');
      }

      setSuccessMsg(
        data.receiptNumber
          ? `Paid! Invoice ${data.invoiceNumber} & Receipt ${data.receiptNumber} emailed. Opening classroom…`
          : `Credentials & Paid Invoice ${data.invoiceNumber || ''} generated! Launching Online Classroom...`
      );
      
      setTimeout(() => {
        window.location.href = data.redirectUrl || `/learner/courses/${course.id}/learn`;
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Checkout failed');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white max-w-2xl w-full p-6 sm:p-8 rounded-3xl border border-brand-line shadow-2xl space-y-6 max-h-[95vh] overflow-y-auto relative">
        
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl bg-brand-mist text-slate-500 hover:text-slate-800 border border-brand-line hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-start space-x-4 border-b border-brand-line pb-5">
          <div className="w-12 h-12 rounded-2xl bg-brand-navy/10 border border-brand-navy/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 text-brand-navy" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-bold text-brand-ink">Instant Online Checkout & Registration</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 font-bold text-[10px] uppercase">
                100% Online Access
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Automatic credential generation, paid invoice issue, and immediate redirect to your online classroom.
            </p>
          </div>
        </div>

        {/* Selected Course Summary */}
        <div className="p-4 rounded-2xl bg-brand-mist border border-brand-line space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-brand-navy">{course.code}</span>
            <div className="flex items-center space-x-2 text-[11px]">
              {hasCpd ? (
                <span className="px-2 py-0.5 rounded bg-brand-navy/10 text-brand-navy font-bold flex items-center">
                  <Award className="w-3 h-3 mr-1 text-brand-navy" />
                  {cpdPoints} CPD Points
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-brand-navy/10 text-brand-navy font-bold flex items-center">
                  <Award className="w-3 h-3 mr-1 text-brand-navy" />
                  SADI Certificate
                </span>
              )}
              {hasHd ? (
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-bold flex items-center">
                  <Video className="w-3 h-3 mr-1 text-emerald-600" />
                  HD Video Stream
                </span>
              ) : null}
            </div>
          </div>
          <h3 className="text-base font-black text-brand-ink">{course.title}</h3>
          
          <div className="flex items-center justify-between pt-2 border-t border-brand-line text-xs">
            <span className="text-slate-600">Total Tuition Fee (100% Online Access):</span>
            <div className="text-right">
              <span className="text-lg font-black text-emerald-600 font-mono">
                ZAR {course.priceZar?.toLocaleString()}
              </span>
              <span className="text-slate-500 ml-2 font-mono text-[11px]">
                (/ USD {course.priceUsd})
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Checkout Registration Form */}
        <form onSubmit={handleCheckout} className="space-y-4 text-xs">
          {!currentUser && (
            <div className="space-y-3">
              <p className="text-brand-navy font-bold uppercase text-[10px] tracking-wider">
                1. Delegate Credential Details (Auto-Created Account)
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-mist border border-brand-line text-slate-800 focus:border-brand-navy focus:outline-none"
                    placeholder="Jane"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-mist border border-brand-line text-slate-800 focus:border-brand-navy focus:outline-none"
                    placeholder="Moyo"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Work / Official Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-mist border border-brand-line text-slate-800 focus:border-brand-navy focus:outline-none font-mono"
                    placeholder="delegate@gov.za"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Existing account password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-mist border border-brand-line text-slate-800 focus:border-brand-navy focus:outline-none font-mono"
                    placeholder="Only if you already have an account"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    New delegates get a password emailed automatically — leave blank if registering.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Country</label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-mist border border-brand-line text-slate-800 focus:border-brand-navy focus:outline-none"
                    placeholder="South Africa / Namibia / Kenya"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    Organisation / Ministry (if sponsored)
                  </label>
                  <input
                    type="text"
                    value={organisationName}
                    onChange={(e) => setOrganisationName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-mist border border-brand-line text-slate-800 focus:border-brand-navy focus:outline-none"
                    placeholder="Leave blank if self-sponsored"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    If filled, the invoice is billed to the organisation. If blank, it is billed to the delegate&apos;s name.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Payment Method Selector */}
          <div className="space-y-3 pt-2">
            <p className="text-brand-navy font-bold uppercase text-[10px] tracking-wider">
              2. Select Online Payment Gateway
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label
                onClick={() => setPaymentMethod('CARD')}
                className={`p-3 rounded-2xl border cursor-pointer flex flex-col justify-between transition-all ${
                  paymentMethod === 'CARD'
                    ? 'bg-brand-navy/10 border-brand-navy text-brand-ink'
                    : 'bg-brand-mist border-brand-line text-slate-500 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <CreditCard className="w-4 h-4 text-brand-navy" />
                  <input type="radio" name="pay" checked={paymentMethod === 'CARD'} readOnly />
                </div>
                <span className="font-bold text-[11px] mt-2">Credit / Debit Card</span>
                <span className="text-[9px] text-slate-500">PayFast / Visa / Mastercard</span>
              </label>

              <label
                onClick={() => setPaymentMethod('EFT')}
                className={`p-3 rounded-2xl border cursor-pointer flex flex-col justify-between transition-all ${
                  paymentMethod === 'EFT'
                    ? 'bg-brand-navy/10 border-brand-navy text-brand-ink'
                    : 'bg-brand-mist border-brand-line text-slate-500 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Building className="w-4 h-4 text-emerald-600" />
                  <input type="radio" name="pay" checked={paymentMethod === 'EFT'} readOnly />
                </div>
                <span className="font-bold text-[11px] mt-2">Instant EFT / Bank Wire</span>
                <span className="text-[9px] text-slate-500">Direct Bank Transfer</span>
              </label>

              <label
                onClick={() => setPaymentMethod('INSTANT_DEMO')}
                className={`p-3 rounded-2xl border cursor-pointer flex flex-col justify-between transition-all ${
                  paymentMethod === 'INSTANT_DEMO'
                    ? 'bg-brand-navy/10 border-brand-navy text-brand-ink'
                    : 'bg-brand-mist border-brand-line text-slate-500 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <ShieldCheck className="w-4 h-4 text-brand-navy" />
                  <input type="radio" name="pay" checked={paymentMethod === 'INSTANT_DEMO'} readOnly />
                </div>
                <span className="font-bold text-[11px] mt-2">Instant Activation</span>
                <span className="text-[9px] text-slate-500">Immediate Access</span>
              </label>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-brand-mist border border-brand-line flex items-center space-x-2 text-slate-500 text-[11px]">
            <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>256-Bit SSL Encrypted Instant Credential & Invoice Provisioning</span>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-brand-navy/20"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {loading
                  ? 'Provisioning Online Credentials & Enrolling...'
                  : `Pay ZAR ${course.priceZar?.toLocaleString()} & Start Learning Online Immediately`}
              </span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
