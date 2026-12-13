import { Router, Request, Response } from "express";
import path from "path";
import { prisma } from "../db";
import { authMiddleware, editorMiddleware } from "../middleware/auth";
import {
  applySortOrders,
  canEditContent,
  canEditCourse,
  canEditSection,
  canEditTab,
  getCourseForEditor,
  isAdmin,
} from "../editorAccess";
import { createUploadMiddleware, listUploadedFiles, uploadJson } from "../uploadFiles";

const router = Router();
router.use(authMiddleware, editorMiddleware);

const upload = createUploadMiddleware();

// === COURSES (tester: only courses with granted sections) ===

router.get("/courses", async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    if (isAdmin(user)) {
      const courses = await prisma.course.findMany({
        orderBy: [{ studyYear: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          subject: true,
          studyYear: true,
          isPublished: true,
        },
      });
      return res.json({ courses });
    }

    const accesses = await prisma.userTabAccess.findMany({
      where: { userId: user.id },
      include: {
        tab: {
          select: {
            section: {
              select: {
                course: {
                  select: {
                    id: true,
                    title: true,
                    slug: true,
                    subject: true,
                    studyYear: true,
                    isPublished: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const byId = new Map<number, (typeof accesses)[0]["tab"]["section"]["course"]>();
    for (const a of accesses) {
      byId.set(a.tab.section.course.id, a.tab.section.course);
    }
    res.json({ courses: Array.from(byId.values()) });
  } catch (err) {
    console.error("Editor list courses error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/courses/:id", async (req: Request, res: Response) => {
  try {
    const courseId = parseInt(req.params.id);
    const course = await getCourseForEditor(req.user!, courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });
    res.json(course);
  } catch (err) {
    console.error("Editor get course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === SECTIONS ===

router.post("/courses/:courseId/sections", async (req: Request, res: Response) => {
  try {
    if (!isAdmin(req.user!)) {
      return res.status(403).json({ error: "Only admin can create sections" });
    }
    const courseId = parseInt(req.params.courseId);
    const { title, sortOrder, price } = req.body;
    const section = await prisma.section.create({
      data: {
        courseId,
        title,
        sortOrder: sortOrder ?? 0,
        price: typeof price === "number" ? Math.max(0, Math.round(price)) : 0,
      },
    });
    const { syncCoursePackagePrice } = await import("../pricing");
    await syncCoursePackagePrice(courseId);
    res.json(section);
  } catch (err) {
    console.error("Editor create section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/sections/:id", async (req: Request, res: Response) => {
  try {
    const sectionId = parseInt(req.params.id);
    if (!(await canEditSection(req.user!, sectionId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { title, sortOrder, price } = req.body;
    const priceUpdate =
      isAdmin(req.user!) && price !== undefined
        ? { price: Math.max(0, Math.round(Number(price) || 0)) }
        : {};
    const section = await prisma.section.update({
      where: { id: sectionId },
      data: {
        ...(title !== undefined && { title }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...priceUpdate,
      },
    });
    if (priceUpdate.price !== undefined) {
      const { syncCoursePackagePriceBySectionId } = await import("../pricing");
      await syncCoursePackagePriceBySectionId(sectionId);
    }
    res.json(section);
  } catch (err) {
    console.error("Editor update section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/sections/:id", async (req: Request, res: Response) => {
  try {
    if (!isAdmin(req.user!)) {
      return res.status(403).json({ error: "Only admin can delete sections" });
    }
    const sectionId = parseInt(req.params.id);
    const existing = await prisma.section.findUnique({
      where: { id: sectionId },
      select: { courseId: true },
    });
    await prisma.section.delete({ where: { id: sectionId } });
    if (existing) {
      const { syncCoursePackagePrice } = await import("../pricing");
      await syncCoursePackagePrice(existing.courseId);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Editor delete section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/courses/:courseId/sections/reorder", async (req: Request, res: Response) => {
  try {
    const courseId = parseInt(req.params.courseId);
    if (!(await canEditCourse(req.user!, courseId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    if (!isAdmin(req.user!)) {
      return res.status(403).json({ error: "Only admin can reorder sections" });
    }
    const { order } = req.body as { order?: number[] };
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ error: "order array required" });
    }
    const sections = await prisma.section.findMany({
      where: { courseId },
      select: { id: true },
    });
    const validIds = new Set(sections.map((s) => s.id));
    if (order.length !== sections.length || order.some((id) => !validIds.has(id))) {
      return res.status(400).json({ error: "Invalid section order" });
    }
    await applySortOrders(order, "section");
    res.json({ ok: true });
  } catch (err) {
    console.error("Editor reorder sections error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === TABS ===

router.post("/sections/:sectionId/tabs", async (req: Request, res: Response) => {
  try {
    const sectionId = parseInt(req.params.sectionId);
    if (!(await canEditSection(req.user!, sectionId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { title, sortOrder, exercises } = req.body;
    const tab = await prisma.tab.create({
      data: {
        sectionId,
        title,
        sortOrder: sortOrder ?? 0,
        exercises: exercises ?? undefined,
      },
    });
    if (!isAdmin(req.user!) && req.user!.role === "TESTER") {
      await prisma.userTabAccess.create({
        data: { userId: req.user!.id, tabId: tab.id, grantedBy: req.user!.id },
      });
    }
    res.json(tab);
  } catch (err) {
    console.error("Editor create tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/tabs/:id", async (req: Request, res: Response) => {
  try {
    const tabId = parseInt(req.params.id);
    if (!(await canEditTab(req.user!, tabId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { title, sortOrder, exercises } = req.body;
    const tab = await prisma.tab.update({
      where: { id: tabId },
      data: {
        ...(title !== undefined && { title }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(exercises !== undefined && { exercises }),
      },
    });
    res.json(tab);
  } catch (err) {
    console.error("Editor update tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/tabs/:id", async (req: Request, res: Response) => {
  try {
    const tabId = parseInt(req.params.id);
    if (!(await canEditTab(req.user!, tabId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    await prisma.tab.delete({ where: { id: tabId } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Editor delete tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/sections/:sectionId/tabs/reorder", async (req: Request, res: Response) => {
  try {
    const sectionId = parseInt(req.params.sectionId);
    if (!(await canEditSection(req.user!, sectionId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { order } = req.body as { order?: number[] };
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ error: "order array required" });
    }
    const tabs = await prisma.tab.findMany({
      where: { sectionId },
      select: { id: true },
    });
    const validIds = new Set(tabs.map((t) => t.id));
    if (order.length !== tabs.length || order.some((id) => !validIds.has(id))) {
      return res.status(400).json({ error: "Invalid tab order" });
    }
    await applySortOrders(order, "tab");
    res.json({ ok: true });
  } catch (err) {
    console.error("Editor reorder tabs error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tabs/:id/move", async (req: Request, res: Response) => {
  try {
    const tabId = parseInt(req.params.id);
    const { sectionId: targetSectionId, index } = req.body as {
      sectionId?: number;
      index?: number;
    };
    if (!targetSectionId) {
      return res.status(400).json({ error: "sectionId required" });
    }

    const tab = await prisma.tab.findUnique({
      where: { id: tabId },
      select: { id: true, sectionId: true },
    });
    if (!tab) return res.status(404).json({ error: "Tab not found" });

    if (!(await canEditTab(req.user!, tabId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    if (!(await canEditSection(req.user!, targetSectionId))) {
      return res.status(403).json({ error: "Access denied to target section" });
    }

    const sourceSectionId = tab.sectionId;
    if (sourceSectionId === targetSectionId) {
      return res.status(400).json({ error: "Tab is already in this section" });
    }

    const targetTabs = await prisma.tab.findMany({
      where: { sectionId: targetSectionId },
      orderBy: { sortOrder: "asc" },
      select: { id: true },
    });
    const insertAt = Math.min(
      Math.max(0, index ?? targetTabs.length),
      targetTabs.length
    );

    await prisma.tab.update({
      where: { id: tabId },
      data: { sectionId: targetSectionId, sortOrder: insertAt },
    });

    const newTargetOrder = [...targetTabs.map((t) => t.id)];
    newTargetOrder.splice(insertAt, 0, tabId);
    await applySortOrders(newTargetOrder, "tab");

    const sourceTabs = await prisma.tab.findMany({
      where: { sectionId: sourceSectionId },
      orderBy: { sortOrder: "asc" },
      select: { id: true },
    });
    await applySortOrders(
      sourceTabs.map((t) => t.id),
      "tab"
    );

    const updated = await prisma.tab.findUnique({ where: { id: tabId } });
    res.json(updated);
  } catch (err) {
    console.error("Editor move tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === CONTENT ===

router.post("/tabs/:tabId/content", async (req: Request, res: Response) => {
  try {
    const tabId = parseInt(req.params.tabId);
    if (!(await canEditTab(req.user!, tabId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { title, type, data, sortOrder } = req.body;
    const content = await prisma.content.create({
      data: {
        tabId,
        title: title || null,
        type,
        data,
        sortOrder: sortOrder ?? 0,
      },
    });
    res.json(content);
  } catch (err) {
    console.error("Editor create content error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/content/:id", async (req: Request, res: Response) => {
  try {
    const contentId = parseInt(req.params.id);
    if (!(await canEditContent(req.user!, contentId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { title, type, data, sortOrder } = req.body;
    const content = await prisma.content.update({
      where: { id: contentId },
      data: {
        ...(title !== undefined && { title }),
        ...(type !== undefined && { type }),
        ...(data !== undefined && { data }),
        ...(sortOrder !== undefined && { sortOrder }),
      },
    });
    res.json(content);
  } catch (err) {
    console.error("Editor update content error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/content/:id", async (req: Request, res: Response) => {
  try {
    const contentId = parseInt(req.params.id);
    if (!(await canEditContent(req.user!, contentId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    await prisma.content.delete({ where: { id: contentId } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Editor delete content error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tabs/:tabId/content/reorder", async (req: Request, res: Response) => {
  try {
    const tabId = parseInt(req.params.tabId);
    if (!(await canEditTab(req.user!, tabId))) {
      return res.status(403).json({ error: "Access denied" });
    }
    const { order } = req.body as { order?: number[] };
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ error: "order array required" });
    }
    const contents = await prisma.content.findMany({
      where: { tabId },
      select: { id: true },
    });
    const validIds = new Set(contents.map((c) => c.id));
    if (order.length !== contents.length || order.some((id) => !validIds.has(id))) {
      return res.status(400).json({ error: "Invalid content order" });
    }
    await applySortOrders(order, "content");
    res.json({ ok: true });
  } catch (err) {
    console.error("Editor reorder content error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === FILE UPLOAD ===

router.get("/uploads", (_req: Request, res: Response) => {
  res.json(listUploadedFiles());
});

router.post("/upload", upload.single("file"), (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }
  res.json(uploadJson(req.file));
});

export default router;
