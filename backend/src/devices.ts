import { Request } from "express";
import { prisma } from "./db";

export const DEFAULT_MAX_DEVICES = 5;

export function normalizeDeviceId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (id.length < 8 || id.length > 128) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  return id;
}

export function deviceIdFromRequest(req: Request): string | null {
  const fromBody = normalizeDeviceId(req.body?.deviceId);
  if (fromBody) return fromBody;
  return normalizeDeviceId(req.headers["x-device-id"]);
}

/** Effective device limit: null = unlimited. */
export function effectiveMaxDevices(user: { role: string; maxDevices: number | null }): number | null {
  if (user.role === "ADMIN") return null;
  if (user.maxDevices == null) return null;
  return Math.max(0, user.maxDevices);
}

/**
 * Bind device on login/register, or reject if limit reached.
 */
export async function assertAndBindDevice(
  userId: number,
  deviceId: string,
  userAgent?: string | null
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, maxDevices: true },
  });
  if (!user) {
    return { ok: false, status: 404, error: "Пользователь не найден" };
  }

  const existing = await prisma.userDevice.findUnique({
    where: { userId_deviceId: { userId, deviceId } },
  });

  if (existing) {
    await prisma.userDevice.update({
      where: { id: existing.id },
      data: {
        lastSeenAt: new Date(),
        ...(userAgent ? { userAgent: userAgent.slice(0, 500) } : {}),
      },
    });
    return { ok: true };
  }

  const limit = effectiveMaxDevices(user);
  if (limit != null) {
    const count = await prisma.userDevice.count({ where: { userId } });
    if (count >= limit) {
      return {
        ok: false,
        status: 403,
        error: `Достигнут лимит устройств (${limit}). На этот аккаунт уже вошли с ${limit} устройств — новые устройства не допускаются. Обратитесь в поддержку, если нужен доступ с другого устройства.`,
      };
    }
  }

  await prisma.userDevice.create({
    data: {
      userId,
      deviceId,
      userAgent: userAgent ? userAgent.slice(0, 500) : null,
    },
  });
  return { ok: true };
}
