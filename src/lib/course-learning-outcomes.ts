/**
 * Build "What you'll learn" bullets tailored to each course.
 * Prefer meaningful curriculum topics + description, then title/category.
 * Reject LMS boilerplate (Overview, badges, transcripts, etc.).
 */

const NOISE_TOPIC =
  /^(overview|introduction|intro|welcome|conclusion|acknowledgements?|contents?|transcript|description|discussion|download|summary|references?|further reading|resources?)$/i;

const NOISE_PHRASE =
  /\b(learning outcomes?|moving around the course|what is a badged? course|what is a badge|how to get a badge|uncaptioned|personal best|looking at a|making recommendations|activity\s*\d+|week\s*\d+|module\s*\d+|lesson\s*[\d.]+|download:|figure\s*\d+|video\s*\d+|transcript|description|discussion|portals?|transaction broker|introduction and guidance|read the report|understanding an assignment title|focus on the language|test your knowledge|defining diversity|emergence of the)\b/i;

const VERB_FRAGMENT =
  /^(develop|implement|adapt|create|generate|achieve|organise|organize|analyse|analyze|visualise|visualize|promote|build|manage|use|write)\b/i;

const GENERIC_STORED =
  /^(understand overview\.?|understand introduction\.?|apply practical skills in (learning outcomes|overview|introduction)\.?)$/i;

function cleanLine(line: string): string {
  return line
    .replace(/^[\s•\-\*–—\d.)]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Uploaded file names ("Download: some_file.docx") are not topics. */
const FILE_NAME = /\.(docx?|pdf|pptx?|xlsx?|mp4|zip)\b|\w+_\w+_\w+/i;
const HOUSEKEEPING =
  /assignment question|your own words|(accessing|opening) (microsoft|an excel)|assessment$|^approaching\b|end of (week|module)|getting started/i;
const DOWNLOAD_LABEL = /(^|\s)download\s*:/i;

function isNoiseTopic(topic: string): boolean {
  const t = topic.trim();
  if (FILE_NAME.test(t) || DOWNLOAD_LABEL.test(t) || HOUSEKEEPING.test(t)) return true;
  if (t.length < 10) return true;
  if (NOISE_TOPIC.test(t)) return true;
  if (NOISE_PHRASE.test(t)) return true;
  if (/^(part\s+[a-z]\b)/i.test(t) && t.length < 28) return true;
  return false;
}

function isUsefulObjective(line: string): boolean {
  const t = cleanLine(line);
  if (t.length < 18) return false;
  if (GENERIC_STORED.test(t)) return false;
  // Wording from the old generator; the curriculum produces a better version
  if (/^Apply .+ in workplace scenarios\.?$|^Develop practical skills in /i.test(t)) return false;
  if (isNoiseTopic(t)) return false;
  if (/^understand\s+(overview|introduction)\.?$/i.test(t)) return false;
  if (/^apply practical skills in (overview|introduction|learning outcomes)\.?$/i.test(t)) return false;
  return true;
}

function parseStoredObjectives(raw?: string | null): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(/\r?\n|;|\|/)
    .map(cleanLine)
    .filter(isUsefulObjective)
    .slice(0, 8);
}

function stripModuleNoise(title: string): string {
  return title
    .replace(/^module\s*\d+\s*[:.\-–—]?\s*/i, '')
    .replace(/^lesson\s*[\d.]+\s*[:.\-–—]?\s*/i, '')
    .replace(/^\d+(\.\d+)*\s*[:.\-–—]?\s*/, '')
    .replace(/^activity\s*\d+\s*[:.\-–—]?\s*/i, '')
    .replace(/^video\s*\d+\s*[:.\-–—]?\s*/i, '')
    .replace(/^figure\s*\d+\s*[:.\-–—]?\s*/i, '')
    .trim();
}

