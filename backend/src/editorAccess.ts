import { prisma } from "./db";
import type { AuthUser } from "./middleware/auth";

export function isAdmin(user: AuthUser): boolean {
  return user.role === "ADMIN";
}

export function isEditor(user: AuthUser): boolean {
  return user.role === "ADMIN" || user.role === "TESTER";
}

export async function getTesterTabIds(userId: number): Promise<number[]> {
  const rows = await prisma.userTabAccess.findMany({
    where: { userId },
    select: { tabId: true },
  });
  return rows.map((r) => r.tabId);
}

export async function canEditTab(user: AuthUser, tabId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (user.role !== "TESTER") return false;
  const access = await prisma.userTabAccess.findUnique({
    where: { userId_tabId: { userId: user.id, tabId } },
  });
  return !!access;
}

export async function canEditSection(user: AuthUser, sectionId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (user.role !== "TESTER") return false;
  const count = await prisma.userTabAccess.count({
    where: { userId: user.id, tab: { sectionId } },
  });
  return count > 0;
}

export async function canEditContent(user: AuthUser, contentId: number): Promise<boolean> {
  const content = await prisma.content.findUnique({
    where: { id: contentId },
    select: { tabId: true },
  });
  if (!content) return false;
  return canEditTab(user, content.tabId);
}

export async function canEditCourse(user: AuthUser, courseId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (user.role !== "TESTER") return false;
  const count = await prisma.userTabAccess.count({
    where: { userId: user.id, tab: { section: { courseId } } },
  });
  return count > 0;
}

async function fetchFullCourse(courseId: number) {
  return prisma.course.findUnique({
    where: { id: courseId },
    include: {
      sections: {
        orderBy: { sortOrder: "asc" },
        include: {
          tabs: {
            orderBy: { sortOrder: "asc" },
            include: {
              contents: { orderBy: { sortOrder: "asc" } },
            },
          },
        },
      },
    },
  });
}

export async function getCourseForEditor(user: AuthUser, courseId: number) {
  const course = await fetchFullCourse(courseId);
  if (!course) return null;
  if (isAdmin(user)) return course;
  if (user.role !== "TESTER") return null;

  const allowedTabIds = new Set(await getTesterTabIds(user.id));
  const sections = course.sections
    .map((section) => ({
      ...section,
      tabs: section.tabs.filter((tab) => allowedTabIds.has(tab.id)),
    }))
    .filter((section) => section.tabs.length > 0);

  if (sections.length === 0) return null;

  return { ...course, sections };
}

export async function applySortOrders(ids: number[], table: "section" | "tab" | "content") {
  await prisma.$transaction(
    ids.map((id, index) => {
      if (table === "section") {
        return prisma.section.update({ where: { id }, data: { sortOrder: index } });
      }
      if (table === "tab") {
        return prisma.tab.update({ where: { id }, data: { sortOrder: index } });
      }
      return prisma.content.update({ where: { id }, data: { sortOrder: index } });
    })
  );
}

/** One-time: expand legacy section grants into per-tab grants. */
export async function migrateSectionAccessToTabs() {
  const legacy = await prisma.userSectionAccess.findMany({
    select: { userId: true, sectionId: true, grantedBy: true },
  });
  if (legacy.length === 0) return;

  for (const row of legacy) {
    const tabs = await prisma.tab.findMany({
      where: { sectionId: row.sectionId },
      select: { id: true },
    });
    for (const tab of tabs) {
      await prisma.userTabAccess.upsert({
        where: { userId_tabId: { userId: row.userId, tabId: tab.id } },
        create: { userId: row.userId, tabId: tab.id, grantedBy: row.grantedBy },
        update: {},
      });
    }
  }
  await prisma.userSectionAccess.deleteMany({});
  console.log(`Migrated ${legacy.length} section access row(s) to tab access`);
}
