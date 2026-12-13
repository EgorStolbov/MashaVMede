import { Router, Request, Response } from "express";
import { prisma } from "../db";
import { authMiddleware } from "../middleware/auth";
import { config, yookassaConfigured } from "../config";
import {
  createYooPayment,
  fulfillSuccessfulPayment,
  syncPaymentFromYoo,
} from "../yookassa";
import { userHasFullCourseAccess, userHasSectionGrant } from "../access";
import { recordOfferAcceptance } from "../legal";
import { purchaseWithPoints } from "../points";

const router = Router();

type PurchaseTargetOk = {
  ok: true;
  course: {
    id: number;
    slug: string;
    title: string;
    price: number;
    isPublished: boolean;
    accessDurationDays: number;
  };
  section: { id: number; title: string; price: number; courseId: number } | null;
  amount: number;
  description: string;
  returnUrl: string;
  subjectKey: string;
};

type PurchaseTargetErr = { ok: false; status: number; message: string };

/** Resolve course/section purchase target and amount (shared by money + points). */
async function resolvePurchaseTarget(
  req: Request,
  opts: { sectionIdRaw: unknown; courseIdRaw: unknown }
): Promise<PurchaseTargetOk | PurchaseTargetErr> {
  const sectionId =
    opts.sectionIdRaw != null && opts.sectionIdRaw !== ""
      ? parseInt(String(opts.sectionIdRaw), 10)
      : NaN;
  const courseIdRaw = parseInt(String(opts.courseIdRaw || ""), 10);

  if (Number.isFinite(sectionId) && sectionId > 0) {
    const sec = await prisma.section.findUnique({
      where: { id: sectionId },
      select: {
        id: true,
        title: true,
        price: true,
        courseId: true,
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            price: true,
            isPublished: true,
            accessDurationDays: true,
          },
        },
      },
    });
    if (!sec || (!sec.course.isPublished && req.user!.role !== "ADMIN")) {
      return { ok: false, status: 404, message: "Модуль не найден" };
    }
    if (sec.price <= 0) {
      return { ok: false, status: 400, message: "Этот модуль нельзя купить отдельно" };
    }
    // Allow repurchase to extend access even when a grant already exists.
    return {
      ok: true,
      course: sec.course,
      section: { id: sec.id, title: sec.title, price: sec.price, courseId: sec.courseId },
      amount: sec.price,
      description: `Модуль: ${sec.title} (${sec.course.title})`,
      returnUrl: `${config.publicUrl}/course/${sec.course.slug}?paid=1&sectionId=${sec.id}`,
      subjectKey: `section:${sec.id}`,
    };
  }

  if (!courseIdRaw) {
    return { ok: false, status: 400, message: "Укажите courseId или sectionId" };
  }
  const found = await prisma.course.findUnique({
    where: { id: courseIdRaw },
    select: {
      id: true,
      slug: true,
      title: true,
      price: true,
      isPublished: true,
      accessDurationDays: true,
      _count: { select: { sections: true } },
    },
  });
  if (!found || (!found.isPublished && req.user!.role !== "ADMIN")) {
    return { ok: false, status: 404, message: "Курс не найден" };
  }
  if (found.price <= 0) {
    return { ok: false, status: 400, message: "Этот пакет модулей нельзя купить онлайн" };
  }
  // Allow repurchase to extend access even when a grant already exists.
  const moduleCount = found._count.sections;
  return {
    ok: true,
    course: {
      id: found.id,
      slug: found.slug,
      title: found.title,
      price: found.price,
      isPublished: found.isPublished,
      accessDurationDays: found.accessDurationDays,
    },
    section: null,
    amount: found.price,
    description:
      moduleCount > 0
        ? `Пакет модулей (${moduleCount}): ${found.title}`
        : `Пакет модулей: ${found.title}`,
    returnUrl: `${config.publicUrl}/course/${found.slug}?paid=1`,
    subjectKey: `course:${found.id}`,
  };
}

