import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';

export type NavTopic = { name: string; slug: string; count: number };

/** Topics with at least one published course. Cached: the header renders on every page. */
const loadNavTopics = unstable_cache(
  async (): Promise<NavTopic[]> => {
    const rows = await prisma.courseCategory.findMany({
      where: { courses: { some: { isPublished: true } } },
      orderBy: { displayOrder: 'asc' },
      select: {
        name: true,
        slug: true,
        _count: { select: { courses: { where: { isPublished: true } } } },
      },
    });
    return rows.map((r) => ({ name: r.name, slug: r.slug, count: r._count.courses }));
  },
  ['nav-topics'],
  { revalidate: 300 }
);

export async function getNavTopics(): Promise<NavTopic[]> {
  try {
    return await loadNavTopics();
  } catch (err) {
    console.error('getNavTopics error:', err);
    return [];
  }
}
