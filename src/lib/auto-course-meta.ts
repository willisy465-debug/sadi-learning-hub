import type { CurriculumOutline } from '@/lib/curriculum-parser';
import { CATEGORY_SEEDS } from '@/lib/auto-category';

/** Human title from a document filename. */
export function titleFromFilename(name: string): string {
  const base = String(name || 'Course')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return 'Untitled Course';
  return base
    .split(' ')
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .slice(0, 160);
}

/** Prefer first module / lesson heading as the course title. */
export function titleFromCurriculum(outline: CurriculumOutline, fallbackName: string): string {
  const firstMod = outline.modules?.[0];
  const firstLesson = firstMod?.lessons?.[0];
  const candidates = [
    firstMod?.title,
    firstLesson?.title,
    outline.sourceName,
    titleFromFilename(fallbackName),
  ]
    .map((t) => String(t || '').replace(/^module\s*\d+\s*[:.\-–—]?\s*/i, '').trim())
    .filter((t) => t.length >= 6 && !/^download:/i.test(t) && !/^course readings$/i.test(t));

  return (candidates[0] || titleFromFilename(fallbackName)).slice(0, 160);
}

function firstReadableSnippet(outline: CurriculumOutline, maxLen = 180): string {
  for (const mod of outline.modules || []) {
    for (const lesson of mod.lessons || []) {
      const text = String(lesson.textContent || lesson.summary || '')
        .replace(/[#*_`>]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (text.length >= 40) {
        const cut = text.slice(0, maxLen);
        const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
        return (lastStop > 60 ? cut.slice(0, lastStop + 1) : `${cut.replace(/[,:;]?$/, '')}…`).trim();
      }
    }
  }
  return '';
}

/** Short catalogue blurb from title + category + optional curriculum snippet. */
export function buildShortDescription(input: {
  title: string;
  categoryName?: string | null;
  categoryDescription?: string | null;
  curriculum?: CurriculumOutline | null;
}): string {
  const title = String(input.title || 'this programme').trim();
  const category = String(input.categoryName || '').trim();
  const snippet = input.curriculum ? firstReadableSnippet(input.curriculum) : '';

  if (snippet) {
    return `A SADI online programme on ${title}${category ? ` within ${category}` : ''}. ${snippet}`.slice(
      0,
      320
    );
  }

  const seedBlurb =
    CATEGORY_SEEDS.find((c) => c.name === category)?.description ||
    String(input.categoryDescription || '').trim();

  if (seedBlurb) {
    return `Master ${title} through practical online study with SADI. Focus areas include ${seedBlurb.toLowerCase()}.`.slice(
      0,
      320
    );
  }

  return `An online SADI capacity-building programme covering ${title} for professionals across African institutions.`.slice(
    0,
    320
  );
}

export function curriculumTextBlob(outline: CurriculumOutline | null | undefined): string {
  if (!outline?.modules?.length) return '';
  return outline.modules
    .flatMap((m) => [m.title, ...(m.lessons || []).map((l) => `${l.title} ${l.summary || ''} ${String(l.textContent || '').slice(0, 400)}`)])
    .join(' ');
}
