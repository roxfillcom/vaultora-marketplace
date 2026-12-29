import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { decryptSensitive } from "@/server/auth/crypto";
import { verifyTotpCode } from "@/server/auth/mfa";

export async function verifyAdminStepUpMfa(
  userId: string,
  totpCode: string | undefined | null
): Promise<NextResponse | null> {
  if (!totpCode || !totpCode.trim()) {
    return NextResponse.json(
      { error: "Re-authentication required: enter your current 6-digit MFA code", stepUpRequired: true },
      { status: 403 }
    );
  }
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { mfaEnabled: true, mfaSecretEncrypted: true },
  });
  if (!dbUser?.mfaEnabled || !dbUser.mfaSecretEncrypted) {
    return NextResponse.json({ error: "Admin MFA not configured" }, { status: 403 });
  }
  const secret = decryptSensitive(dbUser.mfaSecretEncrypted);
  if (!verifyTotpCode(secret, totpCode)) {
    return NextResponse.json({ error: "Invalid step-up MFA code" }, { status: 403 });
  }
  return null;
}
