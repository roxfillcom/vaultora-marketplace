import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      reviewId: z.string().min(1),
      reason: z.string().trim().min(5).max(500),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a clear report reason" }, { status: 400 });
  }

  const report = await prisma.reviewReport.upsert({
    where: {
      reviewId_reporterId: {
        reviewId: parsed.data.reviewId,
        reporterId: auth.user.id,
      },
    },
    update: { reason: parsed.data.reason },
    create: {
      reviewId: parsed.data.reviewId,
      reporterId: auth.user.id,
      reason: parsed.data.reason,
    },
  });

  await prisma.review.update({
    where: { id: parsed.data.reviewId },
    data: { status: "FLAGGED" },
  });

  return NextResponse.json({ report }, { status: 201 });
}
