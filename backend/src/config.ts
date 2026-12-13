export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  jwtSecret: process.env.JWT_SECRET || "dev_secret_change_me",
  uploadDir: process.env.UPLOAD_DIR || "./uploads",
  databaseUrl: process.env.DATABASE_URL || "",
  publicUrl: (process.env.PUBLIC_URL || "https://mashavmede.ru").replace(/\/$/, ""),
  yookassaShopId: process.env.YOOKASSA_SHOP_ID || "",
  yookassaSecretKey: process.env.YOOKASSA_SECRET_KEY || "",
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_SECURE === "true" || process.env.SMTP_SECURE === "1",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@mashavmede.ru",
    /** When using a local TCP relay, set to real SMTP host for TLS cert validation. */
    tlsServerName: process.env.SMTP_TLS_SERVERNAME || undefined,
  },
};

export function yookassaConfigured(): boolean {
  return Boolean(config.yookassaShopId && config.yookassaSecretKey);
}

export function smtpConfigured(): boolean {
  return Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);
}
