import express from "express";
import cors from "cors";
import path from "path";
import { config } from "./config";
import { prisma } from "./db";
import authRoutes from "./routes/auth";
import courseRoutes from "./routes/courses";
import adminRoutes from "./routes/admin";
import editorRoutes from "./routes/editor";
import progressRoutes from "./routes/progress";
import analyticsRoutes from "./routes/analytics";
import paymentsRoutes from "./routes/payments";
import supportRoutes from "./routes/support";
import { migrateSectionAccessToTabs } from "./editorAccess";
import { ensureLegalRevisions, CURRENT_CONSENT_VERSION, CURRENT_POLICY_VERSION, CURRENT_OFFER_VERSION } from "./legal";

export { prisma };

const app = express();

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use("/uploads", express.static(path.resolve(config.uploadDir)));

app.use("/api/auth", authRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/editor", editorRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/support", supportRoutes);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/legal/current", (_req, res) => {
  res.json({
    consentVersion: CURRENT_CONSENT_VERSION,
    policyVersion: CURRENT_POLICY_VERSION,
    offerVersion: CURRENT_OFFER_VERSION,
    policyUrl: "/legal/policy.pdf",
    consentUrl: "/legal/consent.pdf",
    offerUrl: "/legal/offer.pdf",
  });
});

/** One-time: after adding showInCatalog, keep published courses visible in catalog. */
async function backfillShowInCatalog() {
  const alreadyListed = await prisma.course.count({ where: { showInCatalog: true } });
  if (alreadyListed > 0) return;
  const result = await prisma.course.updateMany({
    where: { isPublished: true },
    data: { showInCatalog: true },
  });
  if (result.count > 0) {
    console.log(`Backfilled showInCatalog for ${result.count} published course(s)`);
  }
}

const DEFAULT_SUBJECTS = [
  {
    slug: "parasitology",
    name: "Паразитология",
    description: "Простейшие, гельминты, арахноэнтомология, теория и интерактивные тренажёры.",
    sortOrder: 0,
  },
  {
    slug: "history",
    name: "История России",
    description: "Конспекты, хронология и материалы для подготовки к занятиям.",
    sortOrder: 1,
  },
  {
    slug: "latin",
    name: "Латынь",
    description: "Латинская терминология, правила и учебные материалы.",
    sortOrder: 2,
  },
  {
    slug: "chemistry",
    name: "Химия",
    description: "Занятия, таблицы и тренажёры для подготовки.",
    sortOrder: 3,
  },
  {
    slug: "biology",
    name: "Общая биология",
    description: "Материалы и тренажёры по общей биологии для студентов медвуза.",
    sortOrder: 4,
  },
];

/** Ensure built-in subjects exist; fill empty course descriptions from subject defaults. */
async function ensureSubjects() {
  for (const subject of DEFAULT_SUBJECTS) {
    await prisma.subject.upsert({
      where: { slug: subject.slug },
      create: subject,
      update: {},
    });
  }

  // Refresh outdated “1 курс” marketing copy in default subject blurbs
  await prisma.subject.updateMany({
    where: {
      slug: "biology",
      description: { contains: "первого курса" },
    },
    data: {
      description: "Материалы и тренажёры по общей биологии для студентов медвуза.",
    },
  });

  const subjects = await prisma.subject.findMany();
  for (const subject of subjects) {
    if (!subject.description) continue;
    const result = await prisma.course.updateMany({
      where: {
        subject: subject.slug,
        OR: [{ description: null }, { description: "" }],
      },
      data: { description: subject.description },
    });
    if (result.count > 0) {
      console.log(`Filled catalog description for ${result.count} course(s) (${subject.slug})`);
    }
  }
}

/** Existing accounts (no email) stay usable without verification. */
async function backfillEmailVerified() {
  const result = await prisma.user.updateMany({
    where: { email: null, emailVerified: false },
    data: { emailVerified: true },
  });
  if (result.count > 0) {
    console.log(`Marked ${result.count} legacy user(s) as email-verified`);
  }
}

async function runReferralBackfill() {
  const { backfillReferralCodes } = await import("./referral");
  await backfillReferralCodes();
}

Promise.all([
  backfillShowInCatalog(),
  ensureSubjects(),
  migrateSectionAccessToTabs(),
  backfillEmailVerified(),
  ensureLegalRevisions(),
  runReferralBackfill(),
])
  .then(() => {
    app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
    });
  })
  .catch((err) => {
    console.error("Startup failed:", err);
    process.exit(1);
  });

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  process.exit(0);
});
