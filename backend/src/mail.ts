import nodemailer from "nodemailer";
import { config, smtpConfigured } from "./config";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!smtpConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
      ...(config.smtp.tlsServerName
        ? { tls: { servername: config.smtp.tlsServerName } }
        : {}),
    });
  }
  return transporter;
}

export async function sendVerificationEmail(email: string, verifyUrl: string): Promise<void> {
  const subject = "Подтверждение почты — mashavmede.ru";
  const text = [
    "Здравствуйте!",
    "",
    "Вы зарегистрировались на mashavmede.ru.",
    "Чтобы подтвердить адрес электронной почты, перейдите по ссылке:",
    verifyUrl,
    "",
    "Ссылка действует 24 часа.",
    "Если вы не регистрировались, просто проигнорируйте это письмо.",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #2563eb; margin-bottom: 8px;">mashavmede.ru</h2>
      <p>Здравствуйте!</p>
      <p>Вы зарегистрировались на сайте. Подтвердите адрес электронной почты:</p>
      <p style="margin: 24px 0;">
        <a href="${verifyUrl}" style="display: inline-block; background: #2563eb; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600;">
          Подтвердить почту
        </a>
      </p>
      <p style="color: #64748b; font-size: 13px;">Или откройте ссылку вручную:<br/>
        <a href="${verifyUrl}" style="color: #2563eb; word-break: break-all;">${verifyUrl}</a>
      </p>
      <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">Ссылка действует 24 часа. Если вы не регистрировались — проигнорируйте письмо.</p>
    </div>
  `;

  const transport = getTransporter();
  if (!transport) {
    console.warn("[mail] SMTP not configured. Verification link:", verifyUrl);
    return;
  }

  await transport.sendMail({
    from: config.smtp.from,
    to: email,
    subject,
    text,
    html,
  });
}

export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<void> {
  const subject = "Сброс пароля — mashavmede.ru";
  const text = [
    "Здравствуйте!",
    "",
    "Вы запросили сброс пароля на mashavmede.ru.",
    "Чтобы задать новый пароль, перейдите по ссылке:",
    resetUrl,
    "",
    "Ссылка действует 1 час.",
    "Если вы не запрашивали сброс — просто проигнорируйте это письмо.",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #2563eb; margin-bottom: 8px;">mashavmede.ru</h2>
      <p>Здравствуйте!</p>
      <p>Вы запросили сброс пароля. Нажмите кнопку, чтобы задать новый:</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600;">
          Задать новый пароль
        </a>
      </p>
      <p style="color: #64748b; font-size: 13px;">Или откройте ссылку вручную:<br/>
        <a href="${resetUrl}" style="color: #2563eb; word-break: break-all;">${resetUrl}</a>
      </p>
      <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">Ссылка действует 1 час. Если вы не запрашивали сброс — проигнорируйте письмо.</p>
    </div>
  `;

  const transport = getTransporter();
  if (!transport) {
    console.warn("[mail] SMTP not configured. Password reset link:", resetUrl);
    return;
  }

  await transport.sendMail({
    from: config.smtp.from,
    to: email,
    subject,
    text,
    html,
  });
}
