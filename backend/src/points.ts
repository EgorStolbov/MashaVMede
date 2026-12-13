import { prisma } from "./db";

/** Grant / extend full course or single module access and deduct points (1 point = 1 RUB). */
export async function purchaseWithPoints(opts: {
  userId: number;
  courseId: number;
  sectionId?: number | null;
  amount: number;
  accessDurationDays: number;
}) {
  const amount = Math.max(0, Math.round(opts.amount));
  if (amount <= 0) {
    throw Object.assign(new Error("Сумма покупки должна быть больше нуля"), { status: 400 });
  }

  const days = Math.max(1, opts.accessDurationDays || 60);
  const now = new Date();
  const sectionId = opts.sectionId ?? null;

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: opts.userId },
      select: { id: true, points: true },
    });
    if (!user) {
      throw Object.assign(new Error("Пользователь не найден"), { status: 404 });
    }
    if (user.points < amount) {
      throw Object.assign(
        new Error(`Недостаточно баллов. Нужно ${amount}, на счёте ${user.points}`),
        { status: 400, code: "INSUFFICIENT_POINTS", points: user.points, required: amount }
      );
    }

    const balanceAfter = user.points - amount;
    await tx.user.update({
      where: { id: opts.userId },
      data: { points: balanceAfter },
    });

    if (sectionId) {
      const existing = await tx.userSectionGrant.findUnique({
        where: {
          userId_sectionId: { userId: opts.userId, sectionId },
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
            userId: opts.userId,
            sectionId,
            expiresAt,
          },
        });
      }

      await tx.purchase.create({
        data: {
          userId: opts.userId,
          courseId: opts.courseId,
          sectionId,
          amount,
          note: `points:${amount}`,
        },
      });

      await tx.pointTransaction.create({
        data: {
          userId: opts.userId,
          delta: -amount,
          balanceAfter,
          type: "PURCHASE_SECTION",
          note: `Покупка модуля #${sectionId}`,
          courseId: opts.courseId,
          sectionId,
        },
      });
    } else {
      const existing = await tx.userCourse.findUnique({
        where: {
          userId_courseId: { userId: opts.userId, courseId: opts.courseId },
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
            userId: opts.userId,
            courseId: opts.courseId,
            expiresAt,
          },
        });
      }

      await tx.purchase.create({
        data: {
          userId: opts.userId,
          courseId: opts.courseId,
          sectionId: null,
          amount,
          note: `points:${amount}`,
        },
      });

      await tx.pointTransaction.create({
        data: {
          userId: opts.userId,
          delta: -amount,
          balanceAfter,
          type: "PURCHASE_COURSE",
          note: `Покупка пакета курса #${opts.courseId}`,
          courseId: opts.courseId,
        },
      });
    }

    return { points: balanceAfter, amount };
  });
}

/** Admin: add or subtract points. delta can be negative. */
export async function adjustUserPoints(opts: {
  userId: number;
  delta: number;
  note?: string;
  createdBy: number;
}) {
  const delta = Math.round(opts.delta);
  if (!delta) {
    throw Object.assign(new Error("Укажите ненулевое изменение баллов"), { status: 400 });
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: opts.userId },
      select: { id: true, points: true },
    });
    if (!user) {
      throw Object.assign(new Error("Пользователь не найден"), { status: 404 });
    }

    const balanceAfter = user.points + delta;
    if (balanceAfter < 0) {
      throw Object.assign(
        new Error(`Нельзя уйти в минус. Сейчас ${user.points} баллов`),
        { status: 400 }
      );
    }

    await tx.user.update({
      where: { id: opts.userId },
      data: { points: balanceAfter },
    });

    const txRow = await tx.pointTransaction.create({
      data: {
        userId: opts.userId,
        delta,
        balanceAfter,
        type: "ADMIN_ADJUST",
        note: opts.note?.trim() || null,
        createdBy: opts.createdBy,
      },
    });

    return { points: balanceAfter, transaction: txRow };
  });
}
