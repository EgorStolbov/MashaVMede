import { Router, Request, Response } from "express";
import { prisma } from "../db";
import { authMiddleware } from "../middleware/auth";
import { recordConsentAcceptance } from "../legal";

const router = Router();
router.use(authMiddleware);

const ticketInclude = {
  user: { select: { id: true, username: true } },
  messages: {
    orderBy: { createdAt: "asc" as const },
    include: {
      author: { select: { id: true, username: true, role: true } },
    },
  },
  _count: { select: { messages: true } },
};

router.get("/tickets", async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));

    const where = { userId: req.user!.id };

    const [tickets, total] = await Promise.all([
      prisma.supportTicket.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { messages: true } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { author: { select: { id: true, username: true, role: true } } },
          },
        },
      }),
      prisma.supportTicket.count({ where }),
    ]);

    res.json({ tickets, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("List support tickets error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tickets", async (req: Request, res: Response) => {
  try {
    const { subject, body, consentAccepted, consentVersion } = req.body as {
      subject?: string;
      body?: string;
      consentAccepted?: boolean;
      consentVersion?: string;
    };
    const subjectTrim = String(subject || "").trim();
    const bodyTrim = String(body || "").trim();

    if (!subjectTrim || subjectTrim.length < 3) {
      return res.status(400).json({ error: "Тема — минимум 3 символа" });
    }
    if (!bodyTrim || bodyTrim.length < 10) {
      return res.status(400).json({ error: "Сообщение — минимум 10 символов" });
    }

    const consent = await recordConsentAcceptance({
      req,
      userId: req.user!.id,
      subjectKey: `user:${req.user!.id}`,
      source: "support_ticket",
      action: "checkbox_accepted",
      consentAccepted: Boolean(consentAccepted),
      consentVersion: String(consentVersion || ""),
    });
    if (!consent.ok) {
      return res.status(consent.status).json({ error: consent.error });
    }

    const ticket = await prisma.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({
        data: {
          userId: req.user!.id,
          subject: subjectTrim.slice(0, 200),
        },
      });
      await tx.supportTicketMessage.create({
        data: {
          ticketId: created.id,
          authorId: req.user!.id,
          body: bodyTrim,
          isStaff: false,
        },
      });
      return tx.supportTicket.findUnique({
        where: { id: created.id },
        include: ticketInclude,
      });
    });

    res.json(ticket);
  } catch (err) {
    console.error("Create support ticket error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tickets/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const ticket = await prisma.supportTicket.findFirst({
      where: { id, userId: req.user!.id },
      include: ticketInclude,
    });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    res.json(ticket);
  } catch (err) {
    console.error("Get support ticket error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tickets/:id/messages", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const bodyTrim = String(req.body.body || "").trim();
    if (!bodyTrim || bodyTrim.length < 1) {
      return res.status(400).json({ error: "Введите сообщение" });
    }

    const ticket = await prisma.supportTicket.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    if (ticket.status === "CLOSED") {
      return res.status(400).json({ error: "Тикет закрыт. Создайте новое обращение." });
    }

    await prisma.supportTicketMessage.create({
      data: {
        ticketId: id,
        authorId: req.user!.id,
        body: bodyTrim,
        isStaff: false,
      },
    });

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: { status: "OPEN", updatedAt: new Date() },
      include: ticketInclude,
    });

    res.json(updated);
  } catch (err) {
    console.error("Reply support ticket error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
