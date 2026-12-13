import { Router, Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "../db";
import { config } from "../config";
import { authMiddleware, AuthUser } from "../middleware/auth";
import { assertAndBindDevice, deviceIdFromRequest } from "../devices";
import { sendVerificationEmail, sendPasswordResetEmail } from "../mail";
import { recordConsentAcceptance } from "../legal";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

function generateToken(user: AuthUser) {
  return jwt.sign(user, config.jwtSecret, { expiresIn: "30d" });
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

async function bindDeviceOrFail(req: Request, res: Response, userId: number): Promise<boolean> {
  const deviceId = deviceIdFromRequest(req);
  if (!deviceId) {
    res.status(400).json({ error: "Не удалось определить устройство. Обновите страницу и попробуйте снова." });
    return false;
  }
  const result = await assertAndBindDevice(userId, deviceId, req.headers["user-agent"] || null);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return false;
  }
  return true;
}

async function createAndSendVerification(userId: number, email: string) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + VERIFY_TTL_MS);

  await prisma.emailVerificationToken.deleteMany({ where: { userId } });
  await prisma.emailVerificationToken.create({
    data: { userId, token, expiresAt },
  });

  const verifyUrl = `${config.publicUrl}/verify-email?token=${token}`;
  await sendVerificationEmail(email, verifyUrl);
}

