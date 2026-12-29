import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { computeServerOrderPricing } from "@/server/ledger/engine";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const quoteSchema = z.object({
  productId: z.string().min(1),
  couponCode: z.string().max(32).optional().nullable(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quote request" }, { status: 400 });
  }

  const cookieStore = await cookies();
  const attributedAffiliateId = cookieStore.get("vaultora_aff")?.value || null;

  const result = await computeServerOrderPricing({
    productId: parsed.data.productId,
    buyerId: auth.user.id,
    couponCode: parsed.data.couponCode,
    attributedAffiliateId,
  });

  if (result.error || !result.pricing) {
    return NextResponse.json({ error: result.error || "Quote failed" }, { status: 400 });
  }

  return NextResponse.json({
    pricing: {
      basePricePaise: result.pricing.basePricePaise,
      discountPaise: result.pricing.discountPaise,
      netSubtotalPaise: result.pricing.netSubtotalPaise,
      taxPaise: result.pricing.taxPaise,
      totalPaise: result.pricing.totalPaise,
      couponCode: result.pricing.couponCode,
    },
  });
}
