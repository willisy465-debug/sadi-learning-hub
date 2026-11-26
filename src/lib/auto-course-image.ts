import { put } from '@vercel/blob';
import { createHash } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { generateImage } from 'ai';

/**
 * Relevant programme covers via Vercel AI Gateway (cloud), then topic stock:
 * 1) Match the course TITLE to a visual topic
 * 2) Generate with AI Gateway / Flux
 * 3) Persist to Vercel Blob
 */

/** Ordered cloud models (AI Gateway). Override with COURSE_COVER_IMAGE_MODEL. */
const CLOUD_IMAGE_MODELS = [
  process.env.COURSE_COVER_IMAGE_MODEL,
  'bfl/flux-2-klein-4b',
  'microsoft/mai-image-2.7-flash',
  'openai/gpt-image-1-mini',
].filter(Boolean) as string[];

export type VisualTopic = {
  id: string;
  /** Higher = more specific; title matches beat category matches. */
  weight: number;
  /** Matched against title + description (and lightly against category). */
  patterns: RegExp[];
  /** Plain keywords for scoring. */
  keywords: string[];
  /** What the photo must show. */
  scene: string;
  /** Search-style query used in generative prompts. */
  query: string;
  /** Hand-picked stock photos that depict this scene. */
  photos: string[];
};

/**
 * Ordered from most specific → general. First strong title hit wins.
 */
