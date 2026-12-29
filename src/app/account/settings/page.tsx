import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountSettingsClient } from "@/components/buyer/AccountSettingsClient";

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/settings");
  const headerUser = (await getHeaderUserSummary())!;

  const [dbUser, sessions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      include: { notificationPref: true },
    }),
    prisma.userSession.findMany({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: "desc" },
    }),
  ]);

  if (!dbUser) redirect("/login");

  const isPrivileged =
    user.roles.includes("ADMIN") || user.roles.includes("SUPER_ADMIN");

  return (
    <DashboardShell
      user={headerUser}
      title="Account Settings"
      subtitle="Manage your identity, active devices, two-factor authentication, and notifications."
    >
      <AccountSettingsClient
        isPrivileged={isPrivileged}
        initialProfile={{
          name: dbUser.name,
          email: dbUser.email,
          pendingEmail: dbUser.pendingEmail,
          emailVerified: Boolean(dbUser.emailVerifiedAt),
          mfaEnabled: dbUser.mfaEnabled,
          preferredCurrency: dbUser.preferredCurrency,
          notifications: {
            emailSales: dbUser.notificationPref?.emailSales ?? true,
            emailPayments: dbUser.notificationPref?.emailPayments ?? true,
            emailAffiliates: dbUser.notificationPref?.emailAffiliates ?? true,
            emailReviews: dbUser.notificationPref?.emailReviews ?? true,
            emailSecurity: dbUser.notificationPref?.emailSecurity ?? true,
            emailMarketing: dbUser.notificationPref?.emailMarketing ?? false,
          },
        }}
        initialSessions={sessions.map((s) => ({
          id: s.id,
          deviceLabel: s.deviceLabel,
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: s.id === user.sessionId,
        }))}
      />
    </DashboardShell>
  );
}
