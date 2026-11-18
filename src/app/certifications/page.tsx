'use client';

import React, { useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Award,
  ArrowRight,
  CheckCircle2,
  Shield,
  Globe2,
  Send,
  BookOpen,
  BadgeCheck,
} from 'lucide-react';

const AAPM_CERTS = [
  'Master Project Manager® (MPM)',
  'Certified International Project Manager® (CIPM®)',
  'Chartered Accredited Project Manager® (ChPM)',
  'Certified Project Risk Manager™ (CPRM)',
  'Certified Project Portfolio Manager™ (CPPM)',
  'Certified Planning Engineer™ (CPE)',
  'Certified Supply Chain Management™ (CSCM)',
  'Certified Oil and Gas Project Manager™ (COG-PM)',
];

const GAFM_CERTS = [
  'Chartered Risk Manager Professional™ (ChRMP)',
  'Chartered Financial Director™ (ChFD)',
  'Accredited Financial Analyst® (AFA)',
  'Master Financial Planner® (MFP)',
  'Certified Compliance Professional™ (CCP)',
  'Certified Operational Risk Manager™ (CORM)',
  'Certified Crypto Wealth Manager™ (CCWM)',
  'Accredited Investment Manager™ (AIM)',
];

function CertificationsContent() {
  const searchParams = useSearchParams();
  const initialBody = (searchParams.get('body') || 'AAPM').toUpperCase() === 'GAFM' ? 'GAFM' : 'AAPM';
  const [body, setBody] = useState<'AAPM' | 'GAFM'>(initialBody);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    organisation: '',
    country: 'South Africa',
    certification: '',
    experience: '',
    comments: '',
  });

  const certOptions = useMemo(() => (body === 'AAPM' ? AAPM_CERTS : GAFM_CERTS), [body]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const preferred =
        form.certification ||
        (body === 'AAPM' ? 'AAPM Certification Programme' : 'GAFM Certification Programme');
      const res = await fetch('/api/corporate/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organisationName: form.organisation || `${form.fullName} (Individual)`,
          contactPerson: form.fullName,
          contactEmail: form.email,
          contactPhone: form.phone,
          country: form.country,
          preferredCourse: `${body}: ${preferred}`,
          participantCount: 1,
          preferredDates: 'Flexible / self-paced',
          deliveryMode: 'CERTIFICATION_PROGRAMME',
          comments: [
            `Certification body: ${body}`,
            form.experience ? `Experience: ${form.experience}` : '',
            form.comments || '',
          ]
            .filter(Boolean)
            .join('\n'),
        }),
      });
      if (!res.ok) throw new Error('Failed to submit');
      setSubmitted(true);
    } catch {
      alert('Could not submit your certification interest. Please email info@saditraining.com.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-20">
      {/* Hero — brand first, one composition */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-navy via-brand-navyDark to-[#365E49]">
        <div
          className="absolute inset-0 opacity-40 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 15% 30%, rgba(162,206,183,0.35), transparent 40%), radial-gradient(circle at 85% 20%, rgba(255,255,255,0.1), transparent 35%)',
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-20 sm:pb-24">
          <p className="font-display text-brand-sage text-sm sm:text-base font-semibold tracking-[0.2em] uppercase mb-4">
            Southern Africa Development Institute
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-black text-white tracking-tight max-w-3xl leading-[1.05]">
            Professional Certifications
          </h1>
          <p className="mt-5 text-base sm:text-lg text-white/85 max-w-2xl leading-relaxed">
            Earn globally recognised credentials through SADI’s affiliation with the American Academy
            of Project Management® (AAPM®) and the Global Academy of Finance & Management® (GAFM®).
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#apply"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-sage text-brand-navyDark font-bold text-sm shadow-sage hover:bg-[#8FC4A8] transition-colors"
            >
              Apply for certification
              <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              href="/verify"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/40 text-white font-semibold text-sm hover:bg-white/10 transition-colors"
            >
              <BadgeCheck className="w-4 h-4 text-brand-sage" />
              Verify a certificate
            </Link>
          </div>
        </div>
      </section>

      {/* Body selector */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-20">
        <div className="bg-white border border-udemy-grayBorder rounded-2xl shadow-sm p-2 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => {
              setBody('AAPM');
              setForm((f) => ({ ...f, certification: '' }));
            }}
            className={`flex-1 px-5 py-4 rounded-xl text-left transition-colors ${
              body === 'AAPM'
                ? 'bg-brand-navy text-white'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">Project & operations</p>
            <p className="text-lg font-black">AAPM®</p>
            <p className={`text-xs mt-1 ${body === 'AAPM' ? 'text-white/75' : 'text-slate-500'}`}>
              American Academy of Project Management
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              setBody('GAFM');
              setForm((f) => ({ ...f, certification: '' }));
            }}
            className={`flex-1 px-5 py-4 rounded-xl text-left transition-colors ${
              body === 'GAFM'
                ? 'bg-brand-navy text-white'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">Finance & management</p>
            <p className="text-lg font-black">GAFM®</p>
            <p className={`text-xs mt-1 ${body === 'GAFM' ? 'text-white/75' : 'text-slate-500'}`}>
              Global Academy of Finance & Management
            </p>
          </button>
        </div>
      </section>

      {/* About selected body */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          <div className="space-y-4">
            <h2 className="font-display text-3xl font-black text-brand-navy tracking-tight">
              {body === 'AAPM' ? 'AAPM® board certifications' : 'GAFM® board certifications'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {body === 'AAPM'
                ? 'AAPM® is a worldwide professional management body issuing exclusive board designations for candidates who meet standards of education, experience, continuing education, and ethics. SADI delivers AAPM pathways through in-house programmes and digital certification services.'
                : 'GAFM® is SADI’s affiliated international board of standards for finance, risk, and management credentials — TUV accredited with ISO 9001 / ISO 29990 quality and training standards. Ideal for executives in banking, treasury, risk, and corporate finance.'}
            </p>
            <ul className="space-y-2 text-sm text-slate-700">
              {[
                'International recognition across 150+ countries',
                'TUV / ISO aligned certification standards',
                'Self-paced study with SADI facilitation support',
                'Verifiable SADI-issued completion pathway + board designation process',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-sage shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-udemy-purple">
              Popular {body} designations
            </h3>
            <ul className="divide-y divide-udemy-grayBorder border border-udemy-grayBorder rounded-2xl overflow-hidden bg-white">
              {certOptions.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, certification: name }));
                      document.getElementById('apply')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="w-full text-left px-5 py-3.5 text-sm font-semibold text-slate-800 hover:bg-brand-sage/15 hover:text-brand-navy flex items-center justify-between gap-3 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-brand-navy shrink-0" />
                      {name}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Pathway steps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <h2 className="font-display text-2xl sm:text-3xl font-black text-brand-navy tracking-tight mb-8">
          How certification works with SADI
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              icon: BookOpen,
              title: '1. Choose your body',
              text: 'Select AAPM® for project & operations pathways, or GAFM® for finance, risk, and management designations.',
            },
            {
              icon: Shield,
              title: '2. Apply & prepare',
              text: 'Submit your details and CV. SADI confirms eligibility, issues an invoice, and provides study guidance.',
            },
            {
              icon: Globe2,
              title: '3. Exam & designation',
              text: 'Sit the board examination when ready. Successful candidates proceed to membership and certificate issuance.',
            },
          ].map((step) => (
            <div key={step.title} className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-brand-navy text-brand-sage flex items-center justify-center">
                <step.icon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-udemy-black">{step.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Apply form */}
      <section id="apply" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="border border-udemy-grayBorder rounded-2xl bg-white p-6 sm:p-8 space-y-6 shadow-sm">
          <div>
            <h2 className="font-display text-2xl font-black text-brand-navy">Request {body} certification</h2>
            <p className="text-sm text-slate-600 mt-1">
              A SADI programme advisor will contact you with eligibility, fees, and next steps.
            </p>
          </div>

          {submitted ? (
            <div className="text-center space-y-3 py-8">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-xl font-bold text-udemy-black">Application interest received</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Thank you. Our certification desk will follow up at your email within one business day.
              </p>
              <Link href="/courses" className="inline-flex text-sm font-bold text-udemy-purple hover:underline">
                Browse related courses
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full name *</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone / WhatsApp *</label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Organisation</label>
                  <input
                    value={form.organisation}
                    onChange={(e) => setForm({ ...form, organisation: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Preferred designation *</label>
                <select
                  required
                  value={form.certification}
                  onChange={(e) => setForm({ ...form, certification: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none bg-white"
                >
                  <option value="">Select a {body} certification</option>
                  {certOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Relevant experience</label>
                <input
                  value={form.experience}
                  onChange={(e) => setForm({ ...form, experience: e.target.value })}
                  placeholder="e.g. 5 years project controls / risk"
                  className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Additional notes</label>
                <textarea
                  rows={3}
                  value={form.comments}
                  onChange={(e) => setForm({ ...form, comments: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-lg border border-udemy-grayBorder focus:border-udemy-purple focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto px-8 py-3 rounded-xl bg-brand-navy text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-brand-navyDark transition-colors"
              >
                <Send className="w-4 h-4" />
                {loading ? 'Submitting…' : `Submit ${body} interest`}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

export default function CertificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-sm text-slate-500">
          Loading certifications…
        </div>
      }
    >
      <CertificationsContent />
    </Suspense>
  );
}