export const VISUAL_TOPICS: VisualTopic[] = [
  {
    id: 'ipsas-accounting',
    weight: 100,
    patterns: [/\bipsas\b/i, /\bpublic sector accounting\b/i, /\baccrual accounting\b/i],
    keywords: ['ipsas', 'accrual', 'chart of accounts', 'financial statements'],
    scene: 'government accountants reviewing IPSAS financial statements and ledgers on desks with calculators and audit files',
    query: 'IPSAS public sector accounting financial statements audit files',
    photos: [
      'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1556761175-4b46a572b786?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'budget-treasury',
    weight: 95,
    patterns: [/\bbudget\b/i, /\btreasury\b/i, /\bfiscal\b/i, /\bpublic finance\b/i, /\bpfm\b/i],
    keywords: ['budget', 'treasury', 'fiscal', 'pfm', 'public finance', 'expenditure'],
    scene: 'ministry budget planning meeting with printed budget books, pie charts and finance officers around a table',
    query: 'government budget planning treasury meeting finance officers',
    photos: [
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'audit-assurance',
    weight: 95,
    patterns: [/\baudit\b/i, /\bassurance\b/i, /\binternal control\b/i, /\binspector\b/i],
    keywords: ['audit', 'assurance', 'internal control', 'auditor'],
    scene: 'internal auditors examining printed reports with magnifying glass and compliance checklists in an office',
    query: 'financial audit assurance compliance checklist office',
    photos: [
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1586483214898-edaab0b8c1a1?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'tax-revenue',
    weight: 90,
    patterns: [/\btax\b/i, /\brevenue authority\b/i, /\bcustoms\b/i, /\bvat\b/i],
    keywords: ['tax', 'revenue', 'vat', 'customs'],
    scene: 'tax officers reviewing taxpayer files and revenue dashboards on computer screens',
    query: 'tax revenue office computer screens paperwork',
    photos: [
      'https://images.unsplash.com/photo-1554224154-26032ffc0d07?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1563986768494-4dee2763ff36?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'board-governance',
    weight: 95,
    patterns: [/\bgovernance\b/i, /\bboard\b/i, /\bdirector\b/i, /\bking iv\b/i, /\bfiduciary\b/i],
    keywords: ['governance', 'board', 'director', 'king', 'fiduciary', 'oversight'],
    scene: 'corporate board of directors seated in a formal boardroom with agenda packs and microphones',
    query: 'corporate board directors formal boardroom meeting',
    photos: [
      'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1517048676732-d65bc937f952?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'risk-compliance',
    weight: 90,
    patterns: [/\brisk manag/i, /\bcompliance\b/i, /\berm\b/i, /\baml\b/i, /\bkyc\b/i, /\bregulat/i],
    keywords: ['risk management', 'compliance', 'erm', 'aml', 'kyc', 'regulatory'],
    scene: 'risk and compliance analysts reviewing heat-map risk registers on large monitors',
    query: 'enterprise risk compliance heat map monitors analysts',
    photos: [
      'https://images.unsplash.com/photo-1551836022-d5d88e9218df?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'cybersecurity',
    weight: 100,
    patterns: [/\bcyber/i, /\binformation security\b/i, /\binfosec\b/i, /\bhack/i, /\bsoc\b/i, /\bfirewall\b/i],
    keywords: ['cyber', 'cybersecurity', 'infosec', 'soc', 'firewall', 'ransomware'],
    scene: 'cybersecurity operations centre with glowing network maps on multiple screens and analysts wearing headsets',
    query: 'cybersecurity operations centre network monitoring screens',
    photos: [
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'data-ai-digital',
    weight: 90,
    patterns: [/\bdigital transformation\b/i, /\bartificial intelligence\b/i, /\bdata science\b/i, /\bbig data\b/i, /\bict\b/i, /\bcloud computing\b/i],
    keywords: ['digital transformation', 'artificial intelligence', 'data science', 'ict', 'cloud', 'fintech'],
    scene: 'digital transformation team working with data dashboards, laptops and cloud architecture diagrams',
    query: 'digital transformation data dashboards technology team',
    photos: [
      'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1555949963-aa79dcee981c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'project-construction',
    weight: 95,
    patterns: [/\bconstruction\b/i, /\binfrastructure\b/i, /\bcivil\b/i, /\bengineering project\b/i],
    keywords: ['construction', 'infrastructure', 'civil', 'site', 'blueprint'],
    scene: 'engineers in hard hats reviewing construction blueprints on a building site with cranes in background',
    query: 'construction site engineers blueprints hard hats',
    photos: [
      'https://images.unsplash.com/photo-1503387762-592deb58ef4e?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1581094794329-c8112a89af12?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'project-management',
    weight: 85,
    patterns: [/\bproject manage/i, /\bprogramme manage/i, /\bportfolio manage/i, /\bagile\b/i, /\bpmbok\b/i, /\bpmp\b/i, /\bscrum\b/i, /\bschedule\b/i],
    keywords: ['project', 'programme', 'portfolio', 'agile', 'pmbok', 'pmp', 'gantt', 'scrum'],
    scene: 'project manager pointing at a Gantt chart and sticky-note kanban board with the delivery team',
    query: 'project management Gantt chart kanban team meeting',
    photos: [
      'https://images.unsplash.com/photo-1531403009284-440f080d1e12?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'procurement-supply',
    weight: 95,
    patterns: [/\bprocurement\b/i, /\bsupply chain\b/i, /\btender\b/i, /\blogistics\b/i, /\bwarehouse\b/i, /\bppp\b/i, /\bsourcing\b/i],
    keywords: ['procurement', 'supply chain', 'tender', 'logistics', 'warehouse', 'ppp', 'inventory'],
    scene: 'procurement and logistics managers inspecting cargo containers and warehouse inventory with tablets',
    query: 'procurement logistics warehouse containers inventory managers',
    photos: [
      'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1578574577315-52ac87777dfd?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'banking-markets',
    weight: 95,
    patterns: [/\bbank\b/i, /\binvestment\b/i, /\bcapital market\b/i, /\btrading\b/i, /\bwealth\b/i, /\bequity\b/i],
    keywords: ['bank', 'investment', 'trading', 'capital', 'wealth', 'markets', 'equity'],
    scene: 'investment traders studying live stock market charts on multiple screens in a dealing room',
    query: 'stock trading floor investment charts banking',
    photos: [
      'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'insurance-actuarial',
    weight: 90,
    patterns: [/\binsurance\b/i, /\bactuarial\b/i, /\bunderwrit/i],
    keywords: ['insurance', 'actuarial', 'underwriting', 'claims'],
    scene: 'insurance professionals reviewing policy documents and actuarial charts in a bright office',
    query: 'insurance underwriting policy documents office',
    photos: [
      'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1560518883-ce09059eeffa?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'hr-talent',
    weight: 90,
    patterns: [/\bhuman resource\b/i, /\b\bhr\b/i, /\btalent\b/i, /\brecruit/i, /\bpeople management\b/i],
    keywords: ['human resource', 'hr', 'talent', 'recruitment', 'people'],
    scene: 'HR interview panel speaking with a candidate across a table with CVs and notebooks',
    query: 'HR talent interview recruitment meeting',
    photos: [
      'https://images.unsplash.com/photo-1521737711867-e3b97375f902?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'leadership-workshop',
    weight: 80,
    patterns: [/\bleadership\b/i, /\bcoaching\b/i, /\bexecutive development\b/i, /\bsoft skills\b/i],
    keywords: ['leadership', 'coaching', 'executive', 'workshop', 'facilitation'],
    scene: 'executive leadership workshop with facilitator and participants around flip charts',
    query: 'executive leadership workshop facilitation flip chart',
    photos: [
      'https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'health-clinical',
    weight: 95,
    patterns: [/\bhealth\b/i, /\bhospital\b/i, /\bclinical\b/i, /\bmedical\b/i, /\bnurs/i, /\bpharma\b/i],
    keywords: ['health', 'hospital', 'clinical', 'medical', 'nursing', 'pharma'],
    scene: 'doctors and nurses collaborating with patient charts in a modern hospital corridor',
    query: 'hospital doctors nurses clinical collaboration',
    photos: [
      'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'energy-mining',
    weight: 90,
    patterns: [/\benergy\b/i, /\boil\b/i, /\bgas\b/i, /\bmining\b/i, /\brenewable\b/i, /\bsolar\b/i, /\bpower\b/i, /\bclimate\b/i],
    keywords: ['energy', 'oil', 'gas', 'mining', 'solar', 'renewable', 'power', 'climate'],
    scene: 'engineers inspecting solar panels or power infrastructure in an industrial energy facility',
    query: 'renewable energy solar engineers power infrastructure',
    photos: [
      'https://images.unsplash.com/photo-1509391366360-2e959784a276?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1466611653911-95081537e5b7?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'law-legal',
    weight: 90,
    patterns: [/\blaw\b/i, /\blegal\b/i, /\bcontract law\b/i, /\bjustice\b/i, /\blitigation\b/i],
    keywords: ['law', 'legal', 'contract', 'justice', 'litigation'],
    scene: 'lawyers reviewing bound legal contracts and case files in a law library',
    query: 'lawyers legal contracts case files library',
    photos: [
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1521791136064-7986c2920216?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'monitoring-evaluation',
    weight: 85,
    patterns: [/\bmonitoring\b/i, /\bevaluation\b/i, /\b\bm&e\b/i, /\bimpact assessment\b/i, /\bindicators\b/i],
    keywords: ['monitoring', 'evaluation', 'm&e', 'impact', 'indicators'],
    scene: 'M&E specialists reviewing programme indicator dashboards and survey reports',
    query: 'monitoring evaluation dashboards survey reports development',
    photos: [
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=1200&auto=format&fit=crop',
    ],
  },
  {
    id: 'executive-general',
    weight: 10,
    patterns: [/\bexecutive\b/i, /\bmanagement\b/i, /\bstrategy\b/i, /\bcapacity\b/i],
    keywords: ['executive', 'management', 'strategy', 'capacity', 'leadership'],
    scene: 'senior executives in a modern glass boardroom overlooking a city skyline during a strategy session',
    query: 'executive strategy boardroom city skyline',
    photos: [
      'https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?q=80&w=1200&auto=format&fit=crop',
    ],
  },
];

const CATEGORY_DEFAULT_TOPIC: Record<string, string> = {
  'public-finance-ipsas': 'ipsas-accounting',
  'finance-accounting': 'budget-treasury',
  'tax-revenue-management': 'tax-revenue',
  'audit-quality-assurance': 'audit-assurance',
  'corporate-governance-risk': 'board-governance',
  'anti-corruption-fraud': 'risk-compliance',
  'banking-investment-insurance': 'banking-markets',
  'blockchain-fintech': 'data-ai-digital',
  'project-programme-management': 'project-management',
  'supply-chain-procurement': 'procurement-supply',
  'data-analysis-bi': 'data-ai-digital',
  'artificial-intelligence': 'data-ai-digital',
  'cybersecurity': 'cybersecurity',
  'information-technology': 'data-ai-digital',
  'emerging-technologies': 'data-ai-digital',
  'digital-cybersecurity': 'cybersecurity',
  'protocol-diplomacy': 'leadership-workshop',
  'oil-gas-mining': 'energy-mining',
  'energy-power-utilities': 'energy-mining',
  'environmental-sustainability': 'energy-mining',
  'water-sanitation': 'energy-mining',
  'hr-leadership': 'hr-talent',
  'public-sector-management': 'executive-general',
  'government-governance': 'board-governance',
  'health-care': 'health-clinical',
  'occupational-health-safety': 'health-clinical',
  'legal': 'law-legal',
  'engineering-construction': 'project-construction',
  'agriculture-rural-development': 'executive-general',
  'marketing-business-development': 'leadership-workshop',
  'telecommunications': 'data-ai-digital',
  'transport-management': 'procurement-supply',
  'tourism-management': 'leadership-workshop',
  'secretarial-administration': 'leadership-workshop',
  'gender-community-development': 'leadership-workshop',
  'police-law-enforcement': 'risk-compliance',
  'business-management': 'leadership-workshop',
  'executive-capacity': 'executive-general',
  'aapm-certifications': 'project-management',
  'gafm-certifications': 'banking-markets',
};

function hashSeed(value: string) {
  return createHash('sha1').update(value).digest('hex');
}

function stripNoise(text: string) {
  return text
    .toLowerCase()
    .replace(/[®™]/g, '')
    .replace(/[^a-z0-9\s&/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Score a topic against title (heavy), description, and category (light). */
function scoreTopic(
  topic: VisualTopic,
  title: string,
  description: string,
  category: string
) {
  let score = 0;
  const titleL = title.toLowerCase();
  const descL = description.toLowerCase();
  const catL = category.toLowerCase();

  for (const pattern of topic.patterns) {
    if (pattern.test(title)) score += topic.weight + 40;
    else if (pattern.test(description)) score += Math.floor(topic.weight / 2);
    else if (pattern.test(category)) score += Math.floor(topic.weight / 5);
  }

  for (const kw of topic.keywords) {
    const k = kw.toLowerCase();
    if (titleL.includes(k)) score += 12 + k.split(/\s+/).length * 4;
    else if (descL.includes(k)) score += 5;
    else if (catL.includes(k)) score += 2;
  }

  return score;
}

export function resolveVisualTopic(input: {
  title: string;
  categoryName?: string;
  categorySlug?: string;
  shortDescription?: string;
  code?: string;
}): VisualTopic {
  const title = input.title || '';
  const description = input.shortDescription || '';
  const category = `${input.categoryName || ''} ${input.categorySlug || ''}`;

  let best = VISUAL_TOPICS[VISUAL_TOPICS.length - 1];
  let bestScore = -1;

  for (const topic of VISUAL_TOPICS) {
    const s = scoreTopic(topic, title, description, category);
    if (s > bestScore) {
      best = topic;
      bestScore = s;
    }
  }

  // If title gave almost no signal, use category default
  if (bestScore < 15 && input.categorySlug && CATEGORY_DEFAULT_TOPIC[input.categorySlug]) {
    const fallback = VISUAL_TOPICS.find((t) => t.id === CATEGORY_DEFAULT_TOPIC[input.categorySlug!]);
    if (fallback) return fallback;
  }

  return best;
}

/** Build a title-anchored generative prompt so the image depicts THIS programme. */
export function buildCourseImagePrompt(input: {
  title: string;
  categoryName?: string;
  categorySlug?: string;
  shortDescription?: string;
  code?: string;
}) {
  const topic = resolveVisualTopic(input);
  const cleanTitle = (input.title || 'professional training').slice(0, 120);
  const focus = stripNoise(
    [cleanTitle, input.shortDescription || '', input.categoryName || ''].join(' ')
  ).slice(0, 180);

  return [
    `Photorealistic documentary photograph illustrating the professional training programme "${cleanTitle}"`,
    `must clearly depict: ${topic.scene}`,
    `visual keywords: ${topic.query}`,
    `context: ${focus}`,
    'African professional workplace when appropriate',
    'sharp focus',
    'natural lighting',
    '16:9 landscape',
    'no text',
    'no watermark',
    'no logos',
    'no posters with writing',
  ].join(', ');
}

function pickTopicPhoto(topic: VisualTopic, seed: string) {
  const idx = parseInt(hashSeed(seed).slice(0, 8), 16) % topic.photos.length;
  return topic.photos[idx];
}

async function fetchImageBuffer(url: string, timeoutMs = 28000): Promise<{ buffer: Buffer; contentType: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'image/*,*/*' },
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0];
    if (!contentType.startsWith('image/')) return null;
    const ab = await res.arrayBuffer();
    if (!ab.byteLength || ab.byteLength < 2500) return null;
    return { buffer: Buffer.from(ab), contentType };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extensionFor(contentType: string) {
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('svg')) return 'svg';
  return 'jpg';
}

async function storeImageBytes(pathnameBase: string, buffer: Buffer, contentType: string): Promise<string | null> {
  const pathname = `${pathnameBase}.${extensionFor(contentType)}`;
  try {
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(pathname, buffer, {
        access: 'public',
        contentType,
        addRandomSuffix: true,
      });
      return blob.url;
    }
  } catch (err) {
    console.warn('Blob photo upload failed:', err);
  }

  try {
    const uploadDir = join(process.cwd(), 'public', 'uploads', 'covers');
    await mkdir(uploadDir, { recursive: true });
    const filename = pathname.replace(/\//g, '-');
    await writeFile(join(uploadDir, filename), buffer);
    return `/uploads/covers/${filename}`;
  } catch (err) {
    console.warn('Local photo write failed:', err);
    return null;
  }
}

export function fallbackCourseImage(categorySlug?: string) {
  const id = (categorySlug && CATEGORY_DEFAULT_TOPIC[categorySlug]) || 'executive-general';
  const topic = VISUAL_TOPICS.find((t) => t.id === id) || VISUAL_TOPICS[VISUAL_TOPICS.length - 1];
  return topic.photos[0];
}

export function isBrokenOrMissingCover(url?: string | null) {
  if (!url) return true;
  if (url.includes('pollinations.ai')) return true;
  if (url.includes('/api/covers/')) return true;
  if (url.endsWith('.svg')) return true;
  if (url.includes('image/svg')) return true;
  return false;
}

/** Always true when we want to re-pick a more relevant photo. */
export function shouldRefreshCover(_url?: string | null) {
  return true;
}

export function generateCourseFeaturedImageUrl(input: {
  title: string;
  categoryName?: string;
  categorySlug?: string;
  shortDescription?: string;
  seed?: string;
  code?: string;
}) {
  const topic = resolveVisualTopic(input);
  return pickTopicPhoto(topic, input.code || input.seed || input.title);
}

export function buildCourseCoverSvg(input: {
  title: string;
  code?: string;
  categoryName?: string;
}) {
  const title = (input.title || 'SADI Programme').slice(0, 80);
  const code = (input.code || 'SADI').slice(0, 24);
  const category = (input.categoryName || 'Programme').slice(0, 40);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <rect width="1200" height="675" fill="#1B2A4A"/>
  <text x="64" y="120" fill="#A2CEB7" font-size="22" font-family="Arial">${category}</text>
  <text x="64" y="220" fill="#FFFFFF" font-size="40" font-family="Georgia">${title}</text>
  <text x="64" y="600" fill="#A2CEB7" font-size="20" font-family="monospace">${code}</text>
</svg>`;
}

async function generateCloudCoverImage(prompt: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN) {
    console.warn('AI Gateway credentials missing — skipping cloud image generation');
    return null;
  }

  for (const model of CLOUD_IMAGE_MODELS) {
    try {
      const result = await generateImage({
        model,
        prompt,
        aspectRatio: '16:9',
      });
      const image = result.images?.[0];
      if (!image?.uint8Array?.length) continue;
      return {
        buffer: Buffer.from(image.uint8Array),
        contentType: image.mediaType || 'image/png',
      };
    } catch (err: any) {
      console.warn(`Cloud image model ${model} failed:`, err?.message || err);
    }
  }
  return null;
}

/**
 * Persist a cover that depicts THIS programme.
 * 1) Vercel AI Gateway cloud generation (Flux / MAI / GPT Image)
 * 2) Topic-matched stock photo
 * 3) SVG fallback
 */
export async function persistCourseCoverImage(input: {
  title: string;
  code?: string;
  categoryName?: string;
  categorySlug?: string;
  shortDescription?: string;
  seed?: string;
}): Promise<string> {
  const topic = resolveVisualTopic(input);
  const seed = `${input.code || input.seed || input.title}-${topic.id}-${Date.now()}`;
  const safeCode = (input.code || 'course')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const pathnameBase = `course-covers/${safeCode}-${topic.id}-${hashSeed(seed).slice(0, 8)}`;
  const prompt = buildCourseImagePrompt(input);

  // 1) Cloud AI via Vercel AI Gateway
  const cloud = await generateCloudCoverImage(prompt);
  if (cloud) {
    const stored = await storeImageBytes(`${pathnameBase}-cloud`, cloud.buffer, cloud.contentType);
    if (stored) return stored;
  }

  // 2) Topic-matched stock photography
  const stockUrl = pickTopicPhoto(topic, seed);
  const stock = await fetchImageBuffer(stockUrl, 12000);
  if (stock) {
    const stored = await storeImageBytes(`${pathnameBase}-stock`, stock.buffer, stock.contentType);
    if (stored) return stored;
  }
  if (stockUrl) return stockUrl;

  // 3) SVG fallback
  const svg = buildCourseCoverSvg(input);
  const svgStored = await storeImageBytes(pathnameBase, Buffer.from(svg, 'utf8'), 'image/svg+xml');
  if (svgStored) return svgStored;

  return fallbackCourseImage(input.categorySlug);
}

/** Back-compat alias used by older callers. */
export function resolveProgrammeTheme(input: {
  title: string;
  categoryName?: string;
  categorySlug?: string;
  shortDescription?: string;
  code?: string;
}) {
  return resolveVisualTopic(input);
}
