import { NextResponse } from "next/server";
import { getCapabilities, getCurrentUser } from "@/server/rbac/guards";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, capabilities: getCapabilities(null) });
  }
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: Boolean(user.emailVerifiedAt),
      mfaEnabled: user.mfaEnabled,
      roles: user.roles,
      store: user.store,
      affiliate: user.affiliate,
      preferredCurrency: user.preferredCurrency,
      preferredLanguage: user.preferredLanguage,
    },
    capabilities: getCapabilities(user),
  });
}
