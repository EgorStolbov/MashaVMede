import { Router, Request, Response } from "express";
import { prisma } from "../db";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/auth";
import {
  userHasFullCourseAccess,
  canAccessTab,
  getFreePreviewBySection,
  getActiveSectionGrantIds,
} from "../access";
import { packagePriceFromModulesSum } from "../pricing";

const router = Router();

router.get("/subjects", optionalAuthMiddleware, async (_req: Request, res: Response) => {
  try {
    const subjects = await prisma.subject.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    res.json(subjects);
  } catch (err) {
    console.error("List subjects error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Modules (= sections) for a subject slug, optional studyYear filter. */
router.get("/subjects/:slug/modules", optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const subjectSlug = req.params.slug;
    const studyYearRaw = req.query.studyYear;
    const studyYear =
      studyYearRaw !== undefined && studyYearRaw !== ""
        ? parseInt(String(studyYearRaw), 10)
        : undefined;
    const isAdmin = req.user?.role === "ADMIN";

    const subject = await prisma.subject.findUnique({ where: { slug: subjectSlug } });
    if (!subject) {
      return res.status(404).json({ error: "Предмет не найден" });
    }

    const courses = await prisma.course.findMany({
      where: {
        subject: subjectSlug,
        showInCatalog: true,
        ...(Number.isFinite(studyYear as number) ? { studyYear: studyYear as number } : {}),
        ...(isAdmin ? {} : { isPublished: true }),
      },
      select: {
        id: true,
        slug: true,
        title: true,
        studyYear: true,
        price: true,
        accessDurationDays: true,
        isPublished: true,
        sections: {
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          select: {
            id: true,
            title: true,
            sortOrder: true,
            price: true,
            _count: { select: { tabs: true } },
          },
        },
      },
      orderBy: [{ studyYear: "asc" }, { title: "asc" }],
    });

    const now = new Date();
    const sectionExpires = new Map<number, Date | null>();
    const courseExpires = new Map<number, Date | null>();
    let grantedSectionIds = new Set<number>();

    if (req.user) {
      grantedSectionIds = await getActiveSectionGrantIds(req.user.id);
      const sectionGrants = await prisma.userSectionGrant.findMany({
        where: {
          userId: req.user.id,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { sectionId: true, expiresAt: true },
      });
      for (const g of sectionGrants) {
        sectionExpires.set(g.sectionId, g.expiresAt);
      }
      const courseGrants = await prisma.userCourse.findMany({
        where: {
          userId: req.user.id,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { courseId: true, expiresAt: true },
      });
      for (const g of courseGrants) {
        courseExpires.set(g.courseId, g.expiresAt);
      }
    }

    const modules: any[] = [];

    for (const course of courses) {
      const fullAccess = req.user
        ? await userHasFullCourseAccess(req.user, course.id)
        : false;
      const freeBySection = await getFreePreviewBySection(course.id);
      for (const section of course.sections) {
        const hasAccess = fullAccess || grantedSectionIds.has(section.id);
        const freeTabId = freeBySection.get(section.id) ?? null;
        const hasFreePreview = freeTabId != null;
        const accessExpiresAt = fullAccess
          ? courseExpires.get(course.id) ?? null
          : hasAccess
            ? sectionExpires.get(section.id) ?? null
            : null;
        modules.push({
          id: section.id,
          title: section.title,
          sortOrder: section.sortOrder,
          price: section.price,
          tabCount: section._count.tabs,
          isFirstFree: hasFreePreview,
          hasFreePreview,
          freeTabId,
          hasAccess,
          fullCourseAccess: fullAccess,
          accessExpiresAt,
          course: {
            id: course.id,
            slug: course.slug,
            title: course.title,
            studyYear: course.studyYear,
            // Package = sum of module year prices with 10% pack discount.
            price: (() => {
              const sum = course.sections.reduce((s, sec) => s + (sec.price || 0), 0);
              return sum > 0 ? packagePriceFromModulesSum(sum) : course.price;
            })(),
            accessDurationDays: course.accessDurationDays,
            isPublished: course.isPublished,
            moduleCount: course.sections.length,
          },
        });
      }
    }

    res.json({
      subject,
      modules,
    });
  } catch (err) {
    console.error("Subject modules error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/", optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user?.role === "ADMIN";
    const courses = await prisma.course.findMany({
      where: {
        showInCatalog: true,
        ...(isAdmin ? {} : { isPublished: true }),
      },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        subject: true,
        studyYear: true,
        price: true,
        accessDurationDays: true,
        imageUrl: true,
        isPublished: true,
        showInCatalog: true,
        _count: { select: { sections: true } },
        sections: { select: { price: true } },
      },
      orderBy: [{ studyYear: "asc" }, { createdAt: "asc" }],
    });

    const withModulePrices = courses.map((c) => {
      const prices = c.sections.map((s) => s.price || 0).filter((p) => p > 0);
      const modulePriceSum = prices.reduce((a, b) => a + b, 0);
      const modulePriceMin = prices.length ? Math.min(...prices) : 0;
      const { sections: _sections, ...rest } = c;
      return {
        ...rest,
        // Package year price = module sum with 10% pack discount.
        price: modulePriceSum > 0 ? packagePriceFromModulesSum(modulePriceSum) : rest.price,
        modulePriceSum,
        modulePriceMin,
      };
    });

    if (!req.user) {
      return res.json(
        withModulePrices.map((c) => ({
          ...c,
          fullAccess: false,
          partialAccess: false,
          accessExpiresAt: null as string | null,
        }))
      );
    }

    const now = new Date();
    const courseIds = withModulePrices.map((c) => c.id);
    const fullGrants = await prisma.userCourse.findMany({
      where: {
        userId: req.user.id,
        courseId: { in: courseIds },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { courseId: true, expiresAt: true },
    });
    const fullByCourse = new Map(fullGrants.map((g) => [g.courseId, g.expiresAt]));

    const sectionGrants = await prisma.userSectionGrant.findMany({
      where: {
        userId: req.user.id,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        section: { courseId: { in: courseIds } },
      },
      select: { section: { select: { courseId: true } } },
    });
    const partialCourseIds = new Set(sectionGrants.map((g) => g.section.courseId));

    res.json(
      withModulePrices.map((c) => {
        const full = isAdmin || fullByCourse.has(c.id);
        const expiresAt = fullByCourse.get(c.id) ?? null;
        return {
          ...c,
          fullAccess: full,
          partialAccess: !full && partialCourseIds.has(c.id),
          accessExpiresAt: expiresAt ? expiresAt.toISOString() : null,
        };
      })
    );
  } catch (err) {
    console.error("List courses error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/my", authMiddleware, async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const access = await prisma.userCourse.findMany({
      where: {
        userId: req.user!.id,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        course: { isPublished: true },
      },
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            description: true,
            subject: true,
            studyYear: true,
            imageUrl: true,
            _count: { select: { sections: true } },
          },
        },
      },
    });
    res.json(
      access.map((a) => ({
        ...a.course,
        grantedAt: a.grantedAt,
        expiresAt: a.expiresAt,
        hasAccess: true,
        fullAccess: true,
      }))
    );
  } catch (err) {
    console.error("My courses error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:slug", optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const course = await prisma.course.findUnique({
      where: { slug: req.params.slug },
      include: {
        sections: {
          orderBy: { sortOrder: "asc" },
          include: {
            tabs: {
              orderBy: { sortOrder: "asc" },
              select: { id: true, title: true, sortOrder: true },
            },
          },
        },
      },
    });

    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    const isAdmin = req.user?.role === "ADMIN";
    if (!course.isPublished && !isAdmin) {
      return res.status(404).json({ error: "Course not found" });
    }

    const fullAccess = req.user
      ? await userHasFullCourseAccess(req.user, course.id)
      : false;
    const freeBySection = await getFreePreviewBySection(course.id);
    const grantedSectionIds =
      fullAccess || !req.user
        ? new Set<number>()
        : await getActiveSectionGrantIds(req.user.id, course.id);

    const now = new Date();
    let accessExpiresAt: Date | null = null;
    const sectionExpiresAt: Record<number, string | null> = {};

    if (req.user && req.user.role !== "ADMIN") {
      if (fullAccess) {
        const grant = await prisma.userCourse.findFirst({
          where: {
            userId: req.user.id,
            courseId: course.id,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { expiresAt: true },
        });
        accessExpiresAt = grant?.expiresAt ?? null;
      } else if (grantedSectionIds.size) {
        const grants = await prisma.userSectionGrant.findMany({
          where: {
            userId: req.user.id,
            sectionId: { in: Array.from(grantedSectionIds) },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { sectionId: true, expiresAt: true },
        });
        for (const g of grants) {
          sectionExpiresAt[g.sectionId] = g.expiresAt ? g.expiresAt.toISOString() : null;
        }
      }
    }

    const freeTabIds = Array.from(freeBySection.values());
    const sections = course.sections.map((s) => {
      const sectionAccess = fullAccess || grantedSectionIds.has(s.id);
      const freeTabId = freeBySection.get(s.id) ?? null;
      return {
        ...s,
        hasAccess: sectionAccess,
        hasFreePreview: freeTabId != null,
        isFirstFree: freeTabId != null,
        freeTabId,
        accessExpiresAt: fullAccess
          ? accessExpiresAt
          : sectionExpiresAt[s.id] !== undefined
            ? sectionExpiresAt[s.id]
            : null,
        tabs: s.tabs.map((t) => {
          const isFreePreview = freeTabId != null && t.id === freeTabId;
          return {
            ...t,
            hasAccess: sectionAccess || isFreePreview,
            isFreePreview,
          };
        }),
      };
    });

    const modulePriceSum = course.sections.reduce((sum, s) => sum + (s.price || 0), 0);

    res.json({
      ...course,
      price: modulePriceSum > 0 ? packagePriceFromModulesSum(modulePriceSum) : course.price,
      modulePriceSum,
      sections,
      fullAccess,
      firstSectionId: course.sections[0]?.id ?? null,
      firstFreeTabId: freeTabIds[0] ?? null,
      freeTabIds,
      accessExpiresAt,
      grantedSectionIds: Array.from(grantedSectionIds),
    });
  } catch (err) {
    console.error("Get course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#\d+;/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    // leftover CSS fragments if any slipped through
    .replace(/\{[^}]*\}/g, " ")
    .replace(/[.#]?[a-zA-Z_-]+\s*\{/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Keys that hold visible learning text (never css/js/styles). */
const TEXT_KEYS = new Set([
  "html",
  "text",
  "content",
  "question",
  "answer",
  "explanation",
  "title",
  "label",
  "name",
  "desc",
  "description",
  "prompt",
  "hint",
  "body",
  "caption",
  "subtitle",
  "option",
  "options",
  "items",
  "left",
  "right",
  "date",
  "year",
  "steps",
  "children",
  "_children",
]);

const SKIP_KEYS = new Set([
  "css",
  "js",
  "javascript",
  "style",
  "styles",
  "className",
  "class",
  "src",
  "href",
  "url",
  "imageUrl",
  "image",
  "icon",
  "color",
  "correctIndex",
  "correct",
  "type",
  "id",
  "sortOrder",
]);

function looksLikeCodeOrCss(s: string): boolean {
  const t = s.trim();
  if (!t) return true;
  if (/^\s*[.#@*][\w-]*\s*\{/.test(t)) return true;
  if (/[{};]\s*[a-z-]+\s*:/.test(t) && t.includes("{")) return true;
  if (/^(function|const|let|var|import|export)\b/.test(t)) return true;
  if (/<\/?[a-z][\s\S]*>/i.test(t) && t.length > 20 && !/[а-яёА-ЯЁ]/.test(stripHtml(t).slice(0, 80))) {
    // markup-heavy with little visible text after strip — still strip, don't skip entirely
  }
  return false;
}

function extractSearchableText(value: unknown, depth = 0, keyHint = ""): string {
  if (value == null || depth > 10) return "";

  if (typeof value === "string") {
    if (SKIP_KEYS.has(keyHint)) return "";
    if (keyHint === "css" || keyHint === "js" || keyHint === "javascript") return "";
    if (looksLikeCodeOrCss(value) && keyHint !== "html" && keyHint !== "text" && keyHint !== "content") {
      return "";
    }
    return stripHtml(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return "";
  }

  if (Array.isArray(value)) {
    return value
      .map((v) => extractSearchableText(v, depth + 1, keyHint))
      .filter(Boolean)
      .join(" ");
  }

  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const parts: string[] = [];

    // Prefer known text fields when present
    let usedKnown = false;
    for (const key of Object.keys(obj)) {
      if (SKIP_KEYS.has(key)) continue;
      if (!TEXT_KEYS.has(key) && !Array.isArray(obj[key]) && typeof obj[key] !== "object") {
        continue;
      }
      if (TEXT_KEYS.has(key) || Array.isArray(obj[key]) || (typeof obj[key] === "object" && obj[key] !== null)) {
        const chunk = extractSearchableText(obj[key], depth + 1, key);
        if (chunk) {
          parts.push(chunk);
          usedKnown = true;
        }
      }
    }

    // Fallback: only string fields that aren't skipped (for simple quiz objects)
    if (!usedKnown) {
      for (const [key, val] of Object.entries(obj)) {
        if (SKIP_KEYS.has(key)) continue;
        if (typeof val === "string") {
          const chunk = extractSearchableText(val, depth + 1, key);
          if (chunk) parts.push(chunk);
        } else if (Array.isArray(val) || (typeof val === "object" && val !== null)) {
          const chunk = extractSearchableText(val, depth + 1, key);
          if (chunk) parts.push(chunk);
        }
      }
    }

    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  return "";
}

function makeSnippet(text: string, query: string, radius = 60): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();
  const q = query.toLowerCase();
  const idx = lower.indexOf(q);
  if (idx < 0) {
    return clean.slice(0, radius * 2) + (clean.length > radius * 2 ? "…" : "");
  }
  const start = Math.max(0, idx - radius);
  const end = Math.min(clean.length, idx + q.length + radius);
  return (start > 0 ? "…" : "") + clean.slice(start, end) + (end < clean.length ? "…" : "");
}

/** Same paragraph grouping as CourseView frontend. */
function paragraphIndexForContents(
  contents: { id: number; title: string | null }[],
  contentId: number
): { paragraphIndex: number; paragraphTitle: string } {
  const grouped: { title: string | null; ids: number[] }[] = [];
  for (const item of contents) {
    if (!item.title) {
      grouped.push({ title: null, ids: [item.id] });
      continue;
    }
    const existing = grouped.find((g) => g.title === item.title);
    if (existing) existing.ids.push(item.id);
    else grouped.push({ title: item.title, ids: [item.id] });
  }
  for (let i = 0; i < grouped.length; i++) {
    if (grouped[i].ids.includes(contentId)) {
      return {
        paragraphIndex: i,
        paragraphTitle: grouped[i].title || `Параграф ${i + 1}`,
      };
    }
  }
  return { paragraphIndex: 0, paragraphTitle: "Параграф 1" };
}

router.get("/:slug/search", optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) {
      return res.json({ results: [] });
    }
    if (q.length > 100) {
      return res.status(400).json({ error: "Слишком длинный запрос" });
    }

    const course = await prisma.course.findUnique({
      where: { slug: req.params.slug },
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

    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }
    const isAdmin = req.user?.role === "ADMIN";
    if (!course.isPublished && !isAdmin) {
      return res.status(404).json({ error: "Course not found" });
    }

    const fullAccess = req.user
      ? await userHasFullCourseAccess(req.user, course.id)
      : false;
    const freeBySection = fullAccess ? new Map<number, number>() : await getFreePreviewBySection(course.id);
    const freeTabIds = new Set(freeBySection.values());
    const grantedSectionIds =
      fullAccess || !req.user
        ? new Set<number>()
        : await getActiveSectionGrantIds(req.user.id, course.id);
    const qLower = q.toLowerCase();
    const results: {
      sectionId: number;
      sectionTitle: string;
      tabId: number;
      tabTitle: string;
      paragraphIndex: number;
      paragraphTitle: string;
      contentId: number | null;
      snippet: string;
    }[] = [];

    const canSeeTab = (sectionId: number, tabId: number) =>
      fullAccess ||
      grantedSectionIds.has(sectionId) ||
      freeTabIds.has(tabId);

    for (const section of course.sections) {
      if (section.title.toLowerCase().includes(qLower)) {
        const firstTab = section.tabs[0];
        if (firstTab && canSeeTab(section.id, firstTab.id)) {
          results.push({
            sectionId: section.id,
            sectionTitle: section.title,
            tabId: firstTab.id,
            tabTitle: firstTab.title,
            paragraphIndex: 0,
            paragraphTitle: section.title,
            contentId: null,
            snippet: section.title,
          });
        }
      }

      for (const tab of section.tabs) {
        if (!canSeeTab(section.id, tab.id)) continue;

        if (tab.title.toLowerCase().includes(qLower)) {
          results.push({
            sectionId: section.id,
            sectionTitle: section.title,
            tabId: tab.id,
            tabTitle: tab.title,
            paragraphIndex: 0,
            paragraphTitle: tab.title,
            contentId: null,
            snippet: tab.title,
          });
        }

        for (const content of tab.contents) {
          const titleText = content.title || "";
          const bodyText = extractSearchableText(content.data);
          const haystack = `${titleText} ${bodyText}`.replace(/\s+/g, " ").trim();
          if (!haystack.toLowerCase().includes(qLower)) continue;

          const { paragraphIndex, paragraphTitle } = paragraphIndexForContents(
            tab.contents,
            content.id
          );

          // One hit per paragraph (avoid duplicates from grouped contents)
          const already = results.some(
            (r) =>
              r.tabId === tab.id &&
              r.paragraphIndex === paragraphIndex &&
              r.contentId != null
          );
          if (already) continue;

          results.push({
            sectionId: section.id,
            sectionTitle: section.title,
            tabId: tab.id,
            tabTitle: tab.title,
            paragraphIndex,
            paragraphTitle: titleText || paragraphTitle,
            contentId: content.id,
            snippet: makeSnippet(haystack, q),
          });

          if (results.length >= 40) break;
        }
        if (results.length >= 40) break;
      }
      if (results.length >= 40) break;
    }

    res.json({ results });
  } catch (err) {
    console.error("Course search error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:slug/sections/:sectionId/tabs/:tabId", optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const sectionId = parseInt(req.params.sectionId, 10);
    const tabId = parseInt(req.params.tabId, 10);
    if (!Number.isFinite(sectionId) || !Number.isFinite(tabId)) {
      return res.status(400).json({ error: "Invalid section or tab id" });
    }

    const tab = await prisma.tab.findUnique({
      where: { id: tabId },
      include: {
        contents: { orderBy: { sortOrder: "asc" } },
        section: {
          include: {
            course: {
              select: { id: true, slug: true, isPublished: true },
            },
          },
        },
      },
    });

    if (!tab) {
      return res.status(404).json({ error: "Tab not found" });
    }

    if (tab.sectionId !== sectionId || tab.section.course.slug !== req.params.slug) {
      return res.status(404).json({ error: "Tab not found" });
    }

    const isAdmin = req.user?.role === "ADMIN";
    if (!tab.section.course.isPublished && !isAdmin) {
      return res.status(404).json({ error: "Tab not found" });
    }

    const allowed = await canAccessTab(req.user, tabId);
    if (!allowed) {
      return res.status(403).json({
        error: req.user
          ? "Доступна только первая тема модуля. Остальные материалы откроются после покупки."
          : "Эта тема доступна после регистрации. Первая тема каждого модуля открыта без регистрации.",
      });
    }

    res.json({
      id: tab.id,
      title: tab.title,
      sortOrder: tab.sortOrder,
      sectionId: tab.sectionId,
      contents: tab.contents,
    });
  } catch (err) {
    console.error("Get tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
