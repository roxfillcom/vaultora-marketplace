import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { sha256Hex } from "@/server/auth/crypto";
import { assertSameOrigin } from "@/server/rbac/guards";

const schema = z.object({ token: z.string().min(16) });

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification token" }, { status: 400 });
  }

  const tokenHash = sha256Hex(parsed.data.token);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !record ||
    record.consumedAt ||
    record.expiresAt <= new Date() ||
    !["EMAIL_VERIFICATION", "EMAIL_CHANGE"].includes(record.type)
  ) {
    return NextResponse.json({ error: "Verification token is invalid or expired" }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });

    if (record.type === "EMAIL_CHANGE" && record.targetValue) {
      await tx.user.update({
        where: { id: record.userId },
        data: {
          email: record.targetValue,
          pendingEmail: null,
          emailVerifiedAt: new Date(),
        },
      });
    } else {
      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      });
    }
  });

  return NextResponse.json({ ok: true, message: "Email verified successfully." });
}