router.post("/register", async (req: Request, res: Response) => {
  try {
    const { username, email, password, consentAccepted, consentVersion } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: "Укажите имя пользователя, почту и пароль" });
    }

    const usernameTrim = String(username).trim();
    const emailNorm = normalizeEmail(String(email));

    if (usernameTrim.length < 3) {
      return res.status(400).json({ error: "Имя пользователя — минимум 3 символа" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Пароль — минимум 6 символов" });
    }
    if (!EMAIL_RE.test(emailNorm)) {
      return res.status(400).json({ error: "Некорректный адрес почты" });
    }

    const existingUsername = await prisma.user.findUnique({ where: { username: usernameTrim } });
    if (existingUsername) {
      return res.status(409).json({ error: "Это имя пользователя уже занято" });
    }

    const existingEmail = await prisma.user.findUnique({ where: { email: emailNorm } });
    if (existingEmail) {
      return res.status(409).json({ error: "Эта почта уже зарегистрирована" });
    }

    const consent = await recordConsentAcceptance({
      req,
      subjectKey: emailNorm,
      source: "register",
      action: "checkbox_accepted",
      consentAccepted: Boolean(consentAccepted),
      consentVersion: String(consentVersion || ""),
    });
    if (!consent.ok) {
      return res.status(consent.status).json({ error: consent.error });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { generateReferralCode } = await import("../referral");
    let referralCode = generateReferralCode();
    let user;
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        user = await prisma.user.create({
          data: {
            username: usernameTrim,
            email: emailNorm,
            emailVerified: false,
            passwordHash,
            referralCode,
          },
        });
        break;
      } catch (e: any) {
        if (e?.code === "P2002" && String(e?.meta?.target || "").includes("referral")) {
          referralCode = generateReferralCode();
          continue;
        }
        throw e;
      }
    }
    if (!user) {
      return res.status(500).json({ error: "Не удалось создать аккаунт" });
    }

    await prisma.personalDataConsent.updateMany({
      where: {
        revisionId: consent.revision.id,
        userId: null,
        subjectKey: emailNorm,
        source: "register",
      },
      data: { userId: user.id },
    });

    try {
      await createAndSendVerification(user.id, emailNorm);
    } catch (mailErr) {
      console.error("Send verification email error:", mailErr);
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
      return res.status(503).json({
        error: "Не удалось отправить письмо подтверждения. Попробуйте позже или проверьте настройки SMTP.",
      });
    }

    res.json({
      ok: true,
      needsVerification: true,
      email: emailNorm,
      message: "Аккаунт создан. Проверьте почту и перейдите по ссылке для подтверждения.",
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login", async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password required" });
    }

    const login = String(username).trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: login },
          { email: normalizeEmail(login) },
        ],
      },
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (user.email && !user.emailVerified) {
      return res.status(403).json({
        error: "Подтвердите почту по ссылке из письма",
        code: "EMAIL_NOT_VERIFIED",
        email: user.email,
      });
    }

    if (!(await bindDeviceOrFail(req, res, user.id))) return;

    const token = generateToken({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email,
        points: user.points ?? 0,
        referralCode: user.referralCode ?? null,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/verify-email", async (req: Request, res: Response) => {
  try {
    const token = String(req.query.token || "").trim();
    if (!token) {
      return res.status(400).json({ error: "Токен не указан" });
    }

    const row = await prisma.emailVerificationToken.findUnique({
      where: { token },
      include: { user: true },
    });
    if (!row) {
      return res.status(400).json({ error: "Ссылка недействительна или уже использована" });
    }
    if (row.expiresAt.getTime() < Date.now()) {
      await prisma.emailVerificationToken.delete({ where: { id: row.id } }).catch(() => {});
      return res.status(400).json({ error: "Срок действия ссылки истёк. Запросите новое письмо." });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: row.userId },
        data: { emailVerified: true },
      }),
      prisma.emailVerificationToken.deleteMany({ where: { userId: row.userId } }),
    ]);

    res.json({
      ok: true,
      message: "Почта подтверждена. Теперь можно войти.",
      username: row.user.username,
    });
  } catch (err) {
    console.error("Verify email error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/resend-verification", async (req: Request, res: Response) => {
  try {
    const emailNorm = normalizeEmail(String(req.body.email || ""));
    if (!EMAIL_RE.test(emailNorm)) {
      return res.status(400).json({ error: "Укажите корректный адрес почты" });
    }

    const user = await prisma.user.findUnique({ where: { email: emailNorm } });
    // Don't reveal whether email exists
    if (!user || user.emailVerified) {
      return res.json({
        ok: true,
        message: "Если аккаунт существует и не подтверждён, мы отправили письмо.",
      });
    }

    try {
      await createAndSendVerification(user.id, emailNorm);
    } catch (mailErr) {
      console.error("Resend verification error:", mailErr);
      return res.status(503).json({ error: "Не удалось отправить письмо. Попробуйте позже." });
    }

    res.json({
      ok: true,
      message: "Если аккаунт существует и не подтверждён, мы отправили письмо.",
    });
  } catch (err) {
    console.error("Resend verification error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/me", authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        username: true,
        role: true,
        email: true,
        emailVerified: true,
        createdAt: true,
        points: true,
        referralCode: true,
        maxDevices: true,
        _count: { select: { devices: true } },
      },
    });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    const { _count, ...rest } = user;
    const payload = {
      ...rest,
      deviceCount: _count.devices,
    };
    if (!user.referralCode) {
      const { ensureUserReferralCode } = await import("../referral");
      const code = await ensureUserReferralCode(user.id);
      res.json({ ...payload, referralCode: code });
      return;
    }
    res.json(payload);
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/change-password", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: "Заполните все поля" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Новый пароль — минимум 6 символов" });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: "Новые пароли не совпадают" });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ error: "Новый пароль должен отличаться от текущего" });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: "Неверный текущий пароль" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Request password reset email. Always returns ok (no email enumeration). */
router.post("/forgot-password", async (req: Request, res: Response) => {
  try {
    const emailNorm = normalizeEmail(String(req.body.email || ""));
    if (!EMAIL_RE.test(emailNorm)) {
      return res.status(400).json({ error: "Укажите корректный email" });
    }

    const user = await prisma.user.findUnique({ where: { email: emailNorm } });
    // Only send if account exists and email is verified (or legacy without emailVerified gate for verified emails)
    if (user?.email && user.emailVerified) {
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + RESET_TTL_MS);
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await prisma.passwordResetToken.create({
        data: { userId: user.id, token, expiresAt },
      });
      const resetUrl = `${config.publicUrl}/reset-password?token=${token}`;
      try {
        await sendPasswordResetEmail(emailNorm, resetUrl);
      } catch (mailErr) {
        console.error("Send password reset error:", mailErr);
        return res.status(500).json({
          error: "Не удалось отправить письмо. Попробуйте позже.",
        });
      }
    }

    res.json({
      ok: true,
      message: "Если этот email зарегистрирован, мы отправили ссылку для сброса пароля.",
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/reset-password", async (req: Request, res: Response) => {
  try {
    const token = String(req.body.token || "").trim();
    const { password, confirmPassword } = req.body as {
      password?: string;
      confirmPassword?: string;
    };

    if (!token) {
      return res.status(400).json({ error: "Нет токена сброса" });
    }
    if (!password || !confirmPassword) {
      return res.status(400).json({ error: "Заполните все поля" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Пароль — минимум 6 символов" });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: "Пароли не совпадают" });
    }

    const row = await prisma.passwordResetToken.findUnique({ where: { token } });
    if (!row || row.expiresAt < new Date()) {
      if (row) {
        await prisma.passwordResetToken.delete({ where: { id: row.id } }).catch(() => {});
      }
      return res.status(400).json({ error: "Ссылка недействительна или истекла. Запросите сброс снова." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: row.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.deleteMany({ where: { userId: row.userId } }),
    ]);

    res.json({ ok: true, message: "Пароль обновлён. Теперь можно войти." });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/me", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { password } = req.body as { password?: string };
    if (!password) {
      return res.status(400).json({ error: "Введите пароль для подтверждения" });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: "Неверный пароль" });
    }

    if (user.role === "ADMIN") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        return res.status(400).json({
          error: "Нельзя удалить последнего администратора",
        });
      }
    }

    await prisma.user.delete({ where: { id: user.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete account error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
