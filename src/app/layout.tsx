import './globals.css';
import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Fraunces } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { getCurrentUser } from '@/lib/auth';
import { getNavTopics } from '@/lib/nav-topics';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  weight: ['500', '600', '700'],
});

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'SADI Online | Southern Africa Development Institute',
  description:
    'Build your skills. Equip your team. Affordable, practical online training from SADI Online — the eLearning Hub of the Southern Africa Development Institute.',
  keywords: [
    'SADI Online',
    'SADIONLINE',
    'SADI',
    'eLearning',
    'Southern Africa Development Institute',
    'online training',
    'course packs',
    'in-house training',
  ],
  authors: [{ name: 'Southern Africa Development Institute' }],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch (err) {
    console.error('RootLayout getCurrentUser error:', err);
  }

  const topics = await getNavTopics();

  return (
    <html lang="en" className={`${plusJakarta.variable} ${fraunces.variable}`}>
      <body
        className={`${plusJakarta.className} flex flex-col min-h-screen text-slate-700 antialiased font-sans`}
      >
        <Navbar currentUser={user} topics={topics} />
        <main className="flex-grow">{children}</main>
        <Footer />
        <SpeedInsights />
      </body>
    </html>
  );
}
