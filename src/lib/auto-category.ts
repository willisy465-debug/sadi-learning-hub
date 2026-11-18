import { prisma } from '@/lib/prisma';

type CategorySeed = {
  name: string;
  slug: string;
  description: string;
  keywords: string[];
  displayOrder: number;
};

const CATEGORY_SEEDS: CategorySeed[] = [
  {
    name: 'Public Finance & IPSAS',
    slug: 'public-finance-ipsas',
    description: 'PFM, budgeting, IPSAS, audit and treasury',
    keywords: ['ipsas', 'public finance', 'pfm', 'budget', 'treasury', 'audit', 'accounting', 'financial governance', 'accrual'],
    displayOrder: 1,
  },
  {
    name: 'Corporate Governance & Risk',
    slug: 'corporate-governance-risk',
    description: 'Board leadership, governance, enterprise risk and compliance',
    keywords: ['governance', 'board', 'risk', 'compliance', 'erm', 'king', 'ethics', 'oversight', 'control'],
    displayOrder: 2,
  },
  {
    name: 'Project & Programme Management',
    slug: 'project-programme-management',
    description: 'Project controls, portfolio, agile and delivery',
    keywords: ['project', 'programme', 'portfolio', 'agile', 'pmbok', 'scheduling', 'planning engineer', 'construction'],
    displayOrder: 3,
  },
  {
    name: 'Digital Transformation & Cybersecurity',
    slug: 'digital-cybersecurity',
    description: 'ICT, cybersecurity, data and digital government',
    keywords: ['cyber', 'digital', 'ict', 'data', 'information security', 'fintech', 'ai', 'technology', 'itil'],
    displayOrder: 4,
  },
  {
    name: 'Human Resources & Leadership',
    slug: 'hr-leadership',
    description: 'HR, L&D, leadership and organisational development',
    keywords: ['human resource', 'hr', 'leadership', 'people', 'talent', 'learning and development', 'l&d', 'organisational'],
    displayOrder: 5,
  },
  {
    name: 'Supply Chain & Procurement',
    slug: 'supply-chain-procurement',
    description: 'Procurement, logistics and supply chain',
    keywords: ['supply chain', 'procurement', 'logistics', 'sourcing', 'inventory', 'contract'],
    displayOrder: 6,
  },
  {
    name: 'Banking, Investment & Insurance',
    slug: 'banking-investment-insurance',
    description: 'Banking, investment, insurance and capital markets',
    keywords: ['bank', 'investment', 'insurance', 'capital', 'credit', 'wealth', 'crypto', 'finance'],
    displayOrder: 7,
  },
  {
    name: 'Executive Capacity Building',
    slug: 'executive-capacity',
    description: 'General executive and institutional capacity programmes',
    keywords: ['executive', 'capacity', 'management', 'strategy', 'public sector', 'ministry'],
    displayOrder: 8,
  },
];

export function detectCategorySlug(text: string): string {
  const hay = text.toLowerCase();
  let best = CATEGORY_SEEDS[CATEGORY_SEEDS.length - 1];
  let bestScore = 0;

  for (const cat of CATEGORY_SEEDS) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (hay.includes(kw)) score += kw.split(/\s+/).length > 1 ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cat;
    }
  }

  return best.slug;
}

export async function resolveCourseCategory(input: {
  title: string;
  shortDescription?: string;
  fullDescription?: string;
  curriculumText?: string;
  deliveryMethod?: string;
}) {
  const blob = [
    input.title,
    input.shortDescription || '',
    input.fullDescription || '',
    input.curriculumText || '',
    input.deliveryMethod || '',
  ].join(' ');

  const slug = detectCategorySlug(blob);
  const seed = CATEGORY_SEEDS.find((c) => c.slug === slug) || CATEGORY_SEEDS[CATEGORY_SEEDS.length - 1];

  let category = await prisma.courseCategory.findUnique({ where: { slug: seed.slug } });
  if (!category) {
    category = await prisma.courseCategory.create({
      data: {
        name: seed.name,
        slug: seed.slug,
        description: seed.description,
        displayOrder: seed.displayOrder,
      },
    });
  }

  return category;
}

export async function ensureDefaultCategories() {
  for (const seed of CATEGORY_SEEDS) {
    await prisma.courseCategory.upsert({
      where: { slug: seed.slug },
      update: { name: seed.name, description: seed.description, displayOrder: seed.displayOrder },
      create: {
        name: seed.name,
        slug: seed.slug,
        description: seed.description,
        displayOrder: seed.displayOrder,
      },
    });
  }
}
