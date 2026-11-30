import { formatDeliveryLabel, isOnlineSelfPaced } from '@/lib/delivery-modes';

/** Cover shown when a course has no uploaded image. */
const FALLBACK_COVER = '/hero/slide-self-paced.jpg';

export function displayTitle(title?: string | null): string {
  return String(title || '')
    .replace(/Manangement/gi, 'Management')
    .replace(/Communication:\s*Writing/gi, 'Communication: Writing');
}

export function getPrice(course: { priceZar?: number | null; priceUsd?: number | null }) {
  const zar = Number(course.priceZar) || 0;
  const usd = Number(course.priceUsd) || 0;
  return { zar, usd, ready: zar > 0 || usd > 0 };
}

/** Headline price: ZAR when set, otherwise USD. */
export function priceLabel(course: { priceZar?: number | null; priceUsd?: number | null }): string {
  const { zar, usd } = getPrice(course);
  if (zar > 0) return `ZAR ${zar.toLocaleString('en-US')}`;
  if (usd > 0) return `USD ${usd.toLocaleString('en-US')}`;
  return '';
}

export function quoteHref(course: { code?: string | null; title?: string | null }): string {
  return `/course-packs?course=${encodeURIComponent(course.code || course.title || '')}`;
}

export function shortDelivery(method?: string | null): string {
  if (!method || isOnlineSelfPaced(method)) return 'Self-paced online';
  return formatDeliveryLabel(method);
}

const unsplash = (id: string) => `https://images.unsplash.com/${id}?q=80&w=1200&auto=format&fit=crop`;

/** Checked photos with no readable text. First match on the title wins, then the category. */
const COVERS: [RegExp, string][] = [
  [/diversity|inclusion|equality/i, '/hero/slide-employers.jpg'],
  [/resilience|wellbeing|career/i, '/hero/slide-individuals.jpg'],
  [/\bhr\b|human resource|recruit|talent/i, unsplash('photo-1551836022-d5d88e9218df')],
  [/cyber|information security/i, unsplash('photo-1550751827-4bd374c3f58b')],
  [/\bexcel\b|\bdata\b|visuali[sz]ation|business intelligence/i, unsplash('photo-1460925895917-afdab827c52f')],
  [/swot|communication|writing/i, unsplash('photo-1552664730-d307ca884978')],
  [/business model|strateg(y|ic) man|entrepreneur/i, unsplash('photo-1531403009284-440f080d1e12')],
  [/leadership|governance|board/i, unsplash('photo-1542744173-8e7e53415bb0')],
  [/project|programme|agil/i, unsplash('photo-1454165804606-c3d57bc86b40')],
  [/financ|account|audit|\btax|\bcost/i, unsplash('photo-1554224155-8d04cb21cd6c')],
  [/procure|supply|operations|logistic/i, unsplash('photo-1586528116311-ad8dd3c8310d')],
  [/legal|\blaw\b|contract/i, unsplash('photo-1589829545856-d10d557cf95f')],
  [/hybrid|remote|digital|technolog/i, '/hero/slide-self-paced.jpg'],
];

/** AI-generated covers are stored as ".../course-covers/<code>-<topic>-<hash>-cloud-<suffix>". */
const isAiCover = (url: string) => /\/course-covers\/.*-cloud[-.]/.test(url);

/**
 * Cover to show for a course. Uploaded covers are always respected; AI-generated
 * ones contain garbled lettering, so a checked photo is shown in their place.
 */
export function coverFor(course: {
  title?: string | null;
  featuredImage?: string | null;
  category?: { name?: string | null } | null;
}): string {
  const own = course.featuredImage || '';
  if (own && !isAiCover(own)) return own;
  for (const text of [course.title, course.category?.name]) {
    const hit = COVERS.find(([re]) => re.test(String(text || '')));
    if (hit) return hit[1];
  }
  return FALLBACK_COVER;
}
