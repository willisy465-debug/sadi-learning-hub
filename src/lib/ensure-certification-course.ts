import { prisma } from '@/lib/prisma';
import { getCertificationBySlug, type CatalogCertification } from '@/lib/certifications-catalog';
import { isBrokenOrMissingCover, persistCourseCoverImage } from '@/lib/auto-course-image';

async function getOrCreateCategory(body: string) {
  const slug = body === 'AAPM' ? 'aapm-certifications' : 'gafm-certifications';
  const name =
    body === 'AAPM'
      ? 'AAPM® Project & Operations Certifications'
      : 'GAFM® Finance & Management Certifications';

  let category = await prisma.courseCategory.findUnique({ where: { slug } });
  if (!category) {
    category = await prisma.courseCategory.create({
      data: {
        name,
        slug,
        description: `${body} board certification programmes delivered through SADI`,
        displayOrder: body === 'AAPM' ? 10 : 11,
      },
    });
  }
  return category;
}

export async function ensureCertificationCourse(slugOrCode: string) {
  const catalog = getCertificationBySlug(slugOrCode);
  if (!catalog) return null;

  const existing = await prisma.course.findFirst({
    where: {
      OR: [{ code: catalog.code }, { slug: catalog.slug }],
    },
    include: {
      modules: { include: { lessons: true } },
      examinations: true,
    },
  });

  if (existing) {
    // Never overwrite admin-managed prices — only keep programme published
    // and repair missing/broken auto covers
    const data: Record<string, unknown> = {
      isPublished: true,
      deliveryMethod: 'CERTIFICATION_PROGRAMME',
    };
    if (isBrokenOrMissingCover(existing.featuredImage)) {
      data.featuredImage = await persistCourseCoverImage({
        title: existing.title || catalog.title,
        code: existing.code || catalog.code,
        categoryName: catalog.body === 'AAPM' ? 'AAPM® Certifications' : 'GAFM® Certifications',
        categorySlug: catalog.body === 'AAPM' ? 'aapm-certifications' : 'gafm-certifications',
        shortDescription: catalog.summary,
        seed: existing.code || catalog.code,
      });
    }
    await prisma.course.update({
      where: { id: existing.id },
      data,
    });
    return prisma.course.findUnique({
      where: { id: existing.id },
      include: {
        modules: { include: { lessons: true } },
        examinations: true,
      },
    });
  }

  return createCertificationCourse(catalog);
}

