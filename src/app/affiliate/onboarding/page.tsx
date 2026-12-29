import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AffiliateOnboardingClient } from "@/components/affiliate/AffiliateOnboardingClient";

export const dynamic = "force-dynamic";

export default async function AffiliateOnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliate/onboarding");
  if (user.affiliate) redirect("/affiliate/dashboard");
  const headerUser = (await getHeaderUserSummary())!;

  return (
    <DashboardShell
      user={headerUser}
      title="Affiliate Onboarding"
      subtitle="Activate affiliate links and commission tracking on your unified account."
    >
      <AffiliateOnboardingClient />
    </DashboardShell>
  );
}
