import { prisma } from '@/lib/prisma';

/** Short prefix per category slug / name for SADI course codes. */
const CATEGORY_PREFIX: Record<string, string> = {
  'public-finance-ipsas': 'PFM',
  'finance-accounting': 'FIN',
  'tax-revenue-management': 'TAX',
  'audit-quality-assurance': 'AUD',
  'corporate-governance-risk': 'GOV',
  'anti-corruption-fraud': 'ACF',
  'banking-investment-insurance': 'BNK',
  'blockchain-fintech': 'FTC',
  'project-programme-management': 'PRJ',
  'supply-chain-procurement': 'PRO',
  'data-analysis-bi': 'DAT',
  'artificial-intelligence': 'AI',
  'cybersecurity': 'CYB',
  'information-technology': 'ICT',
  'emerging-technologies': 'TEC',
  'digital-cybersecurity': 'ICT', // legacy
  'protocol-diplomacy': 'PDP',
  'oil-gas-mining': 'OGM',
  'energy-power-utilities': 'ENR',
  'environmental-sustainability': 'ENV',
  'water-sanitation': 'WTR',
  'hr-leadership': 'HRL',
  'public-sector-management': 'PSM',
  'government-governance': 'GGV',
  'health-care': 'HLT',
  'occupational-health-safety': 'OHS',
  'legal': 'LAW',
  'engineering-construction': 'ENG',
  'agriculture-rural-development': 'AGR',
  'marketing-business-development': 'MKT',
  'telecommunications': 'TEL',
  'transport-management': 'TRN',
  'tourism-management': 'TOU',
  'secretarial-administration': 'ADM',
  'gender-community-development': 'GCD',
  'police-law-enforcement': 'PLE',
  'business-management': 'BUS',
  coaching: 'COA',
  'executive-capacity': 'EXE',
  'aapm-certifications': 'AAPM',
  'gafm-certifications': 'GAFM',
};

function prefixFromText(slug?: string | null, name?: string | null) {
  if (slug && CATEGORY_PREFIX[slug]) return CATEGORY_PREFIX[slug];

  const hay = `${slug || ''} ${name || ''}`.toLowerCase();
  if (/protocol|diplomacy|consular/.test(hay)) return 'PDP';
  if (/oil|gas|mining|petroleum/.test(hay)) return 'OGM';
  if (/cyber/.test(hay)) return 'CYB';
  if (/artificial intelligence|\bai\b/.test(hay)) return 'AI';
  if (/data analysis|business intelligence|\bbi\b/.test(hay)) return 'DAT';
  if (/ipsas|public finance|pfm|budget|treasury/.test(hay)) return 'PFM';
  if (/tax|revenue/.test(hay)) return 'TAX';
  if (/audit|assurance/.test(hay)) return 'AUD';
  if (/finance|accounting/.test(hay)) return 'FIN';
  if (/govern|risk|compliance|board/.test(hay)) return 'GOV';
  if (/project|programme|portfolio|agile|m&e/.test(hay)) return 'PRJ';
  if (/ict|information technology|digital/.test(hay)) return 'ICT';
  if (/human|hr|leadership|talent/.test(hay)) return 'HRL';
  if (/supply|procur|logistic|tender/.test(hay)) return 'PRO';
  if (/bank|invest|insur|capital/.test(hay)) return 'BNK';
  if (/aapm/.test(hay)) return 'AAPM';
  if (/gafm/.test(hay)) return 'GAFM';
  if (/business management|business administration|entrepreneur/.test(hay)) return 'BUS';
  if (/health|medical|clinical/.test(hay)) return 'HLT';
  if (/law|legal/.test(hay)) return 'LAW';
  if (/energy|power|utilities|renewable/.test(hay)) return 'ENR';
  if (/environment|sustainab|climate/.test(hay)) return 'ENV';

  // Derive 3 letters from category name
  const words = (name || slug || 'GEN')
    .replace(/[^a-zA-Z\s-]/g, ' ')
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0] + (words[2]?.[0] || words[0][1] || 'X')).toUpperCase();
  }
  return (words[0] || 'GEN').slice(0, 3).toUpperCase().padEnd(3, 'X');
}

/**
 * Preview a course code pattern (not reserved). Useful for the admin form.
 * Example: SADI-FIN-2026-###
 */
export function previewCourseCodePattern(input: {
  categorySlug?: string | null;
  categoryName?: string | null;
  year?: number;
}) {
  const year = input.year || new Date().getFullYear();
  const prefix = prefixFromText(input.categorySlug, input.categoryName);
  return `SADI-${prefix}-${year}-###`;
}

/**
 * Allocate the next unique course code for a category.
 * Format: SADI-{PREFIX}-{YEAR}-{NNN}
 */
export async function allocateCourseCode(input: {
  categorySlug?: string | null;
  categoryName?: string | null;
  preferredCode?: string | null;
  year?: number;
}): Promise<string> {
  const preferred = String(input.preferredCode || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-');

  if (preferred) {
    const existing = await prisma.course.findUnique({ where: { code: preferred } });
    if (!existing) return preferred;
    // If preferred is taken, fall through to auto-allocate
  }

  const year = input.year || new Date().getFullYear();
  const prefix = prefixFromText(input.categorySlug, input.categoryName);
  const base = `SADI-${prefix}-${year}-`;

  const existing = await prisma.course.findMany({
    where: { code: { startsWith: base } },
    select: { code: true },
  });

  let max = 0;
  for (const row of existing) {
    const tail = row.code.slice(base.length);
    const n = parseInt(tail, 10);
    if (Number.isFinite(n) && n > max) max = n;
  }

  // Also guard against race by probing uniqueness a few times
  for (let attempt = 1; attempt <= 50; attempt++) {
    const next = max + attempt;
    const code = `${base}${String(next).padStart(3, '0')}`;
    const clash = await prisma.course.findUnique({ where: { code } });
    if (!clash) return code;
  }

  // Extremely unlikely fallback
  return `${base}${Date.now().toString().slice(-3)}`;
}
