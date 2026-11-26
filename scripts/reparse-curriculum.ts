/**
 * Rebuild course modules/lessons from their uploaded study documents using the
 * current curriculum parser.
 *
 *   npx tsx scripts/reparse-curriculum.ts                  # dry run, all courses
 *   npx tsx scripts/reparse-curriculum.ts --code SADI-HRL-2026-002
 *   npx tsx scripts/reparse-curriculum.ts --apply          # write changes
 *
 * Learner progress is carried over: each old lesson is matched (in order) to the
 * new lesson with the same title, or to the lesson its section was folded into.
 */
import { PrismaClient } from '@prisma/client';
import { mergeOutlines, parseDocumentBuffer, type CurriculumOutline } from '../src/lib/curriculum-parser';

const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');
const codeArg = process.argv.indexOf('--code');
const onlyCode = codeArg > -1 ? process.argv[codeArg + 1] : null;

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

async function outlineFor(docs: { url: string; name: string }[]): Promise<CurriculumOutline> {
  const outlines: CurriculumOutline[] = [];
  for (const doc of docs) {
    const res = await fetch(doc.url);
    if (!res.ok) throw new Error(`Download failed (${res.status}) for ${doc.name}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    outlines.push(await parseDocumentBuffer(buffer, doc.name, doc.url));
  }
  return mergeOutlines(outlines);
}

async function main() {
  const courses = await prisma.course.findMany({
    where: onlyCode ? { code: onlyCode } : undefined,
    include: {
      modules: {
        orderBy: { displayOrder: 'asc' },
        include: { lessons: { orderBy: { displayOrder: 'asc' }, include: { progresses: true } } },
      },
    },
    orderBy: { code: 'asc' },
  });

  for (const course of courses) {
    const oldLessons = course.modules.flatMap((m) => m.lessons);
    const docMap = new Map<string, string>();
    for (const l of oldLessons) {
      if ((l.contentType === 'PDF' || l.contentType === 'DOC') && l.assetUrl && !docMap.has(l.assetUrl)) {
        docMap.set(l.assetUrl, decodeURIComponent(l.assetUrl.split('/').pop() || 'document').replace(/-[A-Za-z0-9]{30}(?=\.)/, ''));
      }
    }
    if (docMap.size === 0) {
      console.log(`- ${course.code}: no source document, skipped`);
      continue;
    }
    if (oldLessons.some((l) => l.contentType === 'VIDEO' && l.videoUrl)) {
      console.log(`- ${course.code}: has video lessons that re-parsing would drop, skipped`);
      continue;
    }

    let outline: CurriculumOutline;
    try {
      outline = await outlineFor([...docMap].map(([url, name]) => ({ url, name })));
    } catch (err: any) {
      console.log(`- ${course.code}: ${err.message}, skipped`);
      continue;
    }
    const newLessonCount = outline.modules.reduce((a, m) => a + m.lessons.length, 0);
    if (newLessonCount <= 1) {
      console.log(`- ${course.code}: document could not be read (legacy .doc?), skipped`);
      continue;
    }

    // Match old lessons to new ones, in order, so repeated titles ("Introduction") line up.
    const flatNew = outline.modules.flatMap((m, mi) => m.lessons.map((l, li) => ({ mi, li, l })));
    const mapping = new Map<string, number>(); // old lesson id -> index in flatNew
    let cursor = 0;
    for (const old of oldLessons) {
      const t = norm(old.title);
      for (let i = cursor; i < flatNew.length; i++) {
        const cand = flatNew[i].l;
        if (norm(cand.title) === t || norm(cand.textContent).includes(`### ${t}`)) {
          mapping.set(old.id, i);
          cursor = i;
          break;
        }
      }
    }

    const progressRows = oldLessons.flatMap((l) => l.progresses.map((p) => ({ ...p, oldLessonId: l.id })));
    const carried = progressRows.filter((p) => mapping.has(p.oldLessonId));
    console.log(
      `- ${course.code}: ${course.modules.length} modules / ${oldLessons.length} lessons -> ${outline.modules.length} modules / ${newLessonCount} lessons; progress ${carried.length}/${progressRows.length} carried over`,
    );
    outline.modules.forEach((m) => console.log(`    [${m.lessons.length}] ${m.title}`));
    const lost = progressRows.filter((p) => !mapping.has(p.oldLessonId));
    if (lost.length) {
      const titles = lost.map((p) => oldLessons.find((l) => l.id === p.oldLessonId)!.title);
      console.log(`    progress not carried (lesson no longer exists): ${titles.join(' | ')}`);
    }

    if (!apply) continue;

    await prisma.$transaction(
      async (tx) => {
        await tx.module.deleteMany({ where: { courseId: course.id } });
        const created: string[] = []; // lesson ids in flatNew order
        for (const m of outline.modules) {
          const mod = await tx.module.create({
            data: {
              courseId: course.id,
              title: m.title,
              description: m.description,
              displayOrder: m.displayOrder,
            },
          });
          for (const l of m.lessons) {
            const lesson = await tx.lesson.create({
              data: {
                moduleId: mod.id,
                title: l.title,
                summary: l.summary || undefined,
                contentType: l.contentType,
                textContent: l.textContent || undefined,
                assetUrl: l.assetUrl || undefined,
                durationMinutes: l.durationMinutes,
                displayOrder: l.displayOrder,
              },
            });
            created.push(lesson.id);
          }
        }
        const byUserLesson = new Map<string, { userId: string; lessonId: string; isCompleted: boolean; completedAt: Date | null }>();
        for (const p of carried) {
          const lessonId = created[mapping.get(p.oldLessonId)!];
          const key = `${p.userId}:${lessonId}`;
          const prev = byUserLesson.get(key);
          byUserLesson.set(key, {
            userId: p.userId,
            lessonId,
            isCompleted: Boolean(prev?.isCompleted || p.isCompleted),
            completedAt: prev?.completedAt ?? p.completedAt,
          });
        }
        if (byUserLesson.size) await tx.learnerProgress.createMany({ data: [...byUserLesson.values()] });
      },
      { timeout: 120_000 },
    );
    console.log(`    written`);
  }

  if (!apply) console.log('\nDry run only. Re-run with --apply to write these changes.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
