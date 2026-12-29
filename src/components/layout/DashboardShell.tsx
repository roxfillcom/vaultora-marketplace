"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  Download,
  Settings,
  LifeBuoy,
  Store,
  Package,
  Tag,
  Wallet,
  BarChart3,
  TrendingUp,
  Link2,
  Compass,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { HeaderUserSummary } from "@/components/layout/SiteHeader";

export function DashboardShell({
  user,
  title,
  subtitle,
  children,
}: {
  user: NonNullable<HeaderUserSummary>;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const buyerLinks = [
    { href: "/account", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/account/orders", label: "Purchase History", icon: ShoppingBag },
    { href: "/account/downloads", label: "My Downloads", icon: Download },
    { href: "/account/settings", label: "Account Settings", icon: Settings },
    { href: "/account/support", label: "Help & Support", icon: LifeBuoy },
  ];

  const sellerLinks = user.hasStore
    ? [
        { href: "/seller/dashboard", label: "Seller Dashboard", icon: BarChart3 },
        { href: "/seller/store", label: "My Store", icon: Store },
        { href: "/seller/products", label: "Products", icon: Package },
        { href: "/seller/orders", label: "Store Orders", icon: ShoppingBag },
        { href: "/seller/coupons", label: "Coupons", icon: Tag },
        { href: "/seller/wallet", label: "Seller Wallet", icon: Wallet },
      ]
    : [];

  const affiliateLinks = user.isAffiliate
    ? [
        { href: "/affiliate/dashboard", label: "Affiliate Dashboard", icon: TrendingUp },
        { href: "/affiliate/products", label: "Discover Products", icon: Compass },
        { href: "/affiliate/links", label: "Tracking Links", icon: Link2 },
        { href: "/affiliate/wallet", label: "Affiliate Wallet", icon: Wallet },
      ]
    : [];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  function renderNavItems(onNavigate?: () => void) {
    const isActive = (href: string, exact?: boolean) =>
      exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

    return (
      <div className="space-y-6">
        <div>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
            My Account
          </p>
          <div className="space-y-1">
            {buyerLinks.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#2563EB]/15 text-white border border-[#2563EB]/30"
                      : "text-[#94A3B8] hover:text-white hover:bg-[#101A2B]"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-[#60A5FA]" : ""}`} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        {user.hasStore ? (
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
              Creator Store
            </p>
            <div className="space-y-1">
              {sellerLinks.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#2563EB]/15 text-white border border-[#2563EB]/30"
                        : "text-[#94A3B8] hover:text-white hover:bg-[#101A2B]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? "text-[#60A5FA]" : ""}`} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-1">
            <Link
              href="/seller/onboarding"
              onClick={onNavigate}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#2563EB]/15 hover:bg-[#2563EB]/25 border border-[#2563EB]/35 text-sm font-semibold text-white transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#60A5FA]" />
              Sell Your Product
            </Link>
          </div>
        )}

        {user.isAffiliate ? (
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
              Affiliate Partner
            </p>
            <div className="space-y-1">
              {affiliateLinks.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#2563EB]/15 text-white border border-[#2563EB]/30"
                        : "text-[#94A3B8] hover:text-white hover:bg-[#101A2B]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? "text-[#60A5FA]" : ""}`} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-1">
            <Link
              href="/affiliate/onboarding"
              onClick={onNavigate}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#1E293B] bg-[#0B1220] hover:bg-[#101A2B] text-xs font-medium text-[#94A3B8] hover:text-white transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#22C55E]" />
              Join Affiliate Program
            </Link>
          </div>
        )}

        {user.isAdmin && (
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#F59E0B] mb-2">
              Administration
            </p>
            <Link
              href="/control-center"
              onClick={onNavigate}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/25"
            >
              <ShieldAlert className="w-4 h-4" />
              Control Center
            </Link>
          </div>
        )}

        <div className="pt-4 border-t border-[#1E293B]">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070B14] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#070B14]/95 backdrop-blur-md border-b border-[#1E293B] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(!drawerOpen)}
            aria-label="Toggle dashboard navigation"
            className="md:hidden p-2 rounded-lg bg-[#0B1220] border border-[#1E293B] text-white cursor-pointer"
          >
            {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <Link href="/" className="flex items-center gap-2 font-bold text-white">
            <span className="w-7 h-7 rounded-md bg-[#2563EB] flex items-center justify-center text-xs">
              V
            </span>
            <span>Vaultora</span>
          </Link>
          <span className="text-[#1E293B] hidden sm:inline">/</span>
          <span className="text-sm text-[#94A3B8] hidden sm:inline truncate max-w-[200px]">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs sm:text-sm">
          <Link
            href="/explore"
            className="text-[#94A3B8] hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-[#101A2B]"
          >
            Marketplace
          </Link>
          <span className="text-[#94A3B8] bg-[#0B1220] border border-[#1E293B] px-3 py-1.5 rounded-lg truncate max-w-[160px]">
            {user.name}
          </span>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:block w-56 lg:w-64 shrink-0 border-r border-[#1E293B] bg-[#0B1220]/60 p-4">
          {renderNavItems()}
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="md:hidden fixed inset-0 top-16 z-40 bg-[#070B14]/95 overflow-y-auto p-4">
            {renderNavItems(() => setDrawerOpen(false))}
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-white">{title}</h1>
            {subtitle && <p className="text-sm text-[#94A3B8]">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
