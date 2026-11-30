import React from 'react';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { CoursesMarketplaceClient } from './CoursesMarketplaceClient';

export const dynamic = 'force-dynamic';

export default async function CoursesPage({
  searchParams,
}: {
  searchParams?: { delivery?: string; category?: string; q?: string };
}) {
  let categories: any[] = [];
  let courses: any[] = [];
  let currentUser: any = null;
  const initialQuery = searchParams?.q || '';
  const categorySlug = searchParams?.category || '';
  const initialDelivery = searchParams?.delivery || '';

  try {
    currentUser = await getCurrentUser();

    categories = await prisma.courseCategory.findMany({
      orderBy: { displayOrder: 'asc' },
    });

    courses = await prisma.course.findMany({
      where: {
        isPublished: true,
      },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });
  } catch (err) {
    console.error('CoursesPage database query error:', err);
  }

  // Fallback Executive Online Courses if database is unseeded or query fails
  if (!courses || courses.length === 0) {
    courses = [
      {
        id: 'demo-1',
        code: 'FIN-801',
        title: 'Executive Public Finance Management & IPSAS Standards',
        shortDescription: 'Master modern international public sector accounting standards, national budget monitoring, and financial auditing through 100% online video lectures.',
        deliveryMethod: 'ONLINE_SELF_PACED',
        durationDays: 5,
        cpdPoints: 20,
        priceZar: 18500,
        priceUsd: 1100,
        slug: 'public-finance-ipsas',
        featuredImage: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=1200&auto=format&fit=crop',
        category: { id: 'cat-fin', name: 'Public Finance & Accounting' },
      },
      {
        id: 'demo-2',
        code: 'GOV-902',
        title: 'Corporate Governance, Risk & Board Leadership',
        shortDescription: 'Strategic online masterclass on governance frameworks for state-owned enterprises, central banks, and corporate entities across Africa.',
        deliveryMethod: 'ONLINE_SELF_PACED',
        durationDays: 5,
        cpdPoints: 25,
        priceZar: 21000,
        priceUsd: 1350,
        slug: 'corporate-governance-risk',
        featuredImage: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop',
        category: { id: 'cat-gov', name: 'Governance & Leadership' },
      },
      {
        id: 'demo-3',
        code: 'ICT-703',
        title: 'Cybersecurity Policy & Public Sector Digital Transformation',
        shortDescription: 'Comprehensive online cyber risk management, infrastructure protection, and digital governance hosted e-learning programme.',
        deliveryMethod: 'SELF_PACED',
        durationDays: 4,
        cpdPoints: 15,
        priceZar: 15500,
        priceUsd: 950,
        slug: 'cybersecurity-digital-transformation',
        featuredImage: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=1200&auto=format&fit=crop',
        category: { id: 'cat-ict', name: 'ICT & Cyber Security' },
      },
      {
        id: 'demo-4',
        code: 'PRO-604',
        title: 'Public Procurement, Contract Management & PPPs',
        shortDescription: 'Advanced online course on transparent tender evaluation, legal contract compliance, and Public-Private Partnership structuring.',
        deliveryMethod: 'SELF_PACED',
        durationDays: 5,
        cpdPoints: 20,
        priceZar: 19500,
        priceUsd: 1200,
        slug: 'public-procurement-ppp',
        featuredImage: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?q=80&w=1200&auto=format&fit=crop',
        category: { id: 'cat-pro', name: 'Procurement & Supply Chain' },
      },
    ];
  }

  if (!categories || categories.length === 0) {
    categories = [
      { id: 'cat-fin', name: 'Public Finance & Accounting' },
      { id: 'cat-gov', name: 'Governance & Leadership' },
      { id: 'cat-ict', name: 'ICT & Cyber Security' },
      { id: 'cat-pro', name: 'Procurement & Supply Chain' },
    ];
  }

  const initialCategory = categories.find((c) => c.slug === categorySlug)?.id || '';

  return (
    <div className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Remount when the URL changes so header search and topic links apply while already here */}
      <CoursesMarketplaceClient
        key={`${initialDelivery}|${initialCategory}|${initialQuery}`}
        initialCourses={courses}
        categories={categories}
        currentUser={currentUser}
        initialDelivery={initialDelivery}
        initialCategory={initialCategory}
        initialQuery={initialQuery}
      />
    </div>
  );
}
