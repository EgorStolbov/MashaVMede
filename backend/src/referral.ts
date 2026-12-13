import { randomBytes } from "crypto";
import { prisma } from "./db";

export const REFERRAL_REWARD_POINTS = 200;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Short unique referral code, e.g. MV-K7H2QX. */
export function generateReferralCode(): string {
  const bytes = randomBytes(6);
  let body = "";
  for (let i = 0; i < 6; i++) {
    body += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  }
  return `MV-${body}`;
}

export async function ensureUserReferralCode(userId: number): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { referralCode: true },
  });
  if (existing?.referralCode) return existing.referralCode;

  for (let attempt = 0; attempt < 12; attempt++) {
    const code = generateReferralCode();
    try {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { referralCode: code },
        select: { referralCode: true },
      });
      if (updated.referralCode) return updated.referralCode;
    } catch {
      // unique collision — retry
    }
  }
  throw new Error("Не удалось сгенерировать реферальный код");
}

/** Assign codes to all users missing one (startup backfill). */
export async function backfillReferralCodes() {
  const users = await prisma.user.findMany({
    where: { OR: [{ referralCode: null }, { referralCode: "" }] },
    select: { id: true },
  });
  let n = 0;
  for (const u of users) {
    await ensureUserReferralCode(u.id);
    n++;
  }
  if (n > 0) console.log(`Backfilled referral codes for ${n} user(s)`);
}

/**
 * Admin marks that a buyer applied someone's referral code → owner +200 points.
 * Each buyer may apply only one code ever; the same code may be used by many buyers.
 */
export async function redeemReferralCode(opts: {
  code: string;
  buyerId: number;
  activatedBy: number;
  note?: string;
}) {
  const code = String(opts.code || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!code) {
    throw Object.assign(new Error("Укажите реферальный код"), { status: 400 });
  }

  const owner = await prisma.user.findFirst({
    where: { referralCode: { equals: code, mode: "insensitive" } },
    select: { id: true, username: true, referralCode: true, points: true },
  });
  if (!owner || !owner.referralCode) {
    throw Object.assign(new Error("Реферальный код не найден"), { status: 404 });
  }
  if (owner.id === opts.buyerId) {
    throw Object.assign(new Error("Нельзя активировать свой собственный код"), { status: 400 });
  }

  const buyer = await prisma.user.findUnique({
    where: { id: opts.buyerId },
    select: { id: true, username: true },
  });
  if (!buyer) {
    throw Object.assign(new Error("Покупатель не найден"), { status: 404 });
  }

  const alreadyUsed = await prisma.referralRedemption.findUnique({
    where: { buyerId: opts.buyerId },
    include: { owner: { select: { username: true, referralCode: true } } },
  });
  if (alreadyUsed) {
    throw Object.assign(
      new Error(
        `Этот пользователь уже применил реферальный код «${alreadyUsed.owner.referralCode}» (${alreadyUsed.owner.username})`
      ),
      { status: 400 }
    );
  }

  const reward = REFERRAL_REWARD_POINTS;

  return prisma.$transaction(async (tx) => {
    const ownerRow = await tx.user.findUnique({
      where: { id: owner.id },
      select: { points: true },
    });
    if (!ownerRow) {
      throw Object.assign(new Error("Владелец кода не найден"), { status: 404 });
    }
    const balanceAfter = ownerRow.points + reward;

    await tx.user.update({
      where: { id: owner.id },
      data: { points: balanceAfter },
    });

    await tx.pointTransaction.create({
      data: {
        userId: owner.id,
        delta: reward,
        balanceAfter,
        type: "REFERRAL_REWARD",
        note:
          opts.note?.trim() ||
          `Реферал: покупатель «${buyer.username}», код ${owner.referralCode}`,
        createdBy: opts.activatedBy,
      },
    });

    const redemption = await tx.referralRedemption.create({
      data: {
        code: owner.referralCode!,
        ownerId: owner.id,
        buyerId: opts.buyerId,
        activatedBy: opts.activatedBy,
        pointsAwarded: reward,
        note: opts.note?.trim() || null,
      },
    });

    return {
      redemption,
      owner: {
        id: owner.id,
        username: owner.username,
        referralCode: owner.referralCode,
        points: balanceAfter,
      },
      buyer: { id: buyer.id, username: buyer.username },
      pointsAwarded: reward,
    };
  });
}
