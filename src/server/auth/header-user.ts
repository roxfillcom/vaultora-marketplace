import { getCurrentUser } from "@/server/rbac/guards";
import type { HeaderUserSummary } from "@/components/layout/SiteHeader";

export async function getHeaderUserSummary(): Promise<HeaderUserSummary> {
  const user = await getCurrentUser();
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles: user.roles,
    hasStore: Boolean(user.store),
    isAffiliate: user.roles.includes("AFFILIATE") && Boolean(user.affiliate),
    isAdmin: user.roles.includes("ADMIN") || user.roles.includes("SUPER_ADMIN"),
  };
}