router.post("/create", authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!yookassaConfigured()) {
      return res.status(503).json({
        error: "Оплата пока не настроена. Напишите в Telegram «Маша в меде».",
      });
    }

    const resolved = await resolvePurchaseTarget(req, {
      sectionIdRaw: req.body?.sectionId,
      courseIdRaw: req.body?.courseId,
    });
    if (!resolved.ok) {
      return res.status(resolved.status).json({ error: resolved.message });
    }
    const { course, section, amount, description, returnUrl, subjectKey } = resolved;

    const offer = await recordOfferAcceptance({
      req,
      userId: req.user!.id,
      subjectKey,
      source: "payment",
      action: "checkbox_accepted",
      offerAccepted: Boolean(req.body?.offerAccepted),
      offerVersion: String(req.body?.offerVersion || ""),
    });
    if (!offer.ok) {
      return res.status(offer.status).json({ error: offer.error });
    }

    const payment = await prisma.payment.create({
      data: {
        userId: req.user!.id,
        courseId: course.id,
        sectionId: section?.id ?? null,
        amount,
        status: "PENDING",
      },
    });

    try {
      const yoo = await createYooPayment({
        amountRub: amount,
        description: description.slice(0, 128),
        returnUrl,
        metadata: {
          paymentId: String(payment.id),
          userId: String(req.user!.id),
          courseId: String(course.id),
          ...(section ? { sectionId: String(section.id) } : {}),
        },
      });

      const confirmationUrl = yoo.confirmation?.confirmation_url;
      if (!confirmationUrl) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "CANCELED" },
        });
        return res.status(502).json({ error: "Не удалось создать платёж в ЮKassa" });
      }

      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          yookassaId: yoo.id,
          confirmationUrl,
        },
      });

      res.json({
        paymentId: payment.id,
        confirmationUrl,
        amount,
        sectionId: section?.id ?? null,
        accessDurationDays: course.accessDurationDays,
      });
    } catch (err: any) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "CANCELED" },
      });
      console.error("YooKassa create error:", err?.body || err);
      return res.status(502).json({
        error: err?.message || "Ошибка создания платежа",
      });
    }
  } catch (err) {
    console.error("Create payment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Buy course pack or module with internal points (1 point = 1 RUB). */
router.post("/buy-with-points", authMiddleware, async (req: Request, res: Response) => {
  try {
    const resolved = await resolvePurchaseTarget(req, {
      sectionIdRaw: req.body?.sectionId,
      courseIdRaw: req.body?.courseId,
    });
    if (!resolved.ok) {
      return res.status(resolved.status).json({ error: resolved.message });
    }
    const { course, section, amount, subjectKey } = resolved;

    const offer = await recordOfferAcceptance({
      req,
      userId: req.user!.id,
      subjectKey,
      source: "points",
      action: "checkbox_accepted",
      offerAccepted: Boolean(req.body?.offerAccepted),
      offerVersion: String(req.body?.offerVersion || ""),
    });
    if (!offer.ok) {
      return res.status(offer.status).json({ error: offer.error });
    }

    try {
      const result = await purchaseWithPoints({
        userId: req.user!.id,
        courseId: course.id,
        sectionId: section?.id ?? null,
        amount,
        accessDurationDays: course.accessDurationDays,
      });
      res.json({
        ok: true,
        amount,
        points: result.points,
        courseId: course.id,
        sectionId: section?.id ?? null,
        accessDurationDays: course.accessDurationDays,
      });
    } catch (err: any) {
      const status = err?.status || 500;
      if (status < 500) {
        return res.status(status).json({
          error: err.message || "Не удалось оплатить баллами",
          code: err.code,
          points: err.points,
          required: err.required,
        });
      }
      throw err;
    }
  } catch (err) {
    console.error("Buy with points error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** After return from YooKassa — confirm and grant access if paid. */
router.post("/confirm", authMiddleware, async (req: Request, res: Response) => {
  try {
    const paymentId = parseInt(String(req.body?.paymentId || ""), 10);
    const courseId = parseInt(String(req.body?.courseId || ""), 10);
    const sectionId = parseInt(String(req.body?.sectionId || ""), 10);

    let payment = paymentId
      ? await prisma.payment.findFirst({
          where: { id: paymentId, userId: req.user!.id },
        })
      : sectionId
        ? await prisma.payment.findFirst({
            where: {
              userId: req.user!.id,
              sectionId,
              status: { in: ["PENDING", "SUCCEEDED"] },
            },
            orderBy: { createdAt: "desc" },
          })
        : courseId
          ? await prisma.payment.findFirst({
              where: {
                userId: req.user!.id,
                courseId,
                sectionId: null,
                status: { in: ["PENDING", "SUCCEEDED"] },
              },
              orderBy: { createdAt: "desc" },
            })
          : null;

    if (!payment) {
      return res.status(404).json({ error: "Платёж не найден" });
    }

    if (payment.yookassaId) {
      await syncPaymentFromYoo(payment.yookassaId);
      payment = await prisma.payment.findUnique({ where: { id: payment.id } });
    }

    const fullAccess = await userHasFullCourseAccess(req.user!, payment!.courseId);
    const sectionAccess = payment!.sectionId
      ? await userHasSectionGrant(req.user!.id, payment!.sectionId)
      : false;

    res.json({
      status: payment!.status,
      fullAccess,
      sectionAccess,
      courseId: payment!.courseId,
      sectionId: payment!.sectionId,
    });
  } catch (err) {
    console.error("Confirm payment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** YooKassa HTTP notifications (no auth). */
router.post("/webhook", async (req: Request, res: Response) => {
  try {
    const event = req.body?.event;
    const object = req.body?.object;
    if (!object?.id) {
      return res.status(200).json({ ok: true });
    }

    if (event === "payment.succeeded") {
      const local = await prisma.payment.findUnique({
        where: { yookassaId: object.id },
      });
      if (local) {
        await fulfillSuccessfulPayment(local.id);
      } else if (object.metadata?.paymentId) {
        const id = parseInt(String(object.metadata.paymentId), 10);
        if (id) {
          const byMeta = await prisma.payment.findUnique({ where: { id } });
          if (byMeta) {
            if (!byMeta.yookassaId) {
              await prisma.payment.update({
                where: { id: byMeta.id },
                data: { yookassaId: object.id },
              });
            }
            await fulfillSuccessfulPayment(byMeta.id);
          }
        }
      }
    } else if (event === "payment.canceled") {
      await prisma.payment.updateMany({
        where: { yookassaId: object.id, status: "PENDING" },
        data: { status: "CANCELED" },
      });
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("YooKassa webhook error:", err);
    res.status(200).json({ ok: true });
  }
});

export default router;
