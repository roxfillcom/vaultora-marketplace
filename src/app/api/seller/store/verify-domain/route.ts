import dns from "node:dns/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const store = await prisma.store.findUnique({
    where: { ownerId: auth.user.id },
    include: { settings: true, subscription: { include: { plan: true } } },
  });

  if (!store || !store.settings?.customDomain || !store.settings.domainVerificationToken) {
    return NextResponse.json(
      { error: "Save a custom domain first before verifying DNS" },
      { status: 400 }
    );
  }

  if (!store.subscription?.plan.customDomainAllowed) {
    return NextResponse.json(
      { error: "Custom domains require Creator Pro or Studio Business plan" },
      { status: 403 }
    );
  }

  const domain = store.settings.customDomain;
  const expectedToken = store.settings.domainVerificationToken;

  try {
    const txtRecords = await dns.resolveTxt(domain);
    const flattened = txtRecords.flat();
    const matched = flattened.some((record) => record.includes(expectedToken));

    if (!matched) {
      return NextResponse.json(
        {
          verified: false,
          error: `TXT record containing "${expectedToken}" not found on ${domain}`,
        },
        { status: 400 }
      );
    }

    await prisma.storeSettings.update({
      where: { id: store.settings.id },
      data: { domainVerifiedAt: new Date() },
    });

    return NextResponse.json({ verified: true, domain });
  } catch {
    return NextResponse.json(
      {
        verified: false,
        error: `Could not resolve DNS TXT records for ${domain}. Ensure your TXT record has propagated.`,
      },
      { status: 400 }
    );
  }
}