/** Lower-cases the first letter, leaving acronyms such as "SWOT" or "AI" alone. */
function lowerFirst(t: string): string {
  return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

function outcomeFromTopic(topic: string): string | null {
  const t = topic.replace(/\?$/, '').replace(/\.$/, '').trim();
  if (!t || isNoiseTopic(t)) return null;

  if (/^(what is|what are)\b/i.test(t)) {
    const subject = t.replace(/^(what is|what are)\s+/i, '').trim();
    if (subject.length < 6) return null;
    return `Explain ${subject} and when to use it in practice.`;
  }

  if (/^(?!marketing|accounting|pricing|training|banking|engineering|learning|understanding)[a-z]+ing\b/i.test(t) && !/^using\b/i.test(t)) {
    return `Practise ${lowerFirst(t)}.`;
  }

  if (/^(using|use)\b/i.test(t)) {
    return `Practise ${t.replace(/^(using|use)\s+/i, '').charAt(0).toLowerCase()}${t.replace(/^(using|use)\s+/i, '').slice(1)}.`;
  }

  if (/\b(apply|analyse|analyze|evaluate|implement|design|develop|manage|conduct|build|create|write)\b/i.test(t)) {
    return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
  }

  if (/^(workplace )?discrimination\b|^(unconscious )?bias\b/i.test(t)) {
    return `Identify and address ${t.charAt(0).toLowerCase()}${t.slice(1)} in organisational settings.`;
  }

  if (
    /\b(excel|swot|canvas|model|framework|policy|hr|diversity|inclusion|data|visuali[sz]ation|recruitment|resilience|governance|ransomware|matrix|landscape)\b/i.test(
      t
    )
  ) {
    return `Understand ${lowerFirst(t)}.`;
  }

  return `Understand ${lowerFirst(t)}.`;
}

function fromCurriculum(course: {
  modules?: Array<{ title?: string; lessons?: Array<{ title?: string }> }>;
}): string[] {
  const points: string[] = [];
  const modules = Array.isArray(course.modules) ? course.modules : [];

  for (const mod of modules) {
    const lessons = Array.isArray(mod.lessons) ? mod.lessons : [];
    if (lessons.length > 0) {
      for (const lesson of lessons) {
        const topic = stripModuleNoise(String(lesson.title || ''));
        const outcome = outcomeFromTopic(topic);
        if (outcome) points.push(outcome);
      }
    } else {
      const topic = stripModuleNoise(String(mod.title || ''));
      const outcome = outcomeFromTopic(topic);
      if (outcome) points.push(outcome);
    }
  }

  return dedupe(points).slice(0, 6);
}

/** Pull concrete learning points from short/full description prose. */
function fromDescription(course: {
  title?: string;
  shortDescription?: string;
  fullDescription?: string;
}): string[] {
  const text = [course.shortDescription, course.fullDescription]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length < 40) return [];

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 35 && s.length < 220);

  const points: string[] = [];

  for (const sentence of sentences) {
    let s = sentence.replace(/\.$/, '').trim();

    // Convert "This course equips/explores/covers..." into learner-facing outcomes
    s = s
      .replace(/^this (course|programme|program|masterclass)\s+/i, '')
      .replace(/^(equips participants with|provides|offers|covers|explores|teaches|helps you|helps learners)\s+/i, '')
      .trim();

    if (/^the knowledge and practical skills to\b/i.test(s)) {
      s = s.replace(/^the knowledge and practical skills to\s+/i, '');
      points.push(`Learn how to ${s.charAt(0).toLowerCase()}${s.slice(1)}.`);
      continue;
    }

    if (/^(how organisations|how to|practical skills to|essential|different types)\b/i.test(s)) {
      if (/^how to\b/i.test(s)) {
        points.push(`Learn ${s.charAt(0).toLowerCase()}${s.slice(1)}.`);
      } else if (/^practical skills to\b/i.test(s)) {
        points.push(`Gain ${s.charAt(0).toLowerCase()}${s.slice(1)}.`);
      } else {
        points.push(`Understand ${s.charAt(0).toLowerCase()}${s.slice(1)}.`);
      }
      continue;
    }

    if (/\b(organise|organize|analyse|analyze|visualise|visualize|promote|develop|implement|adapt|create|generate|achieve)\b/i.test(s)) {
      points.push(`${s.charAt(0).toUpperCase()}${s.slice(1)}.`);
    }
  }

  // Extract noun phrases after "covers/explores/includes" — split on commas, keep "and" phrases intact
  const listMatch = text.match(
    /(?:covers|explores|includes|focuses on)\s+([^.!?]+)/i
  );
  if (listMatch?.[1]) {
    const raw = listMatch[1].trim().replace(/\.$/, '');
    const commaParts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    const parts: string[] = [];
    for (let i = 0; i < commaParts.length; i++) {
      const chunk = commaParts[i];
      if (i === commaParts.length - 1 && /\band\b/i.test(chunk)) {
        const lastBits = chunk.split(/\band\b/i).map((p) => p.trim()).filter(Boolean);
        parts.push(...lastBits);
      } else {
        parts.push(chunk.replace(/^and\s+/i, ''));
      }
    }

    for (const part of parts.slice(0, 4)) {
      // Drop truncated fragments from cut-off descriptions ("strategies for creating a respectful")
      const incomplete = /\b(a|an|the|for|to|and|of|in|on|with)$/i.test(part) || /\b(a|an)\s+\w+$/i.test(part);
      if (
        part.length < 10 ||
        part.length > 90 ||
        incomplete ||
        isNoiseTopic(part) ||
        VERB_FRAGMENT.test(part) ||
        /^(how|the knowledge|practical skills)\b/i.test(part)
      ) {
        continue;
      }
      if (/^(workplace )?discrimination\b|^(unconscious )?bias\b/i.test(part)) {
        points.push(`Identify and address ${part.charAt(0).toLowerCase()}${part.slice(1)}.`);
      } else {
        points.push(`Apply ${part.charAt(0).toLowerCase()}${part.slice(1)} in professional practice.`);
      }
    }
  }

  return dedupe(points.filter(isUsefulObjective)).slice(0, 5);
}

