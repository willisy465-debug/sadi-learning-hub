import { PrismaClient } from '@prisma/client';
import { buildLearningObjectivesText } from '../src/lib/course-learning-outcomes';

const prisma = new PrismaClient();

async function main() {
  const courses = await prisma.course.findMany({
    include: {
      category: true,
      modules: {
        orderBy: { displayOrder: 'asc' },
        include: {
          lessons: { orderBy: { displayOrder: 'asc' }, select: { title: true } },
        },
      },
    },
  });

  let updated = 0;
  for (const course of courses) {
    const learningObjectives = buildLearningObjectivesText({
      title: course.title,
      shortDescription: course.shortDescription,
      fullDescription: course.fullDescription,
      cpdPoints: course.cpdPoints,
      deliveryMethod: course.deliveryMethod,
      category: course.category,
      modules: course.modules,
      learningObjectives: null,
    });

    if (learningObjectives === (course.learningObjectives || '')) continue;

    await prisma.course.update({
      where: { id: course.id },
      data: { learningObjectives },
    });
    updated += 1;
    console.log(`✓ ${course.title}`);
    console.log(learningObjectives);
    console.log('');
  }

  console.log(`Updated ${updated} / ${courses.length} courses`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
