"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  KeyRound,
  LifeBuoy,
  Megaphone,
  Package,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { SimpleLineChart } from "@/components/charts/SimpleLineChart";
import { AnimatedCounter } from "@/components/ui/MotionPrimitives";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { PRODUCT_TYPE_LABELS } from "@/lib/constants";

type AdminPanelProps = {
  metrics: {
    users: number;
    sellers: number;
    affiliates: number;
    stores: number;
    products: number;
    paidOrders: number;
    totalOrders: number;
    platformRevenuePaise: number;
    taxReservePaise: number;
    refundsContraPaise: number;
    sellerEscrowPaise: number;
    affiliateEscrowPaise: number;
    salesVolumePaise: number;
    pendingWithdrawals: number;
    pendingApprovals: number;
    securityAlerts: number;
    openTickets: number;
    leadsCount: number;
  };
  revenueSeries: { label: string; value: number }[];
  usersList: {
    id: string;
    name: string;
    email: string;
    status: string;
    mfaEnabled: boolean;
    roles: string[];
    activeSessions: number;
  }[];
  storesList: {
    id: string;
    name: string;
    slug: string;
    ownerEmail: string;
    status: string;
    isFeatured: boolean;
    verifiedBadge: boolean;
    planCode: string;
    viewsCount: number;
    productsCount: number;
  }[];
  productsList: {
    id: string;
    title: string;
    productType: string;
    isFree: boolean;
    pricePaise: number;
    salesCount: number;
    status: string;
    isFeatured: boolean;
    storeName: string;
  }[];
  categoriesList: { id: string; name: string; isActive: boolean }[];
  withdrawalsList: {
    id: string;
    userEmail: string;
    scope: string;
    amountPaise: number;
    payoutMethod: string;
    payoutDestinationMasked: string;
    status: string;
    createdAt: string;
  }[];
  refundsList: {
    id: string;
    orderNumber: string;
    amountPaise: number;
    reason: string;
    status: string;
  }[];
  paymentsSummary: {
    capturedCount: number;
    failedCount: number;
    pendingCount: number;
    refundedCount: number;
    recent: {
      id: string;
      razorpayOrderId: string;
      razorpayPaymentId: string | null;
      amountPaise: number;
      status: string;
      createdAt: string;
    }[];
  };
  recentOrders: {
    id: string;
    orderNumber: string;
    storeName: string;
    buyerEmail: string;
    totalPaise: number;
    status: string;
    itemsLabel: string;
    createdAt: string;
  }[];
  webhookEvents: {
    id: string;
    eventType: string;
    razorpayOrderId: string | null;
    status: string;
    createdAt: string;
  }[];
  affiliatesList: {
    id: string;
    userName: string;
    affiliateCode: string;
    status: string;
    suspiciousClicks: number;
  }[];
  flaggedReviews: {
    id: string;
    productTitle: string;
    body: string;
    status: string;
  }[];
  supportTickets: {
    id: string;
    ticketNumber: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    userName: string;
    userEmail: string;
    updatedAt: string;
    messages: {
      id: string;
      isAdminReply: boolean;
      message: string;
      createdAt: string;
    }[];
  }[];
  securityEvents: {
    id: string;
    eventType: string;
    severity: string;
    userEmail: string | null;
    resolvedAt: string | null;
    createdAt: string;
  }[];
  storeLeads: {
    id: string;
    name: string;
    email: string;
    source: string;
    storeName: string;
    productTitle: string | null;
    createdAt: string;
  }[];
  auditLogs: {
    id: string;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    outcome: string;
    createdAt: string;
  }[];
  settings: {
    platformName: string;
    supportEmail: string;
    platformFeeBps: number;
    gstTaxBps: number;
    defaultAffiliateBps: number;
    affiliateHoldDays: number;
    affiliateAttributionDays: number;
    minWithdrawalPaise: number;
    payoutScheduleText: string;
    maintenanceMode: boolean;
    requireStoreApproval: boolean;
    requireProductApproval: boolean;
    requireAffiliateApproval: boolean;
  };
  gatewayStatus: {
    keysConfigured: boolean;
    webhookSecretConfigured: boolean;
    smtpConfigured: boolean;
  };
};

type TabId =
  | "overview"
  | "users"
  | "moderation"
  | "finance"
  | "affiliates"
  | "support"
  | "security"
  | "settings"
  | "audit";

