import nodemailer from "nodemailer";
import { prisma } from "@/server/db/prisma";

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpFrom = process.env.SMTP_FROM || "Vaultora <no-reply@vaultora.local>";

  if (!smtpHost) {
    await prisma.emailOutbox.create({
      data: {
        toEmail: params.to,
        subject: params.subject,
        bodyText: params.text,
        bodyHtml: params.html ?? null,
        status: "LOGGED_LOCAL",
      },
    });
    return { delivered: true, mode: "local_outbox" as const };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });

    await transporter.sendMail({
      from: smtpFrom,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    await prisma.emailOutbox.create({
      data: {
        toEmail: params.to,
        subject: params.subject,
        bodyText: params.text,
        bodyHtml: params.html ?? null,
        status: "SENT",
      },
    });

    return { delivered: true, mode: "smtp" as const };
  } catch (err) {
    await prisma.emailOutbox.create({
      data: {
        toEmail: params.to,
        subject: params.subject,
        bodyText: params.text,
        bodyHtml: params.html ?? null,
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message.slice(0, 300) : "Unknown SMTP error",
      },
    });
    return { delivered: false, mode: "smtp_failed" as const };
  }
}
