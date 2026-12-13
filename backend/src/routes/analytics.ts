import { Router, Request, Response } from "express";
import { prisma } from "../db";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/auth";

const router = Router();

function getSessionId(req: Request): string {
  const fromHeader = (req.headers["x-session-id"] as string | undefined)?.trim();
  if (fromHeader && fromHeader.length <= 64) return fromHeader;
  return `anon-${req.ip || "unknown"}`;
}

/** Public pageview beacon (throttled per session+path). */
router.post("/pageview", optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const path = String(req.body?.path || "/").slice(0, 200);
    const sessionId = getSessionId(req);
    const userId = req.user?.id ?? null;

    const since = new Date(Date.now() - 5 * 60 * 1000);
    const recent = await prisma.siteVisit.findFirst({
      where: {
        sessionId,
        path,
        createdAt: { gte: since },
      },
      select: { id: true },
    });

    if (!recent) {
      await prisma.siteVisit.create({
        data: { path, sessionId, userId },
      });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Pageview error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
