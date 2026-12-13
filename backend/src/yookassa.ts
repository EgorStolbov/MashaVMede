import { randomUUID } from "crypto";
import { config, yookassaConfigured } from "./config";
import { prisma } from "./db";

const YOOKASSA_API = "https://api.yookassa.ru/v3";

export type YooPayment = {
  id: string;
  status: string;
  paid?: boolean;
  amount?: { value: string; currency: string };
  confirmation?: { type: string; confirmation_url?: string };
  metadata?: Record<string, string>;
};

async function yooRequest(path: string, init: RequestInit & { idempotenceKey?: string } = {}) {
  if (!yookassaConfigured()) {
    throw new Error("YooKassa is not configured");
  }
  const { idempotenceKey, headers, ...rest } = init;
  const auth = Buffer.from(`${config.yookassaShopId}:${config.yookassaSecretKey}`).toString("base64");
  const res = await fetch(`${YOOKASSA_API}${path}`, {
    ...rest,
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      ...(idempotenceKey ? { "Idempotence-Key": idempotenceKey } : {}),
      ...(headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as any)?.description || (data as any)?.message || `YooKassa HTTP ${res.status}`;
    const err = new Error(msg) as Error & { status?: number; body?: unknown };
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data as YooPayment;
}

export async function createYooPayment(opts: {
  amountRub: number;
  description: string;
  returnUrl: string;
  metadata: Record<string, string>;
}): Promise<YooPayment> {
  const value = opts.amountRub.toFixed(2);
  return yooRequest("/payments", {
    method: "POST",
    idempotenceKey: randomUUID(),
    body: JSON.stringify({
      amount: { value, currency: "RUB" },
      capture: true,
      confirmation: {
        type: "redirect",
        return_url: opts.returnUrl,
      },
      description: opts.description.slice(0, 128),
      metadata: opts.metadata,
    }),
  });
}

export async function getYooPayment(yookassaId: string): Promise<YooPayment> {
  return yooRequest(`/payments/${encodeURIComponent(yookassaId)}`, { method: "GET" });
}

async function recordYooPurchase(
  tx: any,
  opts: {
    userId: number;
    courseId: number;
    sectionId?: number | null;
    amount: number;
    yookassaId: string | null;
  }
) {
  if (!opts.yookassaId) return;
  const note = `yookassa:${opts.yookassaId}`;
  const dup = await tx.purchase.findFirst({ where: { note } });
  if (dup) return;
  await tx.purchase.create({
    data: {
      userId: opts.userId,
      courseId: opts.courseId,
      sectionId: opts.sectionId ?? null,
      amount: opts.amount,
      note,
    },
  });
}

/** Grant / extend full course or single module access (idempotent by yookassa payment). */
export async function fulfillSuccessfulPayment(paymentDbId: number) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentDbId },
    include: {
      course: { select: { id: true, accessDurationDays: true, title: true } },
      section: { select: { id: true, title: true } },
    },
  });
  if (!payment) return null;
  if (payment.status === "SUCCEEDED") return payment;

  const days = Math.max(1, payment.course.accessDurationDays || 60);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    if (payment.sectionId) {
      const existing = await tx.userSectionGrant.findUnique({
        where: {
          userId_sectionId: { userId: payment.userId, sectionId: payment.sectionId },
        },
      });

      let base = now;
      if (existing?.expiresAt && existing.expiresAt > now) {
        base = existing.expiresAt;
      }
      const expiresAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

      if (existing) {
        await tx.userSectionGrant.update({
          where: { id: existing.id },
          data: { expiresAt, grantedAt: now },
        });
      } else {
        await tx.userSectionGrant.create({
          data: {
            userId: payment.userId,
            sectionId: payment.sectionId,
            expiresAt,
          },
        });
      }

      await recordYooPurchase(tx, {
        userId: payment.userId,
        courseId: payment.courseId,
        sectionId: payment.sectionId,
        amount: payment.amount,
        yookassaId: payment.yookassaId,
      });
    } else {
      const existing = await tx.userCourse.findUnique({
        where: {
          userId_courseId: { userId: payment.userId, courseId: payment.courseId },
        },
      });

      let base = now;
      if (existing?.expiresAt && existing.expiresAt > now) {
        base = existing.expiresAt;
      }
      const expiresAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

      if (existing) {
        await tx.userCourse.update({
          where: { id: existing.id },
          data: { expiresAt, grantedAt: now },
        });
      } else {
        await tx.userCourse.create({
          data: {
            userId: payment.userId,
            courseId: payment.courseId,
            expiresAt,
          },
        });
      }

      await recordYooPurchase(tx, {
        userId: payment.userId,
        courseId: payment.courseId,
        sectionId: null,
        amount: payment.amount,
        yookassaId: payment.yookassaId,
      });
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "SUCCEEDED" },
    });
  });

  return prisma.payment.findUnique({ where: { id: paymentDbId } });
}

export async function syncPaymentFromYoo(yookassaId: string) {
  const remote = await getYooPayment(yookassaId);
  const local = await prisma.payment.findUnique({ where: { yookassaId } });
  if (!local) return { remote, local: null };

  if (remote.status === "succeeded" || remote.paid) {
    await fulfillSuccessfulPayment(local.id);
  } else if (remote.status === "canceled") {
    if (local.status === "PENDING") {
      await prisma.payment.update({
        where: { id: local.id },
        data: { status: "CANCELED" },
      });
    }
  }

  return {
    remote,
    local: await prisma.payment.findUnique({ where: { id: local.id } }),
  };
}
