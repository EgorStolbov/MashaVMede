import { Router, Request, Response } from "express";
import { prisma } from "../db";
import { authMiddleware } from "../middleware/auth";
import {
  userHasFullCourseAccess,
  userCanAccessTab,
  getFreePreviewTabIds,
  getActiveSectionGrantIds,
} from "../access";

const router = Router();
router.use(authMiddleware);

async function courseIdForTab(tabId: number): Promise<number | null> {
  const tab = await prisma.tab.findUnique({
    where: { id: tabId },
    include: { section: { select: { courseId: true } } },
  });
  return tab?.section.courseId ?? null;
}

async function courseIdForContent(contentId: number): Promise<number | null> {
  const content = await prisma.content.findUnique({
    where: { id: contentId },
    include: { tab: { include: { section: { select: { courseId: true } } } } },
  });
  return content?.tab.section.courseId ?? null;
}

async function accessibleTabIds(userId: number, courseId: number, fullAccess: boolean): Promise<number[]> {
  if (fullAccess) {
    const tabs = await prisma.tab.findMany({
      where: { section: { courseId } },
      select: { id: true },
    });
    return tabs.map((t) => t.id);
  }
  const granted = await getActiveSectionGrantIds(userId, courseId);
  const freeIds = await getFreePreviewTabIds(courseId);
  const or: Array<{ sectionId?: { in: number[] }; id?: { in: number[] } }> = [];
  if (granted.size) or.push({ sectionId: { in: Array.from(granted) } });
  if (freeIds.size) or.push({ id: { in: Array.from(freeIds) } });
  if (!or.length) return [];
  const tabs = await prisma.tab.findMany({
    where: {
      section: { courseId },
      OR: or,
    },
    select: { id: true },
  });
  return tabs.map((t) => t.id);
}

router.post("/viewed", async (req: Request, res: Response) => {
  try {
    const tabId = parseInt(req.body.tabId, 10);
    if (!Number.isFinite(tabId)) return res.status(400).json({ error: "tabId required" });

    const courseId = await courseIdForTab(tabId);
    if (!courseId) return res.status(404).json({ error: "Tab not found" });

    if (!(await userCanAccessTab(req.user!, tabId))) {
      return res.status(403).json({ error: "Нет доступа к этому материалу" });
    }

    const existing = await prisma.userProgress.findFirst({
      where: { userId: req.user!.id, tabId, type: "viewed" },
    });

    if (existing) {
      return res.json({ ok: true });
    }

    await prisma.userProgress.create({
      data: { userId: req.user!.id, tabId, type: "viewed" },
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("progress/viewed error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/quiz", async (req: Request, res: Response) => {
  try {
    const contentId = parseInt(req.body.contentId, 10);
    const { type, score, total } = req.body;
    if (!Number.isFinite(contentId) || !type) {
      return res.status(400).json({ error: "contentId and type required" });
    }

    const content = await prisma.content.findUnique({
      where: { id: contentId },
      select: { tabId: true },
    });
    if (!content) return res.status(404).json({ error: "Content not found" });

    if (!(await userCanAccessTab(req.user!, content.tabId))) {
      return res.status(403).json({ error: "Нет доступа к этому материалу" });
    }

    const existing = await prisma.userProgress.findFirst({
      where: { userId: req.user!.id, contentId, type },
    });

    if (existing) {
      if (score !== undefined && total !== undefined) {
        await prisma.userProgress.update({
          where: { id: existing.id },
          data: { score, total },
        });
      }
      return res.json({ ok: true });
    }

    await prisma.userProgress.create({
      data: { userId: req.user!.id, contentId, type, score, total },
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("progress/quiz error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/course/:courseId", async (req: Request, res: Response) => {
  try {
    const courseId = parseInt(req.params.courseId, 10);
    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ error: "Invalid course id" });
    }

    const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course) return res.status(404).json({ error: "Course not found" });

    const fullAccess = await userHasFullCourseAccess(req.user!, courseId);
    const tabIds = await accessibleTabIds(req.user!.id, courseId, fullAccess);

    const quizContents = await prisma.content.findMany({
      where: { tabId: { in: tabIds }, type: { in: ["quiz", "fill"] } },
      select: { id: true, type: true },
    });
    const contentIds = quizContents.map((c) => c.id);

    const progress = await prisma.userProgress.findMany({
      where: {
        userId: req.user!.id,
        OR: [
          { tabId: { in: tabIds }, type: "viewed" },
          { contentId: { in: contentIds }, type: { in: ["quiz", "fill"] } },
        ],
      },
    });

    const viewedTabIds = progress
      .filter((p) => p.type === "viewed" && p.tabId != null)
      .map((p) => p.tabId as number);
    const completedQuizzes = progress
      .filter((p) => p.type === "quiz" || p.type === "fill")
      .map((p) => ({
        contentId: p.contentId,
        type: p.type,
        score: p.score,
        total: p.total,
      }));

    res.json({
      totalTabs: tabIds.length,
      viewedTabs: viewedTabIds.length,
      viewedTabIds,
      totalQuizzes: contentIds.length,
      completedQuizzes: completedQuizzes.length,
      quizResults: completedQuizzes,
      fullAccess,
    });
  } catch (err) {
    console.error("progress/course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/my", async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const isAdmin = req.user!.role === "ADMIN";

    const courses = await prisma.course.findMany({
      where: { isPublished: true, showInCatalog: true },
      select: {
        id: true,
        title: true,
        slug: true,
        subject: true,
        sections: {
          orderBy: { sortOrder: "asc" },
          select: { id: true, tabs: { select: { id: true } } },
        },
      },
    });

    const grants = isAdmin
      ? null
      : await prisma.userCourse.findMany({
          where: {
            userId: req.user!.id,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { courseId: true },
        });
    const grantedIds = new Set(grants?.map((g) => g.courseId) ?? []);

    const result = await Promise.all(
      courses.map(async (course) => {
        const fullAccess = isAdmin || grantedIds.has(course.id);
        const tabIds = await accessibleTabIds(req.user!.id, course.id, fullAccess);

        const viewedCount = tabIds.length
          ? await prisma.userProgress.count({
              where: { userId: req.user!.id, tabId: { in: tabIds }, type: "viewed" },
            })
          : 0;

        const quizContents = tabIds.length
          ? await prisma.content.findMany({
              where: { tabId: { in: tabIds }, type: { in: ["quiz", "fill"] } },
              select: { id: true },
            })
          : [];
        const quizContentIds = quizContents.map((c) => c.id);

        const completedCount = quizContentIds.length
          ? await prisma.userProgress.count({
              where: {
                userId: req.user!.id,
                type: { in: ["quiz", "fill"] },
                contentId: { in: quizContentIds },
              },
            })
          : 0;

        return {
          courseId: course.id,
          title: course.title,
          slug: course.slug,
          subject: course.subject,
          totalTabs: tabIds.length,
          viewedTabs: viewedCount,
          totalQuizzes: quizContentIds.length,
          completedQuizzes: completedCount,
          fullAccess,
        };
      })
    );

    res.json(result);
  } catch (err) {
    console.error("progress/my error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
