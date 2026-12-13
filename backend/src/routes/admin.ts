import { Router, Request, Response } from "express";
import path from "path";
import { prisma } from "../db";
import { authMiddleware, adminMiddleware } from "../middleware/auth";
import slugify from "slugify";
import { createUploadMiddleware, listUploadedFiles, uploadJson } from "../uploadFiles";
import { adjustUserPoints } from "../points";
import { redeemReferralCode, REFERRAL_REWARD_POINTS } from "../referral";

const router = Router();
router.use(authMiddleware, adminMiddleware);

const upload = createUploadMiddleware();

// === SUBJECTS ===

router.get("/subjects", async (_req: Request, res: Response) => {
  try {
    const subjects = await prisma.subject.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    res.json(subjects);
  } catch (err) {
    console.error("Admin list subjects error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/subjects", async (req: Request, res: Response) => {
  try {
    const { name, description, sortOrder } = req.body;
    let slug = (req.body.slug as string | undefined)?.trim().toLowerCase();
    if (!name) {
      return res.status(400).json({ error: "Name required" });
    }
    if (!slug) {
      slug = slugify(name, { lower: true, strict: true });
    }
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return res.status(400).json({ error: "Invalid slug (use latin letters, digits, hyphens)" });
    }

    const existing = await prisma.subject.findUnique({ where: { slug } });
    if (existing) {
      return res.status(400).json({ error: "Subject with this slug already exists" });
    }

    const maxOrder = await prisma.subject.aggregate({ _max: { sortOrder: true } });
    const subject = await prisma.subject.create({
      data: {
        slug,
        name: name.trim(),
        description: description?.trim() || null,
        sortOrder: sortOrder ?? (maxOrder._max.sortOrder ?? -1) + 1,
      },
    });
    res.json(subject);
  } catch (err) {
    console.error("Create subject error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/subjects/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { name, description, sortOrder } = req.body;
    let slug = (req.body.slug as string | undefined)?.trim().toLowerCase();

    if (slug !== undefined) {
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return res.status(400).json({ error: "Invalid slug (use latin letters, digits, hyphens)" });
      }
      const clash = await prisma.subject.findFirst({
        where: { slug, NOT: { id } },
      });
      if (clash) {
        return res.status(400).json({ error: "Subject with this slug already exists" });
      }
    }

    const current = await prisma.subject.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ error: "Subject not found" });

    const subject = await prisma.subject.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(slug !== undefined && { slug }),
        ...(sortOrder !== undefined && { sortOrder }),
      },
    });

    if (slug && slug !== current.slug) {
      await prisma.course.updateMany({
        where: { subject: current.slug },
        data: { subject: slug },
      });
    }

    res.json(subject);
  } catch (err) {
    console.error("Update subject error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/subjects/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const subject = await prisma.subject.findUnique({ where: { id } });
    if (!subject) return res.status(404).json({ error: "Subject not found" });

    const used = await prisma.course.count({ where: { subject: subject.slug } });
    if (used > 0) {
      return res.status(400).json({
        error: `Нельзя удалить: предмет используется в ${used} курс(ах)`,
      });
    }

    await prisma.subject.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete subject error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === COURSES ===

router.get("/courses/:id", async (req: Request, res: Response) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        sections: {
          orderBy: { sortOrder: "asc" },
          include: {
            tabs: {
              orderBy: { sortOrder: "asc" },
              include: {
                contents: {
                  orderBy: { sortOrder: "asc" },
                },
              },
            },
          },
        },
      },
    });
    if (!course) return res.status(404).json({ error: "Course not found" });
    res.json(course);
  } catch (err) {
    console.error("Get course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/courses", async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const search = (req.query.search as string) || "";
    const subject = req.query.subject as string | undefined;
    const studyYearRaw = req.query.studyYear as string | undefined;
    const studyYear = studyYearRaw ? parseInt(studyYearRaw, 10) : undefined;

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
      ];
    }
    if (subject) {
      where.subject = subject;
    }
    if (studyYear && !Number.isNaN(studyYear)) {
      where.studyYear = studyYear;
    }

    const [courses, total] = await Promise.all([
      prisma.course.findMany({
        where,
        orderBy: [{ studyYear: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { sections: true, userCourses: true } },
        },
      }),
      prisma.course.count({ where }),
    ]);

    res.json({ courses, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("Admin list courses error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/courses", async (req: Request, res: Response) => {
  try {
    const { title, description, subject, imageUrl, isPublished, showInCatalog, studyYear, price, accessDurationDays } = req.body;
    if (!title || !subject) {
      return res.status(400).json({ error: "Title and subject required" });
    }

    const subjectRow = await prisma.subject.findUnique({ where: { slug: subject } });
    if (!subjectRow) {
      return res.status(400).json({ error: "Unknown subject" });
    }

    const year = Math.min(6, Math.max(1, parseInt(String(studyYear ?? 1), 10) || 1));
    const priceRub = Math.max(0, parseInt(String(price ?? 0), 10) || 0);
    const duration = Math.min(3650, Math.max(1, parseInt(String(accessDurationDays ?? 60), 10) || 60));

    let slug = slugify(title, { lower: true, strict: true });
    const existing = await prisma.course.findUnique({ where: { slug } });
    if (existing) {
      slug = slug + "-" + Date.now();
    }

    const course = await prisma.course.create({
      data: {
        title,
        slug,
        description: description ?? subjectRow.description,
        subject,
        studyYear: year,
        price: priceRub,
        accessDurationDays: duration,
        imageUrl,
        isPublished: isPublished ?? false,
        showInCatalog: showInCatalog ?? false,
      },
    });
    res.json(course);
  } catch (err) {
    console.error("Create course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/courses/:id", async (req: Request, res: Response) => {
  try {
    const { title, description, subject, imageUrl, isPublished, showInCatalog, studyYear, price, accessDurationDays } = req.body;
    if (subject !== undefined) {
      const subjectRow = await prisma.subject.findUnique({ where: { slug: subject } });
      if (!subjectRow) {
        return res.status(400).json({ error: "Unknown subject" });
      }
    }
    let year: number | undefined;
    if (studyYear !== undefined) {
      year = Math.min(6, Math.max(1, parseInt(String(studyYear), 10) || 1));
    }
    let duration: number | undefined;
    if (accessDurationDays !== undefined) {
      duration = Math.min(3650, Math.max(1, parseInt(String(accessDurationDays), 10) || 60));
    }
    const courseId = parseInt(req.params.id);
    const course = await prisma.course.update({
      where: { id: courseId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(subject !== undefined && { subject }),
        ...(year !== undefined && { studyYear: year }),
        // Package price is always derived from module (section) prices.
        ...(duration !== undefined && { accessDurationDays: duration }),
        ...(imageUrl !== undefined && { imageUrl }),
        ...(isPublished !== undefined && { isPublished }),
        ...(showInCatalog !== undefined && { showInCatalog }),
      },
    });
    const { syncCoursePackagePrice } = await import("../pricing");
    const packagePrice = await syncCoursePackagePrice(courseId);
    // Keep unused `price` from body from overwriting auto-sum; surface current sum.
    void price;
    res.json({ ...course, price: packagePrice });
  } catch (err) {
    console.error("Update course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/courses/:id", async (req: Request, res: Response) => {
  try {
    await prisma.course.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === SECTIONS ===

router.post("/courses/:courseId/sections", async (req: Request, res: Response) => {
  try {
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
    console.error("Create section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/sections/:id", async (req: Request, res: Response) => {
  try {
    const sectionId = parseInt(req.params.id);
    const { title, sortOrder, price } = req.body;
    const section = await prisma.section.update({
      where: { id: sectionId },
      data: {
        ...(title !== undefined && { title }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(price !== undefined && { price: Math.max(0, Math.round(Number(price) || 0)) }),
      },
    });
    if (price !== undefined) {
      const { syncCoursePackagePriceBySectionId } = await import("../pricing");
      await syncCoursePackagePriceBySectionId(sectionId);
    }
    res.json(section);
  } catch (err) {
    console.error("Update section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/sections/:id", async (req: Request, res: Response) => {
  try {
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
    console.error("Delete section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === TABS ===

router.post("/sections/:sectionId/tabs", async (req: Request, res: Response) => {
  try {
    const { title, sortOrder, exercises } = req.body;
    const tab = await prisma.tab.create({
      data: {
        sectionId: parseInt(req.params.sectionId),
        title,
        sortOrder: sortOrder ?? 0,
        exercises: exercises ?? undefined,
      },
    });
    res.json(tab);
  } catch (err) {
    console.error("Create tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/tabs/:id", async (req: Request, res: Response) => {
  try {
    const { title, sortOrder, exercises } = req.body;
    const tab = await prisma.tab.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(title !== undefined && { title }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(exercises !== undefined && { exercises }),
      },
    });
    res.json(tab);
  } catch (err) {
    console.error("Update tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/tabs/:id", async (req: Request, res: Response) => {
  try {
    await prisma.tab.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete tab error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === CONTENT ===

router.post("/tabs/:tabId/content", async (req: Request, res: Response) => {
  try {
    const { title, type, data, sortOrder } = req.body;
    const content = await prisma.content.create({
      data: {
        tabId: parseInt(req.params.tabId),
        title: title || null,
        type,
        data,
        sortOrder: sortOrder ?? 0,
      },
    });
    res.json(content);
  } catch (err) {
    console.error("Create content error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/content/:id", async (req: Request, res: Response) => {
  try {
    const { title, type, data, sortOrder } = req.body;
    const content = await prisma.content.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(title !== undefined && { title }),
        ...(type !== undefined && { type }),
        ...(data !== undefined && { data }),
        ...(sortOrder !== undefined && { sortOrder }),
      },
    });
    res.json(content);
  } catch (err) {
    console.error("Update content error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/content/:id", async (req: Request, res: Response) => {
  try {
    await prisma.content.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete content error:", err);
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

// === USERS ===

router.get("/users", async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const search = (req.query.search as string) || "";

    const where: any = {};
    if (search) {
      where.username = { contains: search, mode: "insensitive" };
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          username: true,
          role: true,
          points: true,
          referralCode: true,
          maxDevices: true,
          createdAt: true,
          _count: {
            select: { grantedCourses: true, sectionGrants: true, devices: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ users, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("List users error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Flat summary of course + module grants for admin overview. */
router.get("/access-grants", async (req: Request, res: Response) => {
  try {
    const status = String(req.query.status || "active"); // active | expired | all
    const search = String(req.query.search || "").trim();
    const now = new Date();

    const userWhere = search
      ? {
          OR: [
            { username: { contains: search, mode: "insensitive" as const } },
            { email: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [courseGrants, sectionGrants] = await Promise.all([
      prisma.userCourse.findMany({
        where: userWhere ? { user: userWhere } : undefined,
        include: {
          user: { select: { id: true, username: true, email: true } },
          course: { select: { id: true, title: true, slug: true, studyYear: true } },
        },
        orderBy: { grantedAt: "desc" },
      }),
      prisma.userSectionGrant.findMany({
        where: userWhere ? { user: userWhere } : undefined,
        include: {
          user: { select: { id: true, username: true, email: true } },
          section: {
            select: {
              id: true,
              title: true,
              course: { select: { id: true, title: true, slug: true, studyYear: true } },
            },
          },
        },
        orderBy: { grantedAt: "desc" },
      }),
    ]);

    const rows = [
      ...courseGrants.map((g) => {
        const active = !g.expiresAt || g.expiresAt > now;
        return {
          id: `course-${g.id}`,
          kind: "course" as const,
          userId: g.user.id,
          username: g.user.username,
          email: g.user.email,
          itemTitle: g.course.title,
          itemDetail: "Пакет всех модулей",
          courseSlug: g.course.slug,
          studyYear: g.course.studyYear,
          grantedAt: g.grantedAt,
          expiresAt: g.expiresAt,
          active,
        };
      }),
      ...sectionGrants.map((g) => {
        const active = !g.expiresAt || g.expiresAt > now;
        return {
          id: `section-${g.id}`,
          kind: "section" as const,
          userId: g.user.id,
          username: g.user.username,
          email: g.user.email,
          itemTitle: g.section.title,
          itemDetail: `Модуль · ${g.section.course.title}`,
          courseSlug: g.section.course.slug,
          studyYear: g.section.course.studyYear,
          grantedAt: g.grantedAt,
          expiresAt: g.expiresAt,
          active,
        };
      }),
    ];

    const filtered =
      status === "expired"
        ? rows.filter((r) => !r.active)
        : status === "all"
          ? rows
          : rows.filter((r) => r.active);

    filtered.sort((a, b) => {
      const ae = a.expiresAt ? new Date(a.expiresAt).getTime() : Number.POSITIVE_INFINITY;
      const be = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.POSITIVE_INFINITY;
      if (ae !== be) return ae - be;
      return new Date(b.grantedAt).getTime() - new Date(a.grantedAt).getTime();
    });

    res.json({
      rows: filtered,
      total: filtered.length,
      summary: {
        active: rows.filter((r) => r.active).length,
        expired: rows.filter((r) => !r.active).length,
        all: rows.length,
      },
    });
  } catch (err) {
    console.error("Access grants summary error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:id", async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: parseInt(req.params.id) },
      select: {
        id: true,
        username: true,
        role: true,
        points: true,
        referralCode: true,
        referralUsed: {
          select: {
            id: true,
            code: true,
            pointsAwarded: true,
            createdAt: true,
            note: true,
            owner: { select: { id: true, username: true, referralCode: true } },
          },
        },
        maxDevices: true,
        createdAt: true,
        devices: {
          orderBy: { lastSeenAt: "desc" },
          select: {
            id: true,
            deviceId: true,
            userAgent: true,
            createdAt: true,
            lastSeenAt: true,
          },
        },
        grantedCourses: {
          include: {
            course: { select: { id: true, title: true, slug: true } },
          },
        },
        sectionGrants: {
          include: {
            section: {
              select: {
                id: true,
                title: true,
                courseId: true,
                price: true,
                course: { select: { id: true, title: true, slug: true } },
              },
            },
          },
          orderBy: { grantedAt: "desc" },
        },
        sectionAccesses: {
          include: {
            section: {
              select: {
                id: true,
                title: true,
                courseId: true,
                course: { select: { id: true, title: true, slug: true } },
              },
            },
          },
        },
        tabAccesses: {
          include: {
            tab: {
              select: {
                id: true,
                title: true,
                sectionId: true,
                section: {
                  select: {
                    id: true,
                    title: true,
                    courseId: true,
                    course: { select: { id: true, title: true, slug: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    console.error("Get user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/users/:id", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: "Invalid user id" });
    }
    if (userId === req.user!.id) {
      return res.status(400).json({ error: "Нельзя удалить свой аккаунт через админ-панель" });
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, username: true },
    });
    if (!target) {
      return res.status(404).json({ error: "User not found" });
    }

    if (target.role === "ADMIN") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        return res.status(400).json({ error: "Нельзя удалить последнего администратора" });
      }
    }

    await prisma.user.delete({ where: { id: userId } });
    res.json({ ok: true, id: userId, username: target.username });
  } catch (err) {
    console.error("Delete user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/users/:id/grant", async (req: Request, res: Response) => {
  try {
    const { courseId, expiresAt, recordPurchase, amount, note } = req.body;
    const userId = parseInt(req.params.id);
    const courseIdNum = parseInt(String(courseId), 10);
    if (!courseIdNum) {
      return res.status(400).json({ error: "courseId required" });
    }

    const course = await prisma.course.findUnique({
      where: { id: courseIdNum },
      select: { id: true, price: true },
    });
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    const existing = await prisma.userCourse.findUnique({
      where: { userId_courseId: { userId, courseId: courseIdNum } },
    });

    let grant;
    if (existing) {
      grant = await prisma.userCourse.update({
        where: { id: existing.id },
        data: {
          expiresAt: expiresAt ? new Date(expiresAt) : null,
          grantedBy: req.user!.id,
        },
      });
    } else {
      grant = await prisma.userCourse.create({
        data: {
          userId,
          courseId: courseIdNum,
          expiresAt: expiresAt ? new Date(expiresAt) : null,
          grantedBy: req.user!.id,
        },
      });
    }

    let purchase = null;
    if (recordPurchase) {
      const paid =
        amount !== undefined && amount !== null && amount !== ""
          ? Math.max(0, parseInt(String(amount), 10) || 0)
          : course.price;
      purchase = await prisma.purchase.create({
        data: {
          userId,
          courseId: courseIdNum,
          amount: paid,
          note: note ? String(note).slice(0, 500) : null,
          createdBy: req.user!.id,
        },
      });
    }

    res.json({ ...grant, purchase });
  } catch (err) {
    console.error("Grant course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/users/:id/grant/:courseId", async (req: Request, res: Response) => {
  try {
    await prisma.userCourse.delete({
      where: {
        userId_courseId: {
          userId: parseInt(req.params.id),
          courseId: parseInt(req.params.courseId),
        },
      },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("Revoke course error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Grant student access to a single module (section), temporary or forever. */
router.post("/users/:id/section-grant", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { sectionId, expiresAt, recordPurchase, amount, note } = req.body;
    const sectionIdNum = parseInt(String(sectionId), 10);
    if (!userId || !sectionIdNum) {
      return res.status(400).json({ error: "sectionId required" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });

    const section = await prisma.section.findUnique({
      where: { id: sectionIdNum },
      select: {
        id: true,
        title: true,
        price: true,
        courseId: true,
        course: { select: { id: true, title: true, slug: true } },
      },
    });
    if (!section) return res.status(404).json({ error: "Section not found" });

    const grant = await prisma.userSectionGrant.upsert({
      where: { userId_sectionId: { userId, sectionId: sectionIdNum } },
      create: {
        userId,
        sectionId: sectionIdNum,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        grantedBy: req.user!.id,
      },
      update: {
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        grantedBy: req.user!.id,
        grantedAt: new Date(),
      },
      include: {
        section: {
          select: {
            id: true,
            title: true,
            courseId: true,
            price: true,
            course: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    });

    let purchase = null;
    if (recordPurchase) {
      const paid =
        amount !== undefined && amount !== null && amount !== ""
          ? Math.max(0, parseInt(String(amount), 10) || 0)
          : section.price;
      purchase = await prisma.purchase.create({
        data: {
          userId,
          courseId: section.courseId,
          sectionId: section.id,
          amount: paid,
          note: note ? String(note).slice(0, 500) : null,
          createdBy: req.user!.id,
        },
      });
    }

    res.json({ ...grant, purchase });
  } catch (err) {
    console.error("Grant section error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/users/:id/section-grant/:sectionId", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const sectionId = parseInt(req.params.sectionId);
    if (!userId || !sectionId) {
      return res.status(400).json({ error: "Invalid ids" });
    }
    await prisma.userSectionGrant.deleteMany({
      where: { userId, sectionId },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("Revoke section grant error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/:id/role", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { role } = req.body as { role?: string };
    if (!role || !["USER", "ADMIN", "TESTER"].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }
    if (userId === req.user!.id && role !== "ADMIN") {
      return res.status(400).json({ error: "Cannot change your own role" });
    }
    const user = await prisma.user.update({
      where: { id: userId },
      data: { role: role as "USER" | "ADMIN" | "TESTER" },
      select: { id: true, username: true, role: true, maxDevices: true },
    });
    if (role !== "TESTER") {
      await prisma.userSectionAccess.deleteMany({ where: { userId } });
      await prisma.userTabAccess.deleteMany({ where: { userId } });
    }
    res.json(user);
  } catch (err) {
    console.error("Update user role error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/:id/max-devices", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (!userId) return res.status(400).json({ error: "Invalid user id" });

    const raw = req.body?.maxDevices;
    let maxDevices: number | null;
    if (raw === null || raw === undefined || raw === "" || raw === "unlimited") {
      maxDevices = null;
    } else {
      const n = parseInt(String(raw), 10);
      if (!Number.isFinite(n) || n < 1 || n > 1000) {
        return res.status(400).json({ error: "Лимит устройств: число от 1 до 1000 или безлимит" });
      }
      maxDevices = n;
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!target) return res.status(404).json({ error: "User not found" });

    const user = await prisma.user.update({
      where: { id: userId },
      data: { maxDevices },
      select: {
        id: true,
        username: true,
        role: true,
        maxDevices: true,
        _count: { select: { devices: true } },
      },
    });

    res.json(user);
  } catch (err) {
    console.error("Update max devices error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/:id/points", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!userId) return res.status(400).json({ error: "Invalid user id" });

    const delta = Math.round(Number(req.body?.delta));
    if (!Number.isFinite(delta) || delta === 0) {
      return res.status(400).json({ error: "Укажите delta (изменение баллов, не 0)" });
    }
    const note = req.body?.note != null ? String(req.body.note).slice(0, 500) : undefined;

    try {
      const result = await adjustUserPoints({
        userId,
        delta,
        note,
        createdBy: req.user!.id,
      });
      res.json({
        id: userId,
        points: result.points,
        delta,
        transactionId: result.transaction.id,
      });
    } catch (err: any) {
      const status = err?.status || 500;
      if (status < 500) {
        return res.status(status).json({ error: err.message || "Ошибка" });
      }
      throw err;
    }
  } catch (err) {
    console.error("Update user points error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:id/point-transactions", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!userId) return res.status(400).json({ error: "Invalid user id" });
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "30"), 10) || 30));
    const rows = await prisma.pointTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        delta: true,
        balanceAfter: true,
        type: true,
        note: true,
        courseId: true,
        sectionId: true,
        createdBy: true,
        createdAt: true,
      },
    });
    res.json({ transactions: rows });
  } catch (err) {
    console.error("List point transactions error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Lookup referral code before activating. */
router.get("/referrals/lookup", async (req: Request, res: Response) => {
  try {
    const code = String(req.query.code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!code) return res.status(400).json({ error: "Укажите код" });
    const owner = await prisma.user.findFirst({
      where: { referralCode: { equals: code, mode: "insensitive" } },
      select: { id: true, username: true, referralCode: true, points: true, email: true },
    });
    if (!owner) return res.status(404).json({ error: "Реферальный код не найден" });
    const redemptions = await prisma.referralRedemption.findMany({
      where: { ownerId: owner.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        pointsAwarded: true,
        note: true,
        createdAt: true,
        buyer: { select: { id: true, username: true } },
        activator: { select: { id: true, username: true } },
      },
    });
    res.json({ owner, redemptions, rewardPoints: REFERRAL_REWARD_POINTS });
  } catch (err) {
    console.error("Referral lookup error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Punch referral code: credit owner +200 for this buyer (once). */
router.post("/referrals/redeem", async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code || "");
    const buyerId = parseInt(String(req.body?.buyerId || ""), 10);
    const note = req.body?.note != null ? String(req.body.note).slice(0, 500) : undefined;
    if (!buyerId) {
      return res.status(400).json({ error: "Укажите buyerId (покупатель, который прислал код)" });
    }
    try {
      const result = await redeemReferralCode({
        code,
        buyerId,
        activatedBy: req.user!.id,
        note,
      });
      res.json(result);
    } catch (err: any) {
      const status = err?.status || 500;
      if (status < 500) {
        return res.status(status).json({ error: err.message || "Ошибка" });
      }
      throw err;
    }
  } catch (err) {
    console.error("Referral redeem error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/referrals/recent", async (req: Request, res: Response) => {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "30"), 10) || 30));
    const rows = await prisma.referralRedemption.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        code: true,
        pointsAwarded: true,
        note: true,
        createdAt: true,
        owner: { select: { id: true, username: true } },
        buyer: { select: { id: true, username: true } },
        activator: { select: { id: true, username: true } },
      },
    });
    res.json({ redemptions: rows, rewardPoints: REFERRAL_REWARD_POINTS });
  } catch (err) {
    console.error("List referrals error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


router.get("/users/:id/tester-access", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.role !== "TESTER") {
      return res.status(400).json({ error: "User must have TESTER role" });
    }

    const [courses, tabAccesses] = await Promise.all([
      prisma.course.findMany({
        orderBy: [{ studyYear: "asc" }, { title: "asc" }],
        select: {
          id: true,
          title: true,
          sections: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              tabs: {
                orderBy: { sortOrder: "asc" },
                select: { id: true, title: true },
              },
            },
          },
        },
      }),
      prisma.userTabAccess.findMany({
        where: { userId },
        select: { tabId: true },
      }),
    ]);

    res.json({
      tabIds: tabAccesses.map((a) => a.tabId),
      courses,
    });
  } catch (err) {
    console.error("Get tester access error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/users/:id/tester-access", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { tabIds } = req.body as { tabIds?: number[] };
    if (!Array.isArray(tabIds)) {
      return res.status(400).json({ error: "tabIds array required" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.role !== "TESTER") {
      return res.status(400).json({ error: "User must have TESTER role" });
    }

    const uniqueTabIds = [...new Set(tabIds.map((id) => parseInt(String(id), 10)).filter(Boolean))];
    if (uniqueTabIds.length > 0) {
      const found = await prisma.tab.findMany({
        where: { id: { in: uniqueTabIds } },
        select: { id: true },
      });
      if (found.length !== uniqueTabIds.length) {
        return res.status(400).json({ error: "Invalid tab id in list" });
      }
    }

    await prisma.$transaction([
      prisma.userTabAccess.deleteMany({ where: { userId } }),
      ...(uniqueTabIds.length > 0
        ? [
            prisma.userTabAccess.createMany({
              data: uniqueTabIds.map((tabId) => ({
                userId,
                tabId,
                grantedBy: req.user!.id,
              })),
            }),
          ]
        : []),
    ]);

    res.json({ ok: true, tabIds: uniqueTabIds });
  } catch (err) {
    console.error("Save tester access error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/users/:id/section-access", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const sectionId = parseInt(String(req.body.sectionId), 10);
    if (!sectionId) {
      return res.status(400).json({ error: "sectionId required" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.role !== "TESTER") {
      return res.status(400).json({ error: "User must have TESTER role" });
    }

    const section = await prisma.section.findUnique({
      where: { id: sectionId },
      select: { id: true },
    });
    if (!section) return res.status(404).json({ error: "Section not found" });

    const access = await prisma.userSectionAccess.upsert({
      where: { userId_sectionId: { userId, sectionId } },
      create: { userId, sectionId, grantedBy: req.user!.id },
      update: { grantedBy: req.user!.id },
      include: {
        section: {
          select: {
            id: true,
            title: true,
            courseId: true,
            course: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    });
    res.json(access);
  } catch (err) {
    console.error("Grant section access error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/users/:id/section-access/:sectionId", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const sectionId = parseInt(req.params.sectionId);
    await prisma.userSectionAccess.deleteMany({
      where: { userId, sectionId },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("Revoke section access error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Grant every published course to every non-admin user (migration helper). */
router.post("/grants/all-published", async (req: Request, res: Response) => {
  try {
    const courses = await prisma.course.findMany({
      where: { isPublished: true },
      select: { id: true },
    });
    const users = await prisma.user.findMany({
      where: { role: "USER" },
      select: { id: true },
    });

    let created = 0;
    for (const user of users) {
      for (const course of courses) {
        try {
          await prisma.userCourse.create({
            data: {
              userId: user.id,
              courseId: course.id,
              grantedBy: req.user!.id,
            },
          });
          created++;
        } catch {
          // unique violation — already granted
        }
      }
    }

    res.json({ ok: true, users: users.length, courses: courses.length, created });
  } catch (err) {
    console.error("Grant all published error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === STATS ===

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return startOfDay(d);
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

router.get("/stats", async (_req: Request, res: Response) => {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const days30 = daysAgo(29);
    const days14 = daysAgo(13);

    const [
      totalUsers,
      usersThisMonth,
      totalPurchases,
      purchasesThisMonth,
      revenueAgg,
      revenueMonthAgg,
      totalVisits,
      visitsThisMonth,
      recentUsers,
      purchasesByCourse,
      purchasesRaw,
      visitsRaw,
      regsRaw,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "USER" } }),
      prisma.user.count({ where: { role: "USER", createdAt: { gte: monthStart } } }),
      prisma.purchase.count(),
      prisma.purchase.count({ where: { createdAt: { gte: monthStart } } }),
      prisma.purchase.aggregate({ _sum: { amount: true } }),
      prisma.purchase.aggregate({
        where: { createdAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.siteVisit.count(),
      prisma.siteVisit.count({ where: { createdAt: { gte: monthStart } } }),
      prisma.user.findMany({
        where: { role: "USER" },
        orderBy: [{ lastActiveAt: "desc" }, { createdAt: "desc" }],
        take: 15,
        select: {
          id: true,
          username: true,
          createdAt: true,
          lastActiveAt: true,
          _count: { select: { grantedCourses: true, purchases: true } },
        },
      }),
      prisma.purchase.groupBy({
        by: ["courseId"],
        _count: { id: true },
        _sum: { amount: true },
        orderBy: { _count: { id: "desc" } },
      }),
      prisma.purchase.findMany({
        where: { createdAt: { gte: days30 } },
        select: { amount: true, createdAt: true },
      }),
      prisma.siteVisit.findMany({
        where: { createdAt: { gte: days14 } },
        select: { createdAt: true, sessionId: true },
      }),
      prisma.user.findMany({
        where: { role: "USER", createdAt: { gte: days30 } },
        select: { createdAt: true },
      }),
    ]);

    const courseIds = purchasesByCourse.map((p) => p.courseId);
    const courses = await prisma.course.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, title: true, price: true },
    });
    const courseMap = new Map(courses.map((c) => [c.id, c]));

    const byCourse = purchasesByCourse.map((p) => ({
      courseId: p.courseId,
      title: courseMap.get(p.courseId)?.title || `Курс #${p.courseId}`,
      price: courseMap.get(p.courseId)?.price ?? 0,
      count: p._count.id,
      revenue: p._sum.amount || 0,
    }));

    // Daily series last 30 days
    const revenueByDay: Record<string, number> = {};
    const regsByDay: Record<string, number> = {};
    for (let i = 0; i < 30; i++) {
      const d = daysAgo(29 - i);
      const key = d.toISOString().slice(0, 10);
      revenueByDay[key] = 0;
      regsByDay[key] = 0;
    }
    for (const p of purchasesRaw) {
      const key = startOfDay(p.createdAt).toISOString().slice(0, 10);
      if (key in revenueByDay) revenueByDay[key] += p.amount;
    }
    for (const u of regsRaw) {
      const key = startOfDay(u.createdAt).toISOString().slice(0, 10);
      if (key in regsByDay) regsByDay[key] += 1;
    }

    // Visits last 14 days (pageviews + unique sessions)
    const visitsByDay: Record<string, { views: number; sessions: Set<string> }> = {};
    for (let i = 0; i < 14; i++) {
      const d = daysAgo(13 - i);
      const key = d.toISOString().slice(0, 10);
      visitsByDay[key] = { views: 0, sessions: new Set() };
    }
    for (const v of visitsRaw) {
      const key = startOfDay(v.createdAt).toISOString().slice(0, 10);
      if (visitsByDay[key]) {
        visitsByDay[key].views += 1;
        visitsByDay[key].sessions.add(v.sessionId);
      }
    }

    // Monthly revenue last 6 months
    const monthlyRevenue: { month: string; revenue: number; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthlyRevenue.push({ month: monthKey(d), revenue: 0, count: 0 });
    }
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const monthPurchases = await prisma.purchase.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: { amount: true, createdAt: true },
    });
    const monthMap = new Map(monthlyRevenue.map((m) => [m.month, m]));
    for (const p of monthPurchases) {
      const key = monthKey(p.createdAt);
      const row = monthMap.get(key);
      if (row) {
        row.revenue += p.amount;
        row.count += 1;
      }
    }

    res.json({
      summary: {
        totalUsers,
        usersThisMonth,
        totalPurchases,
        purchasesThisMonth,
        totalRevenue: revenueAgg._sum.amount || 0,
        revenueThisMonth: revenueMonthAgg._sum.amount || 0,
        totalVisits,
        visitsThisMonth,
      },
      byCourse,
      recentUsers,
      charts: {
        revenueByDay: Object.entries(revenueByDay).map(([date, revenue]) => ({ date, revenue })),
        registrationsByDay: Object.entries(regsByDay).map(([date, count]) => ({ date, count })),
        visitsByDay: Object.entries(visitsByDay).map(([date, v]) => ({
          date,
          views: v.views,
          uniqueSessions: v.sessions.size,
        })),
        monthlyRevenue,
      },
    });
  } catch (err) {
    console.error("Admin stats error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// === SUPPORT ===

const adminTicketInclude = {
  user: { select: { id: true, username: true, email: true } },
  messages: {
    orderBy: { createdAt: "asc" as const },
    include: {
      author: { select: { id: true, username: true, role: true } },
    },
  },
  _count: { select: { messages: true } },
};

router.get("/support/tickets", async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const status = req.query.status as string | undefined;
    const search = (req.query.search as string) || "";

    const where: any = {};
    if (status === "OPEN" || status === "CLOSED") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { subject: { contains: search, mode: "insensitive" } },
        { user: { username: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [tickets, total, openCount] = await Promise.all([
      prisma.supportTicket.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { id: true, username: true, email: true } },
          _count: { select: { messages: true } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { author: { select: { id: true, username: true, role: true } } },
          },
        },
      }),
      prisma.supportTicket.count({ where }),
      prisma.supportTicket.count({ where: { status: "OPEN" } }),
    ]);

    res.json({ tickets, total, openCount, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("Admin list support tickets error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/support/tickets/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
      include: adminTicketInclude,
    });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    res.json(ticket);
  } catch (err) {
    console.error("Admin get support ticket error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/support/tickets/:id/messages", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const bodyTrim = String(req.body.body || "").trim();
    if (!bodyTrim) {
      return res.status(400).json({ error: "Введите сообщение" });
    }

    const ticket = await prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    await prisma.supportTicketMessage.create({
      data: {
        ticketId: id,
        authorId: req.user!.id,
        body: bodyTrim,
        isStaff: true,
      },
    });

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: { updatedAt: new Date() },
      include: adminTicketInclude,
    });

    res.json(updated);
  } catch (err) {
    console.error("Admin reply support ticket error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/support/tickets/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { status } = req.body as { status?: string };
    if (status !== "OPEN" && status !== "CLOSED") {
      return res.status(400).json({ error: "status must be OPEN or CLOSED" });
    }

    const ticket = await prisma.supportTicket.update({
      where: { id },
      data: { status },
      include: adminTicketInclude,
    });

    res.json(ticket);
  } catch (err) {
    console.error("Admin update support ticket error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