async function createCertificationCourse(catalog: CatalogCertification) {
  const category = await getOrCreateCategory(catalog.body);
  const featuredImage = await persistCourseCoverImage({
    title: catalog.title,
    code: catalog.code,
    categoryName: category.name,
    categorySlug: category.slug,
    shortDescription: catalog.summary,
    seed: catalog.code,
  });

  const course = await prisma.course.create({
    data: {
      code: catalog.code,
      slug: catalog.slug,
      title: catalog.title,
      shortDescription: catalog.summary,
      fullDescription: [
        `${catalog.title} is a ${catalog.body} ${catalog.tier.toLowerCase()} designation offered through SADI.`,
        catalog.summary,
        catalog.examNote,
        'After enrolment you can study online, download materials, track progress automatically, and attempt the certification assessment.',
      ].join('\n\n'),
      categoryId: category.id,
      deliveryMethod: 'CERTIFICATION_PROGRAMME',
      durationDays: catalog.durationDays,
      cpdPoints: catalog.cpdPoints,
      priceZar: 0,
      priceUsd: 0,
      featuredImage,
      isPublished: true,
      accreditationInfo: `${catalog.body} Board of Standards · SADI affiliated pathway`,
      prerequisites: 'Relevant professional experience recommended. Diploma/degree preferred for chartered and master tiers.',
      learningObjectives: [
        `• Prepare for the ${catalog.title} designation with structured SADI facilitation support.`,
        `• Master the core competency areas aligned to the ${catalog.body} board pathway.`,
        `• Apply professional standards covered in ${catalog.summary}`,
        `• Complete orientation, study materials, and the certification assessment.`,
        `• Earn ${catalog.cpdPoints} CPD points and a SADI-verified digital certificate.`,
      ].join('\n'),
      modules: {
        create: [
          {
            title: 'Module 1: Certification Orientation',
            description: 'How this board designation works and how to prepare',
            displayOrder: 1,
            lessons: {
              create: [
                {
                  title: 'Welcome & designation overview',
                  summary: `Introduction to ${catalog.title}`,
                  contentType: 'RICH_TEXT',
                  textContent: [
                    `### About this designation`,
                    catalog.summary,
                    ``,
                    `### Certification body`,
                    catalog.body === 'AAPM'
                      ? 'American Academy of Project Management® (AAPM®) — project, engineering, and operations pathways.'
                      : 'Global Academy of Finance & Management® (GAFM®) — finance, risk, and management pathways.',
                    ``,
                    `### What you will do`,
                    '1. Study the orientation and competency reading online',
                    '2. Download the study pack',
                    '3. Complete the certification assessment when ready (70% pass mark)',
                    '4. Receive SADI completion record and board designation next steps',
                  ].join('\n'),
                  durationMinutes: 20,
                  displayOrder: 1,
                },
                {
                  title: 'Eligibility, ethics & exam rules',
                  summary: 'Requirements and examination policy',
                  contentType: 'RICH_TEXT',
                  textContent: [
                    `### Eligibility`,
                    'Relevant work experience is expected. Chartered and Master pathways typically require stronger seniority.',
                    ``,
                    `### Examination`,
                    catalog.examNote,
                    ``,
                    `### Ethics`,
                    'Candidates agree to professional ethics standards of the certification board and SADI academic integrity policy.',
                  ].join('\n'),
                  durationMinutes: 15,
                  displayOrder: 2,
                },
              ],
            },
          },
          {
            title: 'Module 2: Competency Study Pack',
            description: 'Core reading for exam preparation',
            displayOrder: 2,
            lessons: {
              create: [
                {
                  title: `${catalog.shortTitle} — core competencies`,
                  summary: 'Primary study reading',
                  contentType: 'RICH_TEXT',
                  textContent: [
                    `### Domain knowledge`,
                    `Work through the competency themes for ${catalog.title}. Focus on frameworks, terminology, governance, and applied scenarios used in board examinations.`,
                    ``,
                    `### Practice focus areas`,
                    '- Professional standards and ethics',
                    '- Technical domain frameworks',
                    '- Case application and decision-making',
                    '- Documentation and reporting discipline',
                    ``,
                    `### Study tip`,
                    'Mark this lesson complete after a full read-through. Progress is tracked automatically as you scroll.',
                  ].join('\n'),
                  durationMinutes: 45,
                  displayOrder: 1,
                },
                {
                  title: 'Exam readiness checklist',
                  summary: 'Final preparation before assessment',
                  contentType: 'RICH_TEXT',
                  textContent: [
                    `### Before you sit the exam`,
                    '- Review Module 1 orientation',
                    '- Complete the competency reading',
                    '- Ensure a quiet environment and stable internet',
                    '- Aim for at least 70% on the assessment',
                  ].join('\n'),
                  durationMinutes: 10,
                  displayOrder: 2,
                },
              ],
            },
          },
        ],
      },
      examinations: {
        create: {
          code: `${catalog.code}-EXAM`,
          title: `${catalog.code} Certification Assessment`,
          description: `Formal assessment pathway for ${catalog.title}`,
          passMarkPercent: 70,
          timeLimitMinutes: 90,
          maxAttempts: 3,
          isPublished: true,
          questions: {
            create: [
              {
                questionText: `Which statement best reflects professional practice for ${catalog.shortTitle}?`,
                questionType: 'MULTIPLE_CHOICE',
                points: 20,
                displayOrder: 1,
                options: {
                  create: [
                    { optionText: 'Follow board ethics, apply domain frameworks, and document decisions', isCorrect: true },
                    { optionText: 'Ignore standards when under time pressure', isCorrect: false },
                    { optionText: 'Skip stakeholder communication to finish faster', isCorrect: false },
                    { optionText: 'Avoid written records of key controls', isCorrect: false },
                  ],
                },
              },
              {
                questionText: `The ${catalog.body} designation pathway emphasises:`,
                questionType: 'MULTIPLE_CHOICE',
                points: 20,
                displayOrder: 2,
                options: {
                  create: [
                    { optionText: 'Education, experience, ethics, and continuing professional development', isCorrect: true },
                    { optionText: 'Attendance only with no assessment', isCorrect: false },
                    { optionText: 'Payment without study or exam', isCorrect: false },
                    { optionText: 'Local recognition only with no standards', isCorrect: false },
                  ],
                },
              },
              {
                questionText: 'A passing score on this SADI-facilitated certification assessment is typically:',
                questionType: 'MULTIPLE_CHOICE',
                points: 20,
                displayOrder: 3,
                options: {
                  create: [
                    { optionText: '70% or higher', isCorrect: true },
                    { optionText: '40%', isCorrect: false },
                    { optionText: 'No minimum score', isCorrect: false },
                    { optionText: '100% only', isCorrect: false },
                  ],
                },
              },
              {
                questionText: 'After enrolment, candidates should:',
                questionType: 'MULTIPLE_CHOICE',
                points: 20,
                displayOrder: 4,
                options: {
                  create: [
                    { optionText: 'Complete online study modules, then attempt the assessment when ready', isCorrect: true },
                    { optionText: 'Skip all reading materials', isCorrect: false },
                    { optionText: 'Share exam answers with other candidates', isCorrect: false },
                    { optionText: 'Wait indefinitely without opening the classroom', isCorrect: false },
                  ],
                },
              },
              {
                questionText: `SADI's role in the ${catalog.body} pathway is to:`,
                questionType: 'MULTIPLE_CHOICE',
                points: 20,
                displayOrder: 5,
                options: {
                  create: [
                    { optionText: 'Facilitate learning, assessment readiness, and verification of completion records', isCorrect: true },
                    { optionText: 'Replace the need for any professional ethics', isCorrect: false },
                    { optionText: 'Prohibit downloads of study materials', isCorrect: false },
                    { optionText: 'Disable progress tracking', isCorrect: false },
                  ],
                },
              },
            ],
          },
        },
      },
    },
    include: {
      modules: { include: { lessons: true } },
      examinations: true,
    },
  });

  return course;
}
