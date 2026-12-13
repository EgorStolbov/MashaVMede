import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { prisma } from "../db";

export interface AuthUser {
  id: number;
  username: string;
  role: "ADMIN" | "USER" | "TESTER";
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const lastActiveTouched = new Map<number, number>();

function touchLastActive(userId: number) {
  const now = Date.now();
  const prev = lastActiveTouched.get(userId) || 0;
  if (now - prev < 60_000) return;
  lastActiveTouched.set(userId, now);
  prisma.user
    .update({ where: { id: userId }, data: { lastActiveAt: new Date() } })
    .catch(() => {});
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided" });
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, config.jwtSecret) as AuthUser;
    if (!payload?.id || !payload?.role) {
      return res.status(401).json({ error: "Invalid token" });
    }
    req.user = payload;
    touchLastActive(payload.id);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

/** Attach user if token present; never fail the request. */
export function optionalAuthMiddleware(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next();
  }
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as AuthUser;
    if (payload?.id && payload?.role) {
      req.user = payload;
      touchLastActive(payload.id);
    }
  } catch {
    // ignore
  }
  next();
}

export async function adminMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(403).json({ error: "Admin access required" });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, username: true, role: true },
    });
    if (!user || user.role !== "ADMIN") {
      return res.status(403).json({ error: "Admin access required" });
    }
    req.user = { id: user.id, username: user.username, role: user.role };
    next();
  } catch (err) {
    console.error("adminMiddleware error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

export async function editorMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(403).json({ error: "Editor access required" });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, username: true, role: true },
    });
    if (!user || (user.role !== "ADMIN" && user.role !== "TESTER")) {
      return res.status(403).json({ error: "Editor access required" });
    }
    req.user = { id: user.id, username: user.username, role: user.role };
    next();
  } catch (err) {
    console.error("editorMiddleware error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
