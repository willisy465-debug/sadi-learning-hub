/** Course feature flags used on public catalogue / checkout UI. */

export type CourseFeatureSource = {
  cpdPoints?: number | null;
  hasHdStream?: boolean | null;
  promotionalVideoUrl?: string | null;
  modules?: Array<{
    lessons?: Array<{
      contentType?: string | null;
      videoUrl?: string | null;
    }>;
  }>;
};

export function getCourseCpdPoints(course: CourseFeatureSource): number {
  const n = Number(course.cpdPoints);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function courseHasCpd(course: CourseFeatureSource): boolean {
  return getCourseCpdPoints(course) > 0;
}

/** Explicit admin flag, or a real promotional / lesson video URL (not placeholders). */
export function courseHasHdStream(course: CourseFeatureSource): boolean {
  if (course.hasHdStream === true) return true;

  const promo = String(course.promotionalVideoUrl || '').trim();
  if (promo && !isPlaceholderVideoUrl(promo)) return true;

  const modules = Array.isArray(course.modules) ? course.modules : [];
  for (const mod of modules) {
    for (const lesson of mod.lessons || []) {
      const type = String(lesson.contentType || '').toUpperCase();
      const url = String(lesson.videoUrl || '').trim();
      if (type === 'VIDEO' && url && !isPlaceholderVideoUrl(url)) return true;
    }
  }
  return false;
}

function isPlaceholderVideoUrl(url: string): boolean {
  return /dQw4w9WgXcQ|BigBuckBunny|example\.com\/video/i.test(url);
}

export function courseHasDownloadableMaterials(course: CourseFeatureSource): boolean {
  const modules = Array.isArray(course.modules) ? course.modules : [];
  for (const mod of modules) {
    for (const lesson of mod.lessons || []) {
      const type = String(lesson.contentType || '').toUpperCase();
      if (type === 'PDF' || type === 'DOC' || type === 'DOCX') return true;
    }
  }
  return false;
}
