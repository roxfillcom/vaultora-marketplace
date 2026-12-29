import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireAdminMfa } from "@/server/rbac/guards";
import { logAdminAudit } from "@/server/audit/logger";
import { extractClientIp } from "@/server/auth/rate-limit";

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(",")),
  ].join("\n");
}

export async function GET(request: Request) {
  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("type") || "orders";

  let csv = "";
  let filename = `vaultora-${kind}.csv`;

  if (kind === "orders") {
    const orders = await prisma.order.findMany({
      include: { store: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    csv = toCsv(
      ["OrderNumber", "Store", "BuyerEmail", "SubtotalPaise", "DiscountPaise", "TaxPaise", "TotalPaise", "Status", "CreatedAt"],
      orders.map((o) => [
        o.orderNumber,
        o.store.name,
        o.buyerEmail,
        o.subtotalPaise,
        o.discountPaise,
        o.taxPaise,
        o.totalPaise,
        o.status,
        o.createdAt.toISOString(),
      ])
    );
  } else if (kind === "withdrawals") {
    const withdrawals = await prisma.withdrawal.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    csv = toCsv(
      ["WithdrawalID", "UserEmail", "Scope", "AmountPaise", "Method", "DestinationMasked", "Status", "CreatedAt"],
      withdrawals.map((w) => [
        w.id,
        w.user.email,
        w.scope,
        w.amountPaise,
        w.payoutMethod,
        w.payoutDestinationMasked,
        w.status,
        w.createdAt.toISOString(),
      ])
    );
  } else if (kind === "audit_logs") {
    const logs = await prisma.adminAuditLog.findMany({
      include: { actor: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    csv = toCsv(
      ["Timestamp", "ActorEmail", "Action", "TargetType", "TargetID", "Outcome"],
      logs.map((l) => [
        l.createdAt.toISOString(),
        l.actor.email,
        l.action,
        l.targetType,
        l.targetId,
        l.outcome,
      ])
    );
  } else {
    const leads = await prisma.storeLead.findMany({
      include: { store: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    filename = "vaultora-leads.csv";
    csv = toCsv(
      ["LeadID", "Store", "Name", "Email", "Phone", "Source", "CreatedAt"],
      leads.map((l) => [
        l.id,
        l.store.name,
        l.name,
        l.email,
        l.phone || "",
        l.source,
        l.createdAt.toISOString(),
      ])
    );
  }

  await logAdminAudit({
    actorId: auth.user.id,
    action: `EXPORT_CSV_${kind.toUpperCase()}`,
    targetType: "EXPORT",
    targetId: kind,
    ip: extractClientIp(request.headers),
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
