import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { logAdminAudit } from "@/server/audit/logger";
import { isRazorpayConfigured } from "@/server/razorpay/client";

const settingsSchema = z.object({
  platformName: z.string().trim().min(2).max(50),
  supportEmail: z.string().trim().email(),
  platformFeeBps: z.number().int().min(0).max(3000),
  gstTaxBps: z.number().int().min(0).max(2800),
  defaultAffiliateBps: z.number().int().min(0).max(7000),
  affiliateHoldDays: z.number().int().min(0).max(60),
  affiliateAttributionDays: z.number().int().min(1).max(90),
  minWithdrawalPaise: z.number().int().min(10000).max(10000000),
  payoutScheduleText: z.string().trim().min(5).max(160),
  maintenanceMode: z.boolean(),
  requireStoreApproval: z.boolean(),
  requireProductApproval: z.boolean(),
  requireAffiliateApproval: z.boolean(),
});

export async function GET() {
  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  return NextResponse.json({
    settings,
    razorpayStatus: {
      keysConfigured: isRazorpayConfigured(),
      webhookSecretConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
      smtpConfigured: Boolean(process.env.SMTP_HOST?.trim()),
    },
  });
}

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  const updated = await prisma.platformSettings.update({
    where: { id: "singleton" },
    data: { ...parsed.data, updatedBy: auth.user.id },
  });

  await logAdminAudit({
    actorId: auth.user.id,
    action: "UPDATE_PLATFORM_SETTINGS",
    targetType: "PLATFORM_SETTINGS",
    targetId: "singleton",
  });

  return NextResponse.json({ settings: updated });
}
