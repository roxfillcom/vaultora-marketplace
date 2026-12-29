import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin } from "@/server/rbac/guards";
import { checkRateLimit, extractClientIp } from "@/server/auth/rate-limit";

const leadSchema = z.object({
  storeSlug: z.string().trim().min(2),
  productId: z.string().optional().nullable(),
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: z.string().trim().max(20).optional().nullable(),
  source: z.enum(["NEWSLETTER", "FREE_PRODUCT", "EVENT_RSVP"]).optional().default("NEWSLETTER"),
  notes: z.string().trim().max(300).optional().nullable(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = extractClientIp(request.headers);
  const rl = checkRateLimit(`store_lead:${ip}`, 25, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many submissions. Please try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const store = await prisma.store.findUnique({
    where: { slug: data.storeSlug },
    select: { id: true, name: true, ownerId: true, status: true },
  });
  if (!store || store.status !== "ACTIVE") {
    return NextResponse.json({ error: "Store is not available" }, { status: 404 });
  }

  if (data.productId) {
    const product = await prisma.product.findFirst({
      where: { id: data.productId, storeId: store.id, status: "PUBLISHED", deletedAt: null },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found in store" }, { status: 404 });
    }
  }

  const lead = await prisma.storeLead.create({
    data: {
      storeId: store.id,
      productId: data.productId || null,
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      source: data.source,
      notes: data.notes || null,
    },
  });

  // Notify creator on new community/newsletter lead (best-effort)
  await prisma.notification
    .create({
      data: {
        userId: store.ownerId,
        type: "STORE_LEAD",
        title: `New ${data.source === "FREE_PRODUCT" ? "Free Drop Claim" : "Store Subscriber"}`,
        body: `${data.name} (${data.email}) joined from ${store.name}.`,
        actionUrl: "/seller/orders",
      },
    })
    .catch(() => {});

  return NextResponse.json({ ok: true, leadId: lead.id }, { status: 201 });
}
