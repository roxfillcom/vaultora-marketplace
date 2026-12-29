import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SupportClient } from "@/components/buyer/SupportClient";

export const dynamic = "force-dynamic";

export default async function AccountSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/support");
  const headerUser = (await getHeaderUserSummary())!;
  const { orderId } = await searchParams;

  const tickets = await prisma.supportTicket.findMany({
    where: { userId: user.id },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { name: true } } },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const serialized = tickets.map((t) => ({
    id: t.id,
    ticketNumber: t.ticketNumber,
    category: t.category,
    subject: t.subject,
    status: t.status,
    createdAt: t.createdAt.toISOString(),
    messages: t.messages.map((m) => ({
      id: m.id,
      isAdminReply: m.isAdminReply,
      message: m.message,
      createdAt: m.createdAt.toISOString(),
      sender: m.sender,
    })),
  }));

  return (
    <DashboardShell
      user={headerUser}
      title="Help & Support"
      subtitle="Create tickets and review conversation history with Vaultora Support."
    >
      <SupportClient initialTickets={serialized} defaultOrderId={orderId} />
    </DashboardShell>
  );
}
