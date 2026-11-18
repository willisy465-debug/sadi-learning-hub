import { prisma } from '@/lib/prisma';

type LessonLike = {
  title?: string | null;
  summary?: string | null;
  textContent?: string | null;
};

type GeneratedQuestion = {
  questionText: string;
  points: number;
  displayOrder: number;
  options: { optionText: string; isCorrect: boolean }[];
};

function sentencesFrom(text: string): string[] {
  return text
    .replace(/###\s*/g, '')
    .split(/[.!?\n]+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 40 && s.length < 220);
}

function distractors(correct: string, pool: string[]): string[] {
  const out: string[] = [];
  for (const p of pool) {
    if (p === correct) continue;
    if (out.length >= 3) break;
    out.push(p.slice(0, 140));
  }
  while (out.length < 3) {
    out.push(
      [
        'This statement is outside the scope of the module.',
        'Defer all decisions until after project closure only.',
        'Ignore documented controls when under delivery pressure.',
        'Progress tracking is optional and should be disabled.',
      ][out.length]
    );
  }
  return out;
}

export function generateQuizQuestionsFromContent(input: {
  courseTitle: string;
  lessons: LessonLike[];
}): GeneratedQuestion[] {
  const facts: string[] = [];
  const titles: string[] = [];

  for (const lesson of input.lessons) {
    if (lesson.title) titles.push(lesson.title.trim());
    if (lesson.summary) facts.push(...sentencesFrom(lesson.summary));
    if (lesson.textContent) facts.push(...sentencesFrom(lesson.textContent));
  }

  const uniqueFacts = Array.from(new Set(facts)).slice(0, 40);
  const questions: GeneratedQuestion[] = [];

  // Concept questions from lesson titles
  titles.slice(0, 4).forEach((title, idx) => {
    const correct = `Apply the concepts covered in “${title}” within professional practice`;
    const wrong = distractors(correct, [
      `Skip “${title}” because it is not examinable`,
      'Only memorise definitions without application',
      'Avoid documenting decisions related to this topic',
    ]);
    questions.push({
      questionText: `Which approach best reflects mastery of the lesson “${title}”?`,
      points: 20,
      displayOrder: questions.length + 1,
      options: [
        { optionText: correct, isCorrect: true },
        ...wrong.map((optionText) => ({ optionText, isCorrect: false })),
      ],
    });
  });

  // Content-grounded true/claim questions
  uniqueFacts.slice(0, 6).forEach((fact) => {
    const correct = fact;
    const wrongPool = uniqueFacts.filter((f) => f !== fact);
    const wrong = distractors(correct, wrongPool.length ? wrongPool : []);
    questions.push({
      questionText: `According to the course materials for “${input.courseTitle}”, which statement is accurate?`,
      points: 20,
      displayOrder: questions.length + 1,
      options: [
        { optionText: correct.slice(0, 180), isCorrect: true },
        ...wrong.map((optionText) => ({ optionText: optionText.slice(0, 180), isCorrect: false })),
      ],
    });
  });

  // Always include standard completion / integrity items
  questions.push({
    questionText: `To complete the self-paced programme “${input.courseTitle}”, a learner should:`,
    points: 20,
    displayOrder: questions.length + 1,
    options: [
      {
        optionText: 'Finish the learning modules and pass this assessment at the required mark',
        isCorrect: true,
      },
      { optionText: 'Skip assessments after watching one video only', isCorrect: false },
      { optionText: 'Share exam answers with other delegates', isCorrect: false },
      { optionText: 'Disable progress tracking permanently', isCorrect: false },
    ],
  });

  questions.push({
    questionText: 'A professional passing standard on this auto-generated CPD quiz is typically:',
    points: 20,
    displayOrder: questions.length + 1,
    options: [
      { optionText: '70% or higher', isCorrect: true },
      { optionText: '20%', isCorrect: false },
      { optionText: 'No minimum score', isCorrect: false },
      { optionText: 'Attendance without answering questions', isCorrect: false },
    ],
  });

  // Cap at 10 questions
  return questions.slice(0, 10).map((q, i) => ({ ...q, displayOrder: i + 1, points: 10 }));
}

export async function ensureAutoQuizForCourse(courseId: string) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      examinations: { include: { questions: true } },
      modules: { include: { lessons: { orderBy: { displayOrder: 'asc' } } } },
    },
  });

  if (!course) return null;

  const existingWithQuestions = course.examinations.find((e) => e.questions.length > 0);
  if (existingWithQuestions) return existingWithQuestions;

  const lessons = course.modules.flatMap((m) => m.lessons);
  const generated = generateQuizQuestionsFromContent({
    courseTitle: course.title,
    lessons,
  });

  const examCode = `${course.code}-AUTO-QUIZ`.slice(0, 60);

  // Reuse empty exam shell if present
  const emptyExam = course.examinations.find((e) => e.questions.length === 0);
  if (emptyExam) {
    for (const q of generated) {
      await prisma.question.create({
        data: {
          examinationId: emptyExam.id,
          questionText: q.questionText,
          questionType: 'MULTIPLE_CHOICE',
          points: q.points,
          displayOrder: q.displayOrder,
          options: { create: q.options },
        },
      });
    }
    return prisma.examination.findUnique({
      where: { id: emptyExam.id },
      include: { questions: { include: { options: true } } },
    });
  }

  return prisma.examination.create({
    data: {
      courseId: course.id,
      code: examCode,
      title: `${course.title} — Completion Quiz`,
      description:
        'Automatically generated assessment from your self-paced course materials. Pass mark 70%.',
      passMarkPercent: 70,
      timeLimitMinutes: 45,
      maxAttempts: 3,
      isPublished: true,
      questions: {
        create: generated.map((q) => ({
          questionText: q.questionText,
          questionType: 'MULTIPLE_CHOICE',
          points: q.points,
          displayOrder: q.displayOrder,
          options: { create: q.options },
        })),
      },
    },
    include: { questions: { include: { options: true } } },
  });
}

export function isSelfPacedDelivery(method?: string | null) {
  const m = String(method || '').toUpperCase();
  return (
    m.includes('SELF_PACED') ||
    m === 'ONLINE_SELF_PACED' ||
    m === 'BLENDED' ||
    m === 'CERTIFICATION_PROGRAMME'
  );
}
