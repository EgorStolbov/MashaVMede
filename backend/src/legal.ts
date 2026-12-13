import fs from "fs";
import path from "path";
import { Request } from "express";
import { prisma } from "./db";

export const CURRENT_CONSENT_VERSION = "2026-09-07";
export const CURRENT_POLICY_VERSION = "2026-09-07";
export const CURRENT_OFFER_VERSION = "2026-09-07";

const LEGAL_DIR = path.resolve(__dirname, "..", "legal");

function readRevisionFile(name: string): string {
  const filePath = path.join(LEGAL_DIR, name);
  return fs.readFileSync(filePath, "utf8");
}

/** Ensures current Policy/Consent/Offer revisions exist in DB (never overwrites old ones). */
export async function ensureLegalRevisions() {
  const consentText = readRevisionFile(`consent-${CURRENT_CONSENT_VERSION}.txt`);
  const policyText = readRevisionFile(`policy-${CURRENT_POLICY_VERSION}.txt`);
  const offerText = readRevisionFile(`offer-${CURRENT_OFFER_VERSION}.txt`);
  const effectiveAt = new Date("2026-09-07T00:00:00.000Z");

  await prisma.legalDocumentRevision.upsert({
    where: { type_version: { type: "CONSENT", version: CURRENT_CONSENT_VERSION } },
    create: {
      type: "CONSENT",
      version: CURRENT_CONSENT_VERSION,
      title: "Согласие на обработку персональных данных",
      bodyText: consentText,
      effectiveAt,
    },
    update: {},
  });

  await prisma.legalDocumentRevision.upsert({
    where: { type_version: { type: "POLICY", version: CURRENT_POLICY_VERSION } },
    create: {
      type: "POLICY",
      version: CURRENT_POLICY_VERSION,
      title: "Политика обработки персональных данных",
      bodyText: policyText,
      effectiveAt,
    },
    update: {},
  });

  await prisma.legalDocumentRevision.upsert({
    where: { type_version: { type: "OFFER", version: CURRENT_OFFER_VERSION } },
    create: {
      type: "OFFER",
      version: CURRENT_OFFER_VERSION,
      title: "Публичная оферта – пользовательское соглашение",
      bodyText: offerText,
      effectiveAt,
    },
    update: {},
  });
}

export async function getCurrentConsentRevision() {
  await ensureLegalRevisions();
  const revision = await prisma.legalDocumentRevision.findUnique({
    where: { type_version: { type: "CONSENT", version: CURRENT_CONSENT_VERSION } },
  });
  if (!revision) throw new Error("Consent revision missing");
  return revision;
}

export async function getCurrentOfferRevision() {
  await ensureLegalRevisions();
  const revision = await prisma.legalDocumentRevision.findUnique({
    where: { type_version: { type: "OFFER", version: CURRENT_OFFER_VERSION } },
  });
  if (!revision) throw new Error("Offer revision missing");
  return revision;
}

export function clientMeta(req: Request) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip =
    (typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : undefined) ||
    req.socket.remoteAddress ||
    null;
  const ua = req.headers["user-agent"];
  return {
    ip: ip ? String(ip).slice(0, 64) : null,
    userAgent: ua ? String(ua).slice(0, 500) : null,
  };
}

export async function recordConsentAcceptance(opts: {
  req: Request;
  userId?: number | null;
  subjectKey?: string | null;
  source: string;
  action?: string;
  consentAccepted?: boolean;
  consentVersion?: string;
}) {
  if (!opts.consentAccepted) {
    return { ok: false as const, error: "Необходимо дать согласие на обработку персональных данных", status: 400 };
  }
  const version = String(opts.consentVersion || "").trim();
  if (version !== CURRENT_CONSENT_VERSION) {
    return {
      ok: false as const,
      error: "Устарела редакция согласия. Обновите страницу и подтвердите согласие снова",
      status: 400,
    };
  }

  const revision = await getCurrentConsentRevision();
  const meta = clientMeta(opts.req);

  await prisma.personalDataConsent.create({
    data: {
      revisionId: revision.id,
      userId: opts.userId ?? null,
      subjectKey: opts.subjectKey ? String(opts.subjectKey).slice(0, 200) : null,
      source: opts.source.slice(0, 64),
      action: (opts.action || "checkbox_accepted").slice(0, 64),
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
  });

  return { ok: true as const, revision };
}

/** Acceptance of the public offer (required before each payment). */
export async function recordOfferAcceptance(opts: {
  req: Request;
  userId: number;
  subjectKey?: string | null;
  source?: string;
  action?: string;
  offerAccepted?: boolean;
  offerVersion?: string;
}) {
  if (!opts.offerAccepted) {
    return {
      ok: false as const,
      error: "Необходимо принять условия публичной оферты",
      status: 400,
    };
  }
  const version = String(opts.offerVersion || "").trim();
  if (version !== CURRENT_OFFER_VERSION) {
    return {
      ok: false as const,
      error: "Устарела редакция оферты. Обновите страницу и подтвердите согласие снова",
      status: 400,
    };
  }

  const revision = await getCurrentOfferRevision();
  const meta = clientMeta(opts.req);

  await prisma.personalDataConsent.create({
    data: {
      revisionId: revision.id,
      userId: opts.userId,
      subjectKey: opts.subjectKey ? String(opts.subjectKey).slice(0, 200) : null,
      source: (opts.source || "payment").slice(0, 64),
      action: (opts.action || "checkbox_accepted").slice(0, 64),
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
  });

  return { ok: true as const, revision };
}
