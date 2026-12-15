import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { certificateLayoutSchema, defaultCertificateLayout } from '@/lib/certificate-layout';
import { prisma } from '@/lib/prisma';
import { hasRole } from '@/lib/rbac';
import { CertificateTemplateEditor } from './CertificateTemplateEditor';

export default async function CertificateTemplatesPage() {
  const user = await getCurrentUser();
  if (!hasRole(user, ['PROGRAMME_DIRECTOR'])) redirect('/admin/dashboard');

  const active = await prisma.certificateTemplate.findFirst({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, name: true, layout: true },
  });
  const layout = certificateLayoutSchema.safeParse(active?.layout);

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-8 space-y-6">
      <Link href="/admin/dashboard" className="text-sm font-semibold text-brand-navy hover:underline">Back to Admin Hub</Link>
      <h1 className="text-3xl font-semibold text-brand-ink">Certificate template</h1>
      <p className="max-w-3xl text-sm text-slate-600">
        Upload your original design as a single-page PDF. Leave the learner name, course title, issue date,
        signatures, QR and certificate number blank. The original artwork stays in the finished PDF.
        Preview position and font choices before activating.
      </p>
      <CertificateTemplateEditor key={active?.id || 'new'} activeId={active?.id || ''}
        name={active?.name || 'SADI Certificate of Achievement'}
        initialLayout={layout.success ? layout.data : defaultCertificateLayout} />
    </main>
  );
}
