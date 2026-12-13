import { prisma } from "./db";

/** Full-course pack is 10% cheaper than buying modules separately. */
export const PACKAGE_DISCOUNT = 0.1;

/** Package year price from sum of module year prices (−10%). */
export function packagePriceFromModulesSum(modulesSum: number): number {
  const sum = Math.max(0, Math.round(modulesSum || 0));
  if (sum <= 0) return 0;
  return Math.max(1, Math.round(sum * (1 - PACKAGE_DISCOUNT)));
}

/** Package year price = sum of module prices with 10% pack discount.
 * If modules have no prices yet, leave the existing course.price unchanged.
 */
export async function syncCoursePackagePrice(courseId: number): Promise<number> {
  const agg = await prisma.section.aggregate({
    where: { courseId },
    _sum: { price: true },
  });
  const sum = Math.max(0, Math.round(agg._sum.price || 0));
  if (sum <= 0) {
    const existing = await prisma.course.findUnique({
      where: { id: courseId },
      select: { price: true },
    });
    return existing?.price ?? 0;
  }
  const packagePrice = packagePriceFromModulesSum(sum);
  await prisma.course.update({
    where: { id: courseId },
    data: { price: packagePrice },
  });
  return packagePrice;
}

export async function syncCoursePackagePriceBySectionId(sectionId: number): Promise<number | null> {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { courseId: true },
  });
  if (!section) return null;
  return syncCoursePackagePrice(section.courseId);
}
