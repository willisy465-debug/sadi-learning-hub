import { redirect } from 'next/navigation';
import { Shield } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default function VerifyLandingPage({
  searchParams,
}: {
  searchParams: { code?: string | string[] };
}) {
  const code = typeof searchParams.code === 'string' ? searchParams.code.trim().slice(0, 100) : '';
  if (code) {
    redirect(`/verify/${encodeURIComponent(code)}`);
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div className="text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-navy to-brand-navyDark flex items-center justify-center shadow-xl shadow-brand-navy/20 mb-2">
            <Shield className="w-8 h-8 text-white font-bold" />
          </div>
          <h1 className="text-3xl font-semibold text-brand-ink tracking-tight">
            Southern Africa Development Institute
          </h1>
          <p className="text-xs text-brand-navy font-semibold uppercase tracking-widest">
            Official Credential Verification Portal
          </p>
        </div>

        <form action="/verify" method="get" className="max-w-xl mx-auto space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              name="code"
              required
              maxLength={100}
              aria-label="Certificate number or verification code"
              placeholder="Certificate number or verification code"
              className="flex-1 px-4 py-3 rounded-xl border border-brand-line bg-brand-mist text-sm text-brand-ink focus:outline-none focus:border-brand-navy focus:ring-1 focus:ring-brand-navy/20 font-mono"
            />
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navyDark transition-colors"
            >
              Verify
            </button>
          </div>
          <p className="text-center text-xs text-slate-500">
            Scan the QR code on the certificate or enter the printed number here.
          </p>
        </form>
      </div>
    </div>
  );
}
