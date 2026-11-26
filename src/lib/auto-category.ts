import { prisma } from '@/lib/prisma';

type CategorySeed = {
  name: string;
  slug: string;
  description: string;
  keywords: string[];
  displayOrder: number;
};

/**
 * Default LMS categories aligned to saditraining.com course areas
 * (see https://saditraining.com/courses-2025/).
 */
export const CATEGORY_SEEDS: CategorySeed[] = [
  {
    name: 'Public Finance & IPSAS',
    slug: 'public-finance-ipsas',
    description: 'PFM, budgeting, IPSAS, treasury and public financial management',
    keywords: ['ipsas', 'public finance', 'pfm', 'budget', 'treasury', 'fiscal', 'accrual'],
    displayOrder: 1,
  },
  {
    name: 'Finance & Accounting',
    slug: 'finance-accounting',
    description: 'Corporate finance, accounting, cost control and financial reporting',
    keywords: ['accounting', 'bookkeeping', 'cost control', 'financial reporting', 'ifrs', 'finance & accounting'],
    displayOrder: 2,
  },
  {
    name: 'Tax & Revenue Management',
    slug: 'tax-revenue-management',
    description: 'Tax administration, VAT, customs and revenue mobilisation',
    keywords: ['tax', 'vat', 'revenue', 'customs', 'revenue authority'],
    displayOrder: 3,
  },
  {
    name: 'Audit & Quality Assurance',
    slug: 'audit-quality-assurance',
    description: 'Internal audit, assurance, quality and inspection',
    keywords: ['audit', 'assurance', 'quality assurance', 'inspector', 'internal control'],
    displayOrder: 4,
  },
  {
    name: 'Corporate Governance & Risk',
    slug: 'corporate-governance-risk',
    description: 'Board leadership, governance, enterprise risk and compliance',
    keywords: ['governance', 'board', 'risk', 'compliance', 'erm', 'king', 'ethics', 'oversight'],
    displayOrder: 5,
  },
  {
    name: 'Anti-Corruption & Fraud',
    slug: 'anti-corruption-fraud',
    description: 'Anti-corruption, anti-fraud and financial crimes compliance',
    keywords: ['anti-corruption', 'fraud', 'aml', 'financial crime', 'integrity', 'kyc'],
    displayOrder: 6,
  },
  {
    name: 'Banking, Investment & Insurance',
    slug: 'banking-investment-insurance',
    description: 'Banking, investment, insurance, microfinance and capital markets',
    keywords: ['bank', 'investment', 'insurance', 'capital', 'credit', 'wealth', 'microfinance', 'pensions'],
    displayOrder: 7,
  },
  {
    name: 'Blockchain & Fintech',
    slug: 'blockchain-fintech',
    description: 'Fintech, blockchain and digital financial services',
    keywords: ['blockchain', 'fintech', 'crypto', 'digital banking', 'mobile money'],
    displayOrder: 8,
  },
  {
    name: 'Project Management & M&E',
    slug: 'project-programme-management',
    description: 'Project, programme and portfolio management with monitoring & evaluation',
    keywords: ['project', 'programme', 'portfolio', 'agile', 'pmbok', 'monitoring', 'evaluation', 'm&e', 'gantt'],
    displayOrder: 9,
  },
  {
    name: 'Procurement & Supply Chain',
    slug: 'supply-chain-procurement',
    description: 'Procurement, logistics, purchasing and supply chain management',
    keywords: ['supply chain', 'procurement', 'logistics', 'sourcing', 'inventory', 'tender', 'purchasing', 'ppp'],
    displayOrder: 10,
  },
  {
    name: 'Data Analysis & Business Intelligence',
    slug: 'data-analysis-bi',
    description: 'Data analytics, BI, visualisation, research methods and reporting',
    keywords: [
      'data analysis',
      'data analytics',
      'business intelligence',
      'bi ',
      'data visualisation',
      'visualization',
      'infographics',
      'research methods',
      'data management',
      'predictive',
      'dashboard',
    ],
    displayOrder: 11,
  },
  {
    name: 'Artificial Intelligence',
    slug: 'artificial-intelligence',
    description: 'AI, machine learning and intelligent automation for institutions',
    keywords: ['artificial intelligence', ' machine learning', 'ai training', 'generative ai', 'neural', 'chatgpt', 'llm'],
    displayOrder: 12,
  },
  {
    name: 'Cybersecurity',
    slug: 'cybersecurity',
    description: 'Cybersecurity, information security, digital forensics and cybercrime prevention',
    keywords: [
      'cybersecurity',
      'cyber security',
      'infosec',
      'information security',
      'digital forensics',
      'cybercrime',
      'penetration',
      'vapt',
      'cissp',
      'soc',
      'firewall',
    ],
    displayOrder: 13,
  },
  {
    name: 'Information Technology',
    slug: 'information-technology',
    description: 'IT systems, networks, software, ITIL and digital government ICT',
    keywords: ['information technology', 'itil', 'network', 'software', 'ict', 'systems admin', 'sql', 'cloud', 'e-governance'],
    displayOrder: 14,
  },
  {
    name: 'Emerging Technologies',
    slug: 'emerging-technologies',
    description: 'Digital transformation and emerging technology adoption',
    keywords: ['emerging technologies', 'digital transformation', 'innovation technology', 'automation'],
    displayOrder: 15,
  },
  {
    name: 'Protocol & Diplomacy',
    slug: 'protocol-diplomacy',
    description: 'Diplomatic protocol, etiquette, statecraft and international relations',
    keywords: ['protocol', 'diplomacy', 'diplomatic', 'etiquette', 'consular', 'ceremonial', 'statecraft'],
    displayOrder: 16,
  },
  {
    name: 'Oil, Gas & Mining',
    slug: 'oil-gas-mining',
    description: 'Petroleum, oil & gas, mining governance and extractive industries',
    keywords: ['oil', 'gas', 'petroleum', 'mining', 'extractive', 'reservoir', 'upstream', 'downstream'],
    displayOrder: 17,
  },
  {
    name: 'Energy & Power Utilities',
    slug: 'energy-power-utilities',
    description: 'Power, utilities, renewable energy and energy transition',
    keywords: ['energy', 'power', 'utilities', 'renewable', 'solar', 'electricity', 'grid'],
    displayOrder: 18,
  },
  {
    name: 'Environmental & Sustainability',
    slug: 'environmental-sustainability',
    description: 'Environment, climate, ESG and sustainability programmes',
    keywords: ['environment', 'environmental', 'sustainability', 'climate', 'esg', 'carbon', 'waste'],
    displayOrder: 19,
  },
  {
    name: 'Water, Sanitation & Wastewater',
    slug: 'water-sanitation',
    description: 'Water management, sanitation and wastewater engineering',
    keywords: ['water', 'sanitation', 'wastewater', 'wash'],
    displayOrder: 20,
  },
  {
    name: 'Human Resources & Leadership',
    slug: 'hr-leadership',
    description: 'HR, talent, leadership, emotional intelligence and people development',
    keywords: ['human resource', 'hr', 'leadership', 'talent', 'people', 'emotional intelligence', 'coaching'],
    displayOrder: 21,
  },
  {
    name: 'Public Sector Management',
    slug: 'public-sector-management',
    description: 'Public administration, government and institutional management',
    keywords: ['public sector', 'public administration', 'government', 'ministry', 'civil service'],
    displayOrder: 22,
  },
  {
    name: 'Government & Governance',
    slug: 'government-governance',
    description: 'Policy, government reform and institutional governance',
    keywords: ['policy', 'public policy', 'government reform', 'legislative'],
    displayOrder: 23,
  },
  {
    name: 'Health Care',
    slug: 'health-care',
    description: 'Healthcare management, clinical administration and public health',
    keywords: ['health', 'hospital', 'clinical', 'medical', 'nursing', 'pharma', 'hiv'],
    displayOrder: 24,
  },
  {
    name: 'Occupational Health & Safety',
    slug: 'occupational-health-safety',
    description: 'OHS, workplace safety and industrial risk control',
    keywords: ['occupational health', 'ohs', 'safety', 'hse', 'hazard'],
    displayOrder: 25,
  },
  {
    name: 'Legal',
    slug: 'legal',
    description: 'Law, contracts, litigation support and legal administration',
    keywords: ['legal', 'law', 'litigation', 'contract law', 'justice'],
    displayOrder: 26,
  },
  {
    name: 'Engineering & Construction',
    slug: 'engineering-construction',
    description: 'Engineering, construction management and built environment',
    keywords: ['engineering', 'construction', 'built environment', 'civil', 'infrastructure', 'property'],
    displayOrder: 27,
  },
  {
    name: 'Agriculture & Rural Development',
    slug: 'agriculture-rural-development',
    description: 'Agriculture, agribusiness and rural development',
    keywords: ['agriculture', 'agricultural', 'rural', 'agribusiness', 'farming'],
    displayOrder: 28,
  },
  {
    name: 'Marketing & Business Development',
    slug: 'marketing-business-development',
    description: 'Marketing, sales, customer service and business growth',
    keywords: ['marketing', 'sales', 'customer service', 'business development', 'branding'],
    displayOrder: 29,
  },
  {
    name: 'Telecommunications',
    slug: 'telecommunications',
    description: 'Telecom operations, spectrum and ICT regulation',
    keywords: ['telecommunication', 'telecom', 'spectrum', 'broadcasting'],
    displayOrder: 30,
  },
  {
    name: 'Transport Management',
    slug: 'transport-management',
    description: 'Transport, aviation, airport and fleet management',
    keywords: ['transport', 'aviation', 'airport', 'fleet', 'logistics transport'],
    displayOrder: 31,
  },
  {
    name: 'Tourism Management',
    slug: 'tourism-management',
    description: 'Tourism, hospitality and destination management',
    keywords: ['tourism', 'hospitality', 'hotel', 'destination'],
    displayOrder: 32,
  },
  {
    name: 'Secretarial & Administration',
    slug: 'secretarial-administration',
    description: 'Office administration, secretarial and executive support skills',
    keywords: ['secretarial', 'administration', 'office management', 'pa ', 'executive assistant'],
    displayOrder: 33,
  },
  {
    name: 'Gender & Community Development',
    slug: 'gender-community-development',
    description: 'Gender, community and social development programmes',
    keywords: ['gender', 'community development', 'social development', 'inclusion'],
    displayOrder: 34,
  },
  {
    name: 'Police & Law Enforcement',
    slug: 'police-law-enforcement',
    description: 'Policing, security management and law enforcement capacity',
    keywords: ['police', 'law enforcement', 'security management', 'crime'],
    displayOrder: 35,
  },
  {
    name: 'Business Management',
    slug: 'business-management',
    description: 'Business administration, operations, entrepreneurship and general management',
    keywords: [
      'business management',
      'business administration',
      'operations management',
      'entrepreneurship',
      'general management',
      'mba',
      'sme management',
      'business strategy',
      'organisational management',
      'organizational management',
    ],
    displayOrder: 36,
  },
  {
    name: 'Coaching',
    slug: 'coaching',
    description: 'Executive, leadership, career and performance coaching programmes',
    keywords: [
      'coaching',
      'executive coaching',
      'leadership coaching',
      'career coaching',
      'performance coaching',
      'life coaching',
      'coach',
      'mentoring',
      'mentor',
      'personal development coaching',
      'team coaching',
    ],
    displayOrder: 37,
  },
  {
    name: 'Executive Capacity Building',
    slug: 'executive-capacity',
    description: 'General executive, strategy and institutional capacity programmes',
    keywords: ['executive', 'capacity', 'strategy', 'corporate management', 'operational excellence'],
    displayOrder: 38,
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
