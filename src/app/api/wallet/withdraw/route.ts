import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";
import { createWithdrawalRequest } from "@/server/ledger/withdrawals";

const schema = z.object({
  scope: z.enum(["SELLER", "AFFILIATE"]),
  amountPaise: z.number().int().positive(),
  payoutMethod: z.enum(["BANK_TRANSFER", "UPI"]),
  payoutDestination: z.string().trim().min(5, "Provide valid bank account/IFSC or UPI ID").max(160),
  idempotencyKey: z.string().min(8).max(80).optional(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  const requiredRole = parsed.data.scope === "SELLER" ? "SELLER" : "AFFILIATE";
  const auth = await requireRole([requiredRole]);
  if (auth.error) return auth.error;

  try {
    const withdrawal = await createWithdrawalRequest({
      userId: auth.user.id,
      scope: parsed.data.scope,
      amountPaise: parsed.data.amountPaise,
      payoutMethod: parsed.data.payoutMethod,
      payoutDestination: parsed.data.payoutDestination,
      idempotencyKey: parsed.data.idempotencyKey || crypto.randomUUID(),
    });
    return NextResponse.json({ withdrawal }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Withdrawal request failed" },
      { status: 400 }
    );
  }
}