function titleTopics(title: string): string[] {
  const cleaned = title
    .replace(/\b(for|with|from|into|the|a|an|and|&)\b/gi, ' ')
    .replace(/[:|/]+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();

  const parts = cleaned
    .split(/,/)
    .map((p) => p.trim())
    .filter((p) => p.length > 3);

  if (parts.length >= 2) return parts.slice(0, 4);

  // Fall back to meaningful chunks of the full title
  return [title.trim()].filter(Boolean);
}

function fromTitleAndCategory(course: {
  title?: string;
  shortDescription?: string;
  fullDescription?: string;
  category?: { name?: string } | null;
  cpdPoints?: number | null;
  deliveryMethod?: string | null;
}): string[] {
  const title = String(course.title || 'this programme').trim();
  const category = String(course.category?.name || '').trim();
  const topics = titleTopics(title);
  const points: string[] = [];

  if (topics[0]) {
    points.push(`Master the core principles of ${topics[0]} and apply them in real workplace settings.`);
  }

  if (topics[1]) {
    points.push(`Use ${topics[1]} tools, frameworks and decision-making approaches on the job.`);
  } else if (category) {
    points.push(`Apply ${category} methods used across public and private institutions.`);
  }

  if (topics[2]) {
    points.push(`Analyse practical scenarios involving ${topics[2]} and recommend clear actions.`);
  }

  if (topics[3]) {
    points.push(`Integrate ${topics[3]} into planning, reporting and day-to-day delivery.`);
  } else if (category && topics.length < 3) {
    points.push(`Strengthen organisational capability in ${category.toLowerCase()} through applied case work.`);
  }

  const cpd = Number(course.cpdPoints) || 0;
  if (cpd > 0) {
    points.push(`Earn ${cpd} CPD points and a SADI-verified digital certificate on completion.`);
  } else {
    points.push(`Complete assessments and earn a SADI-verified digital certificate for this programme.`);
  }

  return dedupe(points).slice(0, 6);
}

function ensureActionLead(line: string): string {
  const t = line.replace(/\.$/, '').trim();
  if (
    /^(master|apply|learn|gain|earn|complete|develop|build|practise|practice|explain|identify|analyse|analyze|use|strengthen|understand|prepare|implement|conduct|design|manage|organise|organize|create|write|promote)\b/i.test(
      t
    )
  ) {
    return `${t}.`.replace(/\.\.$/, '.');
  }
  return `Develop ${t.charAt(0).toLowerCase()}${t.slice(1)}.`;
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const normalised = ensureActionLead(item);
    const key = normalised.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!key || key.length < 12 || seen.has(key)) continue;
    seen.add(key);
    out.push(normalised);
  }
  return out;
}

/** Outcomes for the course detail "What you'll learn" section. */
export function getCourseLearningOutcomes(course: {
  title?: string;
  shortDescription?: string;
  fullDescription?: string;
  learningObjectives?: string | null;
  cpdPoints?: number | null;
  deliveryMethod?: string | null;
  category?: { name?: string } | null;
  modules?: Array<{ title?: string; lessons?: Array<{ title?: string }> }>;
}): string[] {
  const stored = parseStoredObjectives(course.learningObjectives);
  const fromMods = fromCurriculum(course);
  const fromDesc = fromDescription(course);
  const generated = fromTitleAndCategory(course);

  // Prefer description + curriculum (course-specific) over stale/noisy stored bullets
  const primary = dedupe([...fromDesc, ...fromMods, ...stored]);
  if (primary.length >= 4) return primary.slice(0, 6);

  return dedupe([...primary, ...generated]).slice(0, 6);
}

/** Short section heading tailored to the course. */
export function getLearningOutcomesHeading(course: { title?: string }): string {
  const title = String(course.title || '').trim();
  if (!title) return "What you'll learn";
  const short = title.length > 56 ? `${title.slice(0, 53).trim()}…` : title;
  return `What you'll learn in ${short}`;
}

/** Persistable multiline objectives string for create/update. */
export function buildLearningObjectivesText(course: {
  title?: string;
  shortDescription?: string;
  fullDescription?: string;
  learningObjectives?: string | null;
  cpdPoints?: number | null;
  deliveryMethod?: string | null;
  category?: { name?: string } | null;
  modules?: Array<{ title?: string; lessons?: Array<{ title?: string }> }>;
}): string {
  // Rebuild from content — do not echo noisy stored objectives back into DB
  return getCourseLearningOutcomes({ ...course, learningObjectives: null })
    .map((line) => `• ${line}`)
    .join('\n');
}
