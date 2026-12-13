import { prisma } from "./db";
import type { AuthUser } from "./middleware/auth";

/** Full course (= pack of all modules): admin or active UserCourse grant. */
export async function userHasFullCourseAccess(user: AuthUser, courseId: number): Promise<boolean> {
  if (user.role === "ADMIN") return true;

  const now = new Date();
  const grant = await prisma.userCourse.findFirst({
    where: {
      userId: user.id,
      courseId,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true },
  });
  return !!grant;
}

/** @deprecated use userHasFullCourseAccess */
export const userHasCourseAccess = userHasFullCourseAccess;

export async function getFirstSectionId(courseId: number): Promise<number | null> {
  const section = await prisma.section.findFirst({
    where: { courseId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  return section?.id ?? null;
}

/** Free preview tab ids: first topic of every module (section) in the course. */
export async function getFreePreviewTabIds(courseId: number): Promise<Set<number>> {
  const sections = await prisma.section.findMany({
    where: { courseId },
    select: {
      tabs: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        take: 1,
        select: { id: true },
      },
    },
  });
  const ids = new Set<number>();
  for (const s of sections) {
    const tabId = s.tabs[0]?.id;
    if (tabId != null) ids.add(tabId);
  }
  return ids;
}

/** Map sectionId → free preview tabId for a course. */
export async function getFreePreviewBySection(courseId: number): Promise<Map<number, number>> {
  const sections = await prisma.section.findMany({
    where: { courseId },
    select: {
      id: true,
      tabs: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        take: 1,
        select: { id: true },
      },
    },
  });
  const map = new Map<number, number>();
  for (const s of sections) {
    const tabId = s.tabs[0]?.id;
    if (tabId != null) map.set(s.id, tabId);
  }
  return map;
}

/** @deprecated use getFreePreviewTabIds — kept for callers expecting a single tab */
export async function getFirstFreeTab(
  courseId: number
): Promise<{ tabId: number; sectionId: number } | null> {
  const section = await prisma.section.findFirst({
    where: { courseId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      tabs: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        take: 1,
        select: { id: true },
      },
    },
  });
  const tabId = section?.tabs[0]?.id;
  if (!section || tabId == null) return null;
  return { tabId, sectionId: section.id };
}

export async function getFirstFreeTabId(courseId: number): Promise<number | null> {
  const free = await getFirstFreeTab(courseId);
  return free?.tabId ?? null;
}

export async function userHasSectionGrant(userId: number, sectionId: number): Promise<boolean> {
  const now = new Date();
  const grant = await prisma.userSectionGrant.findFirst({
    where: {
      userId,
      sectionId,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true },
  });
  return !!grant;
}

/** Full module unlock: course pack / admin or bought module. Free preview does not unlock the whole module. */
export async function userCanAccessSection(
  user: AuthUser,
  courseId: number,
  sectionId: number
): Promise<boolean> {
  if (await userHasFullCourseAccess(user, courseId)) return true;
  return userHasSectionGrant(user.id, sectionId);
}

/** Guest / free preview: only the first topic of the module. */
export async function isFreePreviewTab(tabId: number): Promise<boolean> {
  const tab = await prisma.tab.findUnique({
    where: { id: tabId },
    select: { id: true, sectionId: true },
  });
  if (!tab) return false;
  const firstInModule = await prisma.tab.findFirst({
    where: { sectionId: tab.sectionId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  return firstInModule?.id === tab.id;
}

/** Free tier: first topic of each module; paid module grant; or course pack / admin. */
export async function userCanAccessTab(user: AuthUser, tabId: number): Promise<boolean> {
  const tab = await prisma.tab.findUnique({
    where: { id: tabId },
    select: { id: true, sectionId: true, section: { select: { courseId: true } } },
  });
  if (!tab) return false;
  if (await userCanAccessSection(user, tab.section.courseId, tab.sectionId)) return true;
  return isFreePreviewTab(tabId);
}

/** Access check for optional auth (guests get free first topic only). */
export async function canAccessTab(user: AuthUser | undefined, tabId: number): Promise<boolean> {
  if (!user) return isFreePreviewTab(tabId);
  return userCanAccessTab(user, tabId);
}

/** Active section grant ids for a user (optionally filtered by course). */
export async function getActiveSectionGrantIds(
  userId: number,
  courseId?: number
): Promise<Set<number>> {
  const now = new Date();
  const grants = await prisma.userSectionGrant.findMany({
    where: {
      userId,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      ...(courseId ? { section: { courseId } } : {}),
    },
    select: { sectionId: true },
  });
  return new Set(grants.map((g) => g.sectionId));
}