export function ControlCenterClient(props: AdminPanelProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [totpCode, setTotpCode] = useState("");
  const [catName, setCatName] = useState("");
  const [payoutRefMap, setPayoutRefMap] = useState<Record<string, string>>({});
  const [ticketReplyMap, setTicketReplyMap] = useState<Record<string, string>>({});
  const [settingsState, setSettingsState] = useState(props.settings);

  // Broadcast Announcement Form
  const [broadcastAudience, setBroadcastAudience] = useState<
    "ALL_USERS" | "ALL_SELLERS" | "ALL_AFFILIATES"
  >("ALL_USERS");
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [broadcastUrl, setBroadcastUrl] = useState("");

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function callApi(url: string, method: string, body: unknown) {
    setMsg(null);
    setErr(null);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || "Operation failed");
      return false;
    }
    setMsg("Operation committed and logged to immutable audit trail.");
    router.refresh();
    return true;
  }

  const q = searchQuery.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    return props.usersList.filter((u) => {
      if (roleFilter !== "ALL" && !u.roles.includes(roleFilter)) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [props.usersList, q, roleFilter]);

  const filteredStores = useMemo(() => {
    if (!q) return props.storesList;
    return props.storesList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.ownerEmail.toLowerCase().includes(q)
    );
  }, [props.storesList, q]);

  const filteredProducts = useMemo(() => {
    if (!q) return props.productsList;
    return props.productsList.filter(
      (p) =>
        p.title.toLowerCase().includes(q) || p.storeName.toLowerCase().includes(q)
    );
  }, [props.productsList, q]);

  const filteredOrders = useMemo(() => {
    if (!q) return props.recentOrders;
    return props.recentOrders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.buyerEmail.toLowerCase().includes(q) ||
        o.storeName.toLowerCase().includes(q)
    );
  }, [props.recentOrders, q]);

  const filteredAudit = useMemo(() => {
    if (!q) return props.auditLogs;
    return props.auditLogs.filter(
      (l) =>
        l.actorEmail.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.targetType.toLowerCase().includes(q)
    );
  }, [props.auditLogs, q]);

  const tabs: {
    id: TabId;
    label: string;
    icon: typeof ShieldAlert;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: Activity },
    { id: "users", label: "Users & Sessions", icon: Users, badge: props.metrics.users },
    {
      id: "moderation",
      label: "Stores, Plans & Catalog",
      icon: Store,
      badge: props.metrics.pendingApprovals || undefined,
    },
    {
      id: "finance",
      label: "Ledger, Orders & Payouts",
      icon: CreditCard,
      badge: props.metrics.pendingWithdrawals || undefined,
    },
    { id: "affiliates", label: "Affiliates & Leads", icon: Wallet, badge: props.metrics.leadsCount || undefined },
    { id: "support", label: "Support Desk", icon: LifeBuoy, badge: props.metrics.openTickets || undefined },
    { id: "security", label: "Security", icon: ShieldAlert, badge: props.metrics.securityAlerts || undefined },
    { id: "settings", label: "Broadcast & Rules", icon: Settings },
    { id: "audit", label: "Audit Trail", icon: FileText },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top Command Telemetry, Step-Up MFA & Quick CSV Export */}
      <div className="saas-panel border border-[#1E293B] rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse-ring" />
              PostgreSQL Healthy
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1220] border border-[#1E293B] text-[#94A3B8]">
              Razorpay: {props.gatewayStatus.keysConfigured ? "Live/Test Keys Set" : "Local Sandbox"}
            </span>
            {settingsState.maintenanceMode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#EF4444] font-semibold">
                Maintenance Mode ON
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter users, stores, orders, logs..."
                className="h-9 w-56 sm:w-64 pl-8 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-[#0B1220] border border-[#F59E0B]/40 rounded-lg px-2.5 h-9">
              <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" />
              <input
                type="text"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="Step-up 6-digit TOTP"
                className="w-36 bg-transparent text-xs font-mono text-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* CSV Exports Bar */}
        <div className="pt-2 border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#94A3B8]">
            Verified MFA session active · Sensitive mutations (payouts, refunds, admin grants) check live TOTP.
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { type: "orders", label: "Orders CSV" },
              { type: "withdrawals", label: "Payouts CSV" },
              { type: "leads", label: "Leads CSV" },
              { type: "audit_logs", label: "Audit CSV" },
            ].map((exp) => (
              <a
                key={exp.type}
                href={`/api/admin/export?type=${exp.type}`}
                className="px-2.5 py-1 rounded-md bg-[#0B1220] hover:bg-[#142136] border border-[#1E293B] text-[#60A5FA] inline-flex items-center gap-1 font-medium"
              >
                <Download className="w-3 h-3" />
                {exp.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {err}
        </div>
      )}

      {/* Command Navigation Rail */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-all cursor-pointer ${
                active
                  ? "bg-[#2563EB] border-[#3B82F6] text-white shadow-md shadow-[#2563EB]/25"
                  : "bg-[#101A2B] border-[#1E293B] text-[#94A3B8] hover:text-white hover:border-[#334155]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge !== undefined && t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    active ? "bg-white/20 text-white" : "bg-[#0B1220] text-[#60A5FA]"
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: EXECUTIVE OVERVIEW & ANALYTICS */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="saas-panel saas-card-interactive border border-[#1E293B] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#94A3B8]">Gross Sales Volume</p>
              <p className="text-xl font-bold text-white">
                {formatCurrency(props.metrics.salesVolumePaise)}
              </p>
              <p className="text-[11px] text-[#60A5FA]">
                {props.metrics.paidOrders} paid / {props.metrics.totalOrders} total orders
              </p>
            </div>
            <div className="saas-panel saas-card-interactive border border-[#1E293B] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#94A3B8]">Net Platform Revenue</p>
              <p className="text-xl font-bold text-[#22C55E]">
                {formatCurrency(props.metrics.platformRevenuePaise)}
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                GST Reserve: {formatCurrency(props.metrics.taxReservePaise)}
              </p>
            </div>
            <div className="saas-panel saas-card-interactive border border-[#1E293B] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#94A3B8]">Creator & Affiliate Escrow</p>
              <p className="text-xl font-bold text-white">
                {formatCurrency(
                  props.metrics.sellerEscrowPaise + props.metrics.affiliateEscrowPaise
                )}
              </p>
              <p className="text-[11px] text-[#F59E0B]">
                {props.metrics.pendingWithdrawals} pending withdrawals
              </p>
            </div>
            <div className="saas-panel saas-card-interactive border border-[#1E293B] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#94A3B8]">Users / Stores / Offerings</p>
              <p className="text-xl font-bold text-white">
                <AnimatedCounter value={props.metrics.users} /> /{" "}
                <AnimatedCounter value={props.metrics.stores} /> /{" "}
                <AnimatedCounter value={props.metrics.products} />
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                {props.metrics.leadsCount} captured store leads
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    14-Day Platform GMV Velocity
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Verified paid transaction volume (INR ₹)
                  </p>
                </div>
                <span className="text-xs font-mono text-[#60A5FA] px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B]">
                  Live DB
                </span>
              </div>
              <SimpleLineChart data={props.revenueSeries} />
            </div>

            <div className="lg:col-span-5 saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#60A5FA]" />
                Operations Action Queue
              </h2>
              <div className="space-y-2 text-xs">
                {[
                  {
                    label: "Pending Payout Requests",
                    count: props.metrics.pendingWithdrawals,
                    target: "finance" as TabId,
                    tone: "text-[#F59E0B]",
                  },
                  {
                    label: "Pending Store/Product Approvals",
                    count: props.metrics.pendingApprovals,
                    target: "moderation" as TabId,
                    tone: "text-[#60A5FA]",
                  },
                  {
                    label: "Open Support Tickets",
                    count: props.metrics.openTickets,
                    target: "support" as TabId,
                    tone: "text-[#38BDF8]",
                  },
                  {
                    label: "Flagged Product Reviews",
                    count: props.flaggedReviews.length,
                    target: "moderation" as TabId,
                    tone: "text-[#F59E0B]",
                  },
                  {
                    label: "Unresolved High/Critical Security Events",
                    count: props.metrics.securityAlerts,
                    target: "security" as TabId,
                    tone: "text-[#EF4444]",
                  },
                ].map((qItem) => (
                  <button
                    key={qItem.label}
                    type="button"
                    onClick={() => setTab(qItem.target)}
                    className="w-full bg-[#0B1220] hover:bg-[#142136] border border-[#1E293B] rounded-xl px-4 py-2.5 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="text-white font-medium">{qItem.label}</span>
                    <span className={`font-bold text-sm ${qItem.tone}`}>{qItem.count} →</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USERS & SESSION FORENSICS */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {["ALL", "BUYER", "SELLER", "AFFILIATE", "ADMIN", "SUPER_ADMIN"].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  roleFilter === r
                    ? "bg-[#2563EB] border-[#3B82F6] text-white"
                    : "bg-[#0B1220] border-[#1E293B] text-[#94A3B8]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="saas-panel border border-[#1E293B] rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0B1220] text-[#94A3B8] border-b border-[#1E293B]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Roles</th>
                  <th className="px-4 py-3">Sessions / MFA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{u.name}</p>
                      <p className="text-[#94A3B8]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-[#60A5FA]">{u.roles.join(", ")}</td>
                    <td className="px-4 py-3 text-[#94A3B8]">
                      {u.activeSessions} active · {u.mfaEnabled ? "MFA On" : "MFA Off"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-white">{u.status}</td>
                    <td className="px-4 py-3 flex flex-wrap gap-1.5">
                      {u.status === "ACTIVE" ? (
                        <button
                          type="button"
                          onClick={() =>
                            callApi("/api/admin/users", "PATCH", {
                              userId: u.id,
                              action: "SET_STATUS",
                              status: "SUSPENDED",
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#EF4444]/15 text-[#EF4444] cursor-pointer"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            callApi("/api/admin/users", "PATCH", {
                              userId: u.id,
                              action: "SET_STATUS",
                              status: "ACTIVE",
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#22C55E]/15 text-[#22C55E] cursor-pointer"
                        >
                          Reactivate
                        </button>
                      )}
                      {u.activeSessions > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            callApi("/api/admin/security", "PATCH", {
                              action: "REVOKE_USER_SESSIONS",
                              userId: u.id,
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B] text-[#F59E0B] cursor-pointer"
                        >
                          Revoke Sessions
                        </button>
                      )}
                      {!u.roles.includes("ADMIN") && (
                        <button
                          type="button"
                          onClick={() =>
                            callApi("/api/admin/users", "PATCH", {
                              userId: u.id,
                              action: "GRANT_ROLE",
                              role: "ADMIN",
                              totpCode,
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B] text-white cursor-pointer"
                        >
                          Grant Admin (MFA)
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: STORES, PLANS & CATALOG MODERATION */}
      {tab === "moderation" && (
        <div className="space-y-6">
          {/* Categories */}
          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">Manage Marketplace Categories</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="New category name"
                className="h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  if (
                    await callApi("/api/admin/moderation", "PATCH", {
                      type: "CATEGORY_CREATE",
                      name: catName,
                    })
                  ) {
                    setCatName("");
                  }
                }}
                className="btn-shimmer px-3.5 h-9 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Add Category
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {props.categoriesList.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    callApi("/api/admin/moderation", "PATCH", {
                      type: "CATEGORY_TOGGLE",
                      categoryId: c.id,
                      isActive: !c.isActive,
                    })
                  }
                  className={`px-3 py-1 rounded-lg text-xs border cursor-pointer ${
                    c.isActive
                      ? "bg-[#0B1220] border-[#1E293B] text-white"
                      : "bg-[#EF4444]/10 border-[#EF4444]/30 text-[#EF4444]"
                  }`}
                >
                  {c.name} ({c.isActive ? "Active" : "Disabled"})
                </button>
              ))}
            </div>
          </div>

          {/* Stores + Verification Badge + Plan Tiers */}
          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">
              Creator Stores, Verified Badges & Plan Tiers ({filteredStores.length})
            </h2>
            {filteredStores.map((s) => (
              <div
                key={s.id}
                className="bg-[#0B1220] border border-[#1E293B] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/store/${s.slug}`}
                      className="text-sm font-semibold text-white hover:text-[#60A5FA]"
                    >
                      {s.name}
                    </Link>
                    {s.verifiedBadge && (
                      <BadgeCheck className="w-4 h-4 text-[#3B82F6]" />
                    )}
                    <span className="px-2 py-0.5 rounded bg-[#101A2B] border border-[#1E293B] text-[#60A5FA] font-semibold">
                      {s.planCode}
                    </span>
                  </div>
                  <p className="text-[#94A3B8] mt-0.5">
                    /store/{s.slug} · {s.ownerEmail} · {s.productsCount} offerings · {s.viewsCount} views · {s.status}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Plan for ${s.name}`}
                    value={s.planCode}
                    onChange={(e) =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "STORE",
                        storeId: s.id,
                        planCode: e.target.value,
                      })
                    }
                    className="h-8 px-2 rounded bg-[#101A2B] border border-[#1E293B] text-white"
                  >
                    <option value="FREE">FREE Plan</option>
                    <option value="PRO">PRO Plan</option>
                    <option value="BUSINESS">BUSINESS Plan</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "STORE",
                        storeId: s.id,
                        verifiedBadge: !s.verifiedBadge,
                      })
                    }
                    className={`px-2.5 py-1.5 rounded font-semibold cursor-pointer ${
                      s.verifiedBadge
                        ? "bg-[#22C55E]/15 text-[#22C55E]"
                        : "bg-[#101A2B] border border-[#1E293B] text-[#94A3B8]"
                    }`}
                  >
                    {s.verifiedBadge ? "Verified ✓" : "Verify Creator"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "STORE",
                        storeId: s.id,
                        isFeatured: !s.isFeatured,
                      })
                    }
                    className="px-2.5 py-1.5 rounded bg-[#2563EB]/20 text-[#60A5FA] cursor-pointer"
                  >
                    {s.isFeatured ? "Unfeature" : "Feature"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "STORE",
                        storeId: s.id,
                        status: s.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                      })
                    }
                    className="px-2.5 py-1.5 rounded bg-[#101A2B] border border-[#1E293B] text-white cursor-pointer"
                  >
                    {s.status === "ACTIVE" ? "Suspend" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Products & Flagged Reviews */}
          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-[#60A5FA]" />
              Catalog Offerings & Flagged Reviews ({filteredProducts.length})
            </h2>
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className="bg-[#0B1220] border border-[#1E293B] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="text-white font-semibold">{p.title}</span>{" "}
                  <span className="text-[#94A3B8]">
                    ({p.storeName} · {PRODUCT_TYPE_LABELS[p.productType] || p.productType} ·{" "}
                    {p.isFree ? "FREE" : formatCurrency(p.pricePaise)} · {p.salesCount} claims) · {p.status}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "PRODUCT",
                        productId: p.id,
                        status: p.status === "PUBLISHED" ? "SUSPENDED" : "PUBLISHED",
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#101A2B] border border-[#1E293B] text-white cursor-pointer"
                  >
                    {p.status === "PUBLISHED" ? "Suspend" : "Approve / Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "PRODUCT",
                        productId: p.id,
                        isFeatured: !p.isFeatured,
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#2563EB]/20 text-[#60A5FA] cursor-pointer"
                  >
                    {p.isFeatured ? "Unfeature" : "Feature"}
                  </button>
                </div>
              </div>
            ))}

            {props.flaggedReviews.map((r) => (
              <div
                key={r.id}
                className="bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="text-white font-semibold">Flagged Review on {r.productTitle}</p>
                  <p className="text-[#94A3B8]">{r.body}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "REVIEW",
                        reviewId: r.id,
                        status: "HIDDEN",
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#EF4444]/20 text-[#EF4444] cursor-pointer"
                  >
                    Hide
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/moderation", "PATCH", {
                        type: "REVIEW",
                        reviewId: r.id,
                        status: "PUBLISHED",
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#22C55E]/20 text-[#22C55E] cursor-pointer"
                  >
                    Restore
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: LEDGER, ORDERS, WEBHOOKS, PAYOUTS & REFUNDS */}
      {tab === "finance" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Platform Revenue Pool", formatCurrency(props.metrics.platformRevenuePaise)],
              ["GST Tax Reserve", formatCurrency(props.metrics.taxReservePaise)],
              ["Seller Escrow Total", formatCurrency(props.metrics.sellerEscrowPaise)],
              ["Refunds Contra", formatCurrency(props.metrics.refundsContraPaise)],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="saas-panel border border-[#1E293B] rounded-xl p-4">
                <p className="text-xs text-[#94A3B8]">{lbl}</p>
                <p className="text-xl font-bold text-white mt-0.5">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ["Razorpay Captured", props.paymentsSummary.capturedCount],
              ["Failed Payments", props.paymentsSummary.failedCount],
              ["Pending Orders", props.paymentsSummary.pendingCount],
              ["Refunded", props.paymentsSummary.refundedCount],
            ].map(([lbl, cnt]) => (
              <div key={String(lbl)} className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3">
                <span className="text-[#94A3B8]">{lbl}: </span>
                <strong className="text-white">{cnt}</strong>
              </div>
            ))}
          </div>

          {/* Pending Withdrawals */}
          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">Withdrawal & Payout Queue</h2>
            {props.withdrawalsList.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No withdrawal requests.</p>
            ) : (
              props.withdrawalsList.map((w) => (
                <div
                  key={w.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {formatCurrency(w.amountPaise)} · {w.scope} ({w.userEmail})
                    </p>
                    <p className="text-[#94A3B8]">
                      {w.payoutMethod}: {w.payoutDestinationMasked} · Status: {w.status}
                    </p>
                  </div>
                  {w.status === "PENDING" && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={payoutRefMap[w.id] || ""}
                        onChange={(e) =>
                          setPayoutRefMap((p) => ({ ...p, [w.id]: e.target.value }))
                        }
                        placeholder="UTR / Bank Transfer Ref"
                        className="h-8 px-2.5 rounded bg-[#070B14] border border-[#1E293B] text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          callApi("/api/admin/finance", "POST", {
                            action: "PAY_WITHDRAWAL",
                            withdrawalId: w.id,
                            externalReference: payoutRefMap[w.id] || "",
                            totpCode,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-[#22C55E] text-[#070B14] font-semibold cursor-pointer"
                      >
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          callApi("/api/admin/finance", "POST", {
                            action: "REJECT_WITHDRAWAL",
                            withdrawalId: w.id,
                            rejectionReason: "Verification details mismatched",
                            totpCode,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-[#EF4444]/15 text-[#EF4444] cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Refunds */}
          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">Refund Requests (Razorpay)</h2>
            {props.refundsList.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No refund requests.</p>
            ) : (
              props.refundsList.map((r) => (
                <div
                  key={r.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-lg p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="text-white font-semibold">
                      {r.orderNumber} · {formatCurrency(r.amountPaise)} ({r.status})
                    </p>
                    <p className="text-[#94A3B8]">{r.reason}</p>
                  </div>
                  {r.status === "REQUESTED" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          callApi("/api/admin/finance", "POST", {
                            action: "PROCESS_REFUND",
                            refundRequestId: r.id,
                            decision: "APPROVE_RAZORPAY",
                            totpCode,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-[#2563EB] text-white font-semibold cursor-pointer"
                      >
                        Issue Razorpay Refund
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          callApi("/api/admin/finance", "POST", {
                            action: "PROCESS_REFUND",
                            refundRequestId: r.id,
                            decision: "REJECT",
                            totpCode,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-[#EF4444]/15 text-[#EF4444] cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Orders Explorer & Payment Webhook Logs */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3 overflow-x-auto">
              <h2 className="text-base font-semibold text-white">Recent Orders Explorer</h2>
              {filteredOrders.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No matching orders recorded yet.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="text-[#94A3B8] border-b border-[#1E293B]">
                    <tr>
                      <th className="py-2 pr-3">Order</th>
                      <th className="py-2 pr-3">Store / Customer</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {filteredOrders.slice(0, 12).map((o) => (
                      <tr key={o.id}>
                        <td className="py-2 pr-3 font-mono text-white">{o.orderNumber}</td>
                        <td className="py-2 pr-3 text-[#94A3B8]">
                          <p className="text-white">{o.storeName}</p>
                          <p className="truncate max-w-[160px]">{o.buyerEmail}</p>
                        </td>
                        <td className="py-2 pr-3 font-semibold text-white">
                          {o.totalPaise === 0 ? "₹0" : formatCurrency(o.totalPaise)}
                        </td>
                        <td className="py-2 text-[#60A5FA]">{o.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3 overflow-x-auto">
              <h2 className="text-base font-semibold text-white">Razorpay Webhook Telemetry</h2>
              {props.webhookEvents.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No webhook deliveries logged yet.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="text-[#94A3B8] border-b border-[#1E293B]">
                    <tr>
                      <th className="py-2 pr-3">Event Type</th>
                      <th className="py-2 pr-3">Order ID</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {props.webhookEvents.slice(0, 12).map((w) => (
                      <tr key={w.id}>
                        <td className="py-2 pr-3 font-mono text-white">{w.eventType}</td>
                        <td className="py-2 pr-3 text-[#94A3B8]">{w.razorpayOrderId || "—"}</td>
                        <td className="py-2 pr-3 text-[#22C55E]">{w.status}</td>
                        <td className="py-2 text-[#64748B]">{formatDateTime(w.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: AFFILIATES, FRAUD & STOREFRONT LEADS */}
      {tab === "affiliates" && (
        <div className="space-y-6">
          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">Affiliates & Fraud Guard</h2>
            {props.affiliatesList.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No registered affiliates yet.</p>
            ) : (
              props.affiliatesList.map((a) => (
                <div
                  key={a.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-xl px-4 py-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="text-white font-semibold">
                      {a.userName} ({a.affiliateCode})
                    </p>
                    <p className="text-[#94A3B8]">
                      Status: {a.status} · Suspicious clicks flagged: {a.suspiciousClicks}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      callApi("/api/admin/finance", "POST", {
                        action: "DECIDE_AFFILIATE",
                        affiliateId: a.id,
                        status: a.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                      })
                    }
                    className="px-3 py-1.5 rounded bg-[#101A2B] border border-[#1E293B] text-white cursor-pointer"
                  >
                    {a.status === "ACTIVE" ? "Suspend" : "Activate"}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-3 overflow-x-auto">
            <h2 className="text-base font-semibold text-white">
              SuperProfile Captured Leads & Free Drops ({props.storeLeads.length})
            </h2>
            {props.storeLeads.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No storefront leads recorded yet.</p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="text-[#94A3B8] border-b border-[#1E293B]">
                  <tr>
                    <th className="py-2 pr-4">Lead</th>
                    <th className="py-2 pr-4">Storefront</th>
                    <th className="py-2 pr-4">Source / Offering</th>
                    <th className="py-2">Captured</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B]">
                  {props.storeLeads.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-4">
                        <p className="text-white font-semibold">{l.name}</p>
                        <p className="text-[#94A3B8]">{l.email}</p>
                      </td>
                      <td className="py-2 pr-4 text-white">{l.storeName}</td>
                      <td className="py-2 pr-4 text-[#60A5FA]">
                        {l.source} {l.productTitle ? `· ${l.productTitle}` : ""}
                      </td>
                      <td className="py-2 text-[#64748B]">{formatDateTime(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: SUPPORT DESK TRIAGE */}
      {tab === "support" && (
        <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Support Ticket Triage & Official Replies ({props.supportTickets.length})
          </h2>
          {props.supportTickets.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No support tickets in queue.</p>
          ) : (
            <div className="space-y-4">
              {props.supportTickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {t.ticketNumber} · {t.subject}
                      </p>
                      <p className="text-[#94A3B8]">
                        {t.userName} ({t.userEmail}) · {t.category} · Priority: {t.priority}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${t.ticketNumber}`}
                      value={t.status}
                      onChange={(e) =>
                        callApi("/api/admin/support", "PATCH", {
                          ticketId: t.id,
                          status: e.target.value,
                        })
                      }
                      className="h-8 px-2.5 rounded bg-[#101A2B] border border-[#1E293B] text-white"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="WAITING_ON_USER">WAITING_ON_USER</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>

                  {t.messages.length > 0 && (
                    <div className="space-y-1.5 bg-[#070B14] border border-[#1E293B] rounded-lg p-3">
                      {t.messages.map((m) => (
                        <div key={m.id}>
                          <span className={m.isAdminReply ? "text-[#60A5FA] font-semibold" : "text-white font-semibold"}>
                            {m.isAdminReply ? "Admin: " : "User: "}
                          </span>
                          <span className="text-[#94A3B8]">{m.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ticketReplyMap[t.id] || ""}
                      onChange={(e) =>
                        setTicketReplyMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Write an official admin reply..."
                      className="flex-1 h-9 px-3 rounded-lg bg-[#070B14] border border-[#1E293B] text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const txt = ticketReplyMap[t.id]?.trim();
                        if (!txt) return;
                        if (
                          await callApi("/api/admin/support", "PATCH", {
                            ticketId: t.id,
                            status: "IN_PROGRESS",
                            replyMessage: txt,
                          })
                        ) {
                          setTicketReplyMap((p) => ({ ...p, [t.id]: "" }));
                        }
                      }}
                      className="btn-shimmer px-3.5 h-9 rounded-lg bg-[#2563EB] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: SECURITY EVENTS MONITOR */}
      {tab === "security" && (
        <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">
              Security Events & Anomaly Feed ({props.securityEvents.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                callApi("/api/admin/security", "PATCH", { action: "RESOLVE_ALL_HIGH" })
              }
              className="px-3.5 py-1.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 text-xs font-semibold cursor-pointer"
            >
              Mark All Resolved
            </button>
          </div>
          {props.securityEvents.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No security events logged.</p>
          ) : (
            <div className="space-y-2">
              {props.securityEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          ev.severity === "CRITICAL" || ev.severity === "HIGH"
                            ? "bg-[#EF4444]/15 text-[#EF4444]"
                            : "bg-[#2563EB]/15 text-[#60A5FA]"
                        }`}
                      >
                        {ev.severity}
                      </span>
                      <span className="font-mono text-white font-semibold">{ev.eventType}</span>
                    </div>
                    <p className="text-[#94A3B8] mt-0.5">
                      {ev.userEmail || "Anonymous IP"} · {formatDateTime(ev.createdAt)}
                    </p>
                  </div>
                  {ev.resolvedAt ? (
                    <span className="text-[#22C55E] font-semibold">Resolved</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        callApi("/api/admin/security", "PATCH", {
                          action: "RESOLVE_EVENT",
                          eventId: ev.id,
                        })
                      }
                      className="px-3 py-1.5 rounded bg-[#101A2B] border border-[#1E293B] text-white cursor-pointer"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: BROADCAST ANNOUNCEMENTS & PLATFORM SETTINGS */}
      {tab === "settings" && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 saas-panel border border-[#1E293B] rounded-2xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-white">Platform Fees, Taxes & Governance</h2>
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B]">
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    props.gatewayStatus.keysConfigured ? "text-[#22C55E]" : "text-[#F59E0B]"
                  }`}
                />
                Razorpay Keys: {props.gatewayStatus.keysConfigured ? "Configured" : "Not Set"}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B]">
                Webhook Secret: {props.gatewayStatus.webhookSecretConfigured ? "Configured" : "Not Set"}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B]">
                SMTP Email: {props.gatewayStatus.smtpConfigured ? "Configured" : "Local Outbox"}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[#94A3B8] mb-1">Platform Name</label>
                <input
                  type="text"
                  value={settingsState.platformName}
                  onChange={(e) =>
                    setSettingsState({ ...settingsState, platformName: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">Platform Fee (bps, 500 = 5%)</label>
                <input
                  type="number"
                  value={settingsState.platformFeeBps}
                  onChange={(e) =>
                    setSettingsState({
                      ...settingsState,
                      platformFeeBps: Number(e.target.value),
                    })
                  }
                  className="w-full h-9 px-3 rounded bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">GST Tax Rate (bps, 1800 = 18%)</label>
                <input
                  type="number"
                  value={settingsState.gstTaxBps}
                  onChange={(e) =>
                    setSettingsState({ ...settingsState, gstTaxBps: Number(e.target.value) })
                  }
                  className="w-full h-9 px-3 rounded bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">Min Withdrawal (Paise)</label>
                <input
                  type="number"
                  value={settingsState.minWithdrawalPaise}
                  onChange={(e) =>
                    setSettingsState({
                      ...settingsState,
                      minWithdrawalPaise: Number(e.target.value),
                    })
                  }
                  className="w-full h-9 px-3 rounded bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2 text-xs text-[#94A3B8]">
              {[
                ["maintenanceMode", "Maintenance Mode"],
                ["requireStoreApproval", "Require Admin Approval for New Stores"],
                ["requireProductApproval", "Require Admin Approval for Products"],
                ["requireAffiliateApproval", "Require Admin Approval for Affiliates"],
              ].map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsState[k as keyof typeof settingsState])}
                    onChange={(e) =>
                      setSettingsState({ ...settingsState, [k]: e.target.checked })
                    }
                    className="accent-[#2563EB]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={() => callApi("/api/admin/settings", "PATCH", settingsState)}
              className="btn-shimmer px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
            >
              Save Platform Settings
            </button>
          </div>

          {/* Broadcast Publisher */}
          <div className="lg:col-span-5 saas-panel border border-[#1E293B] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#60A5FA]" />
              Broadcast Platform Announcement
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#94A3B8] mb-1">Target Audience</label>
                <select
                  value={broadcastAudience}
                  onChange={(e) =>
                    setBroadcastAudience(e.target.value as typeof broadcastAudience)
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-white"
                >
                  <option value="ALL_USERS">All Registered Users</option>
                  <option value="ALL_SELLERS">All Creator Store Owners</option>
                  <option value="ALL_AFFILIATES">All Affiliate Partners</option>
                </select>
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">Headline</label>
                <input
                  type="text"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="e.g. Friday Payout Window Open"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">Announcement Message</label>
                <textarea
                  rows={3}
                  value={broadcastBody}
                  onChange={(e) => setBroadcastBody(e.target.value)}
                  placeholder="Notify creators and buyers via in-app notification center..."
                  className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">Action URL (Optional)</label>
                <input
                  type="text"
                  value={broadcastUrl}
                  onChange={(e) => setBroadcastUrl(e.target.value)}
                  placeholder="/seller/wallet"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-white"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (
                    await callApi("/api/admin/announcements", "POST", {
                      audience: broadcastAudience,
                      title: broadcastTitle,
                      body: broadcastBody,
                      actionUrl: broadcastUrl,
                    })
                  ) {
                    setBroadcastTitle("");
                    setBroadcastBody("");
                    setBroadcastUrl("");
                  }
                }}
                className="btn-shimmer w-full h-10 rounded-xl bg-[#2563EB] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                Send Broadcast Notification
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: AUDIT LOGS */}
      {tab === "audit" && (
        <div className="saas-panel border border-[#1E293B] rounded-2xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0B1220] text-[#94A3B8] border-b border-[#1E293B]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {filteredAudit.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-[#94A3B8]">{formatDateTime(l.createdAt)}</td>
                  <td className="px-4 py-2.5 text-white">{l.actorEmail}</td>
                  <td className="px-4 py-2.5 font-mono text-[#60A5FA]">{l.action}</td>
                  <td className="px-4 py-2.5 text-[#94A3B8]">
                    {l.targetType}:{l.targetId.slice(0, 12)}
                  </td>
                  <td className="px-4 py-2.5 text-[#22C55E]">{l.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
