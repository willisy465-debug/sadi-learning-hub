/**
 * Build an auto-generated featured image URL for a course.
 * Uses Pollinations text-to-image so each upload gets a unique cover shown on the frontend.
 */
export function buildCourseImagePrompt(input: {
  title: string;
  categoryName?: string;
  shortDescription?: string;
}) {
  const subject = [
    input.categoryName || 'professional training',
    input.title,
    'African executive education',
    'modern classroom',
    'professional photography',
    'navy and sage colour accents',
    'no text overlay',
    'high quality',
  ]
    .filter(Boolean)
    .join(', ');

  return subject.slice(0, 280);
}

export function generateCourseFeaturedImageUrl(input: {
  title: string;
  categoryName?: string;
  shortDescription?: string;
  seed?: string;
}) {
  const prompt = buildCourseImagePrompt(input);
  const seed = encodeURIComponent((input.seed || input.title).slice(0, 40));
  const encoded = encodeURIComponent(prompt);
  // Deterministic-ish seed so re-saves keep a stable look per course code/title
  return `https://image.pollinations.ai/prompt/${encoded}?width=1200&height=675&nologo=true&seed=${seed.length * 97}`;
}

/** Curated fallback covers by category slug if generative CDN is blocked. */
const FALLBACK_BY_CATEGORY: Record<string, string> = {
  'public-finance-ipsas':
    'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=1200&auto=format&fit=crop',
  'corporate-governance-risk':
    'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop',
  'project-programme-management':
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=1200&auto=format&fit=crop',
  'digital-cybersecurity':
    'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=1200&auto=format&fit=crop',
  'hr-leadership':
    'https://images.unsplash.com/photo-1521737711867-e3b97375f902?q=80&w=1200&auto=format&fit=crop',
  'supply-chain-procurement':
    'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=1200&auto=format&fit=crop',
  'banking-investment-insurance':
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=1200&auto=format&fit=crop',
  'executive-capacity':
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?q=80&w=1200&auto=format&fit=crop',
};

export function fallbackCourseImage(categorySlug?: string) {
  return (
    FALLBACK_BY_CATEGORY[categorySlug || ''] ||
    FALLBACK_BY_CATEGORY['executive-capacity']
  );
}
