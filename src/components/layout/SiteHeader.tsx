"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Menu,
  X,
  Store,
  ShoppingBag,
  Compass,
  User,
  LogOut,
  ShieldAlert,
  TrendingUp,
  ChevronRight,
} from "lucide-react";

export type HeaderUserSummary = {
  id: string;
  name: string;
  email: string;
  roles: string[];
  hasStore: boolean;
  isAffiliate: boolean;
  isAdmin: boolean;
} | null;

const MAIN_NAV = [
  { href: "/explore", label: "Explore Products" },
  { href: "/stores", label: "Discover Stores" },
  { href: "/affiliate-program", label: "Affiliate Program" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/pricing", label: "Pricing" },
];

export function SiteHeader({ user }: { user: HeaderUserSummary }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const createStoreHref = !user
    ? "/login?next=/seller/onboarding"
    : user.hasStore
      ? "/seller/dashboard"
      : "/seller/onboarding";

  const createStoreLabel = user?.hasStore ? "Open Your Store" : "Create Your Store";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#070B14]/85 backdrop-blur-xl border-b border-[#1E293B]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand */}
          <Link href="/" className="group flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-[#2563EB] group-hover:bg-[#3B82F6] flex items-center justify-center shadow-md shadow-[#2563EB]/30 transition-all duration-200 group-hover:scale-105">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 12L20 7.5M12 12V21M12 12L4 7.5"
                  stroke="white"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              Vaultora
            </span>
          </Link>

          {/* Center: Desktop Nav (shown on md+ including mobile 'Desktop site' ~980px) */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-0.5 lg:gap-1"
          >
            {MAIN_NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2 lg:px-3 py-2 text-xs lg:text-sm font-medium rounded-lg whitespace-nowrap transition-all duration-150 ${
                    active
                      ? "text-white bg-[#101A2B] border border-[#1E293B]"
                      : "text-[#94A3B8] hover:text-white hover:bg-[#0B1220]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Auth + Store CTA */}
          <div className="hidden md:flex items-center gap-1.5 lg:gap-2.5 shrink-0">
            {!user ? (
              <>
                <Link
                  href="/login"
                  className="px-2.5 lg:px-3.5 py-2 text-xs lg:text-sm font-medium text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="px-2.5 lg:px-3.5 py-2 text-xs lg:text-sm font-medium text-white bg-[#101A2B] hover:bg-[#142136] border border-[#1E293B] rounded-lg transition-colors whitespace-nowrap"
                >
                  Sign Up
                </Link>
                <Link
                  href={createStoreHref}
                  className="btn-shimmer px-3 lg:px-4 py-2 text-xs lg:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] rounded-lg shadow-md shadow-[#2563EB]/25 whitespace-nowrap"
                >
                  {createStoreLabel}
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/account"
                  className="px-2.5 lg:px-3 py-2 text-xs lg:text-sm font-medium text-[#94A3B8] hover:text-white bg-[#0B1220] border border-[#1E293B] rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#60A5FA]" />
                  <span className="max-w-[90px] lg:max-w-[120px] truncate">{user.name}</span>
                </Link>
                {user.isAffiliate && (
                  <Link
                    href="/affiliate/dashboard"
                    className="px-2 lg:px-3 py-2 text-xs lg:text-sm font-medium text-[#94A3B8] hover:text-white hover:bg-[#101A2B] rounded-lg whitespace-nowrap"
                  >
                    Affiliate
                  </Link>
                )}
                {user.isAdmin && (
                  <Link
                    href="/control-center"
                    className="px-2 lg:px-3 py-2 text-xs lg:text-sm font-medium text-[#F59E0B] hover:bg-[#101A2B] rounded-lg flex items-center gap-1 whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Admin
                  </Link>
                )}
                <Link
                  href={createStoreHref}
                  className="btn-shimmer px-3 lg:px-4 py-2 text-xs lg:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] rounded-lg shadow-md shadow-[#2563EB]/25 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Store className="w-3.5 h-3.5" />
                  {createStoreLabel}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Log out"
                  className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#101A2B] rounded-lg cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="md:hidden p-2 rounded-lg bg-[#0B1220] border border-[#1E293B] text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#1E293B] bg-[#0B1220] px-4 py-4 space-y-3">
            <div className="flex flex-col gap-1">
              {MAIN_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-[#94A3B8] hover:text-white hover:bg-[#101A2B]"
                >
                  {item.label}
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </Link>
              ))}
            </div>

            <div className="pt-3 border-t border-[#1E293B] flex flex-col gap-2">
              {!user ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={() => setMobileOpen(false)}
                      className="text-center py-2.5 text-sm font-medium text-white bg-[#101A2B] border border-[#1E293B] rounded-lg"
                    >
                      Login
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setMobileOpen(false)}
                      className="text-center py-2.5 text-sm font-medium text-white bg-[#101A2B] border border-[#1E293B] rounded-lg"
                    >
                      Sign Up
                    </Link>
                  </div>
                  <Link
                    href={createStoreHref}
                    onClick={() => setMobileOpen(false)}
                    className="text-center py-2.5 text-sm font-semibold text-white bg-[#2563EB] rounded-lg"
                  >
                    {createStoreLabel}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/account"
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2.5 text-sm font-medium text-white bg-[#101A2B] rounded-lg flex items-center gap-2"
                  >
                    <User className="w-4 h-4 text-[#60A5FA]" />
                    My Account ({user.name})
                  </Link>
                  {user.isAffiliate && (
                    <Link
                      href="/affiliate/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2.5 text-sm font-medium text-white bg-[#101A2B] rounded-lg flex items-center gap-2"
                    >
                      <TrendingUp className="w-4 h-4 text-[#60A5FA]" />
                      Affiliate Dashboard
                    </Link>
                  )}
                  <Link
                    href={createStoreHref}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2.5 text-sm font-semibold text-white bg-[#2563EB] rounded-lg flex items-center justify-center gap-2"
                  >
                    <Store className="w-4 h-4" />
                    {createStoreLabel}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="w-full py-2.5 text-sm font-medium text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/25 rounded-lg"
                  >
                    Logout
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#070B14]/95 backdrop-blur-md border-t border-[#1E293B] grid grid-cols-4 h-14"
      >
        <Link
          href="/explore"
          className={`flex flex-col items-center justify-center text-[11px] gap-0.5 ${
            pathname.startsWith("/explore") ? "text-[#60A5FA]" : "text-[#94A3B8]"
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Explore</span>
        </Link>
        <Link
          href="/stores"
          className={`flex flex-col items-center justify-center text-[11px] gap-0.5 ${
            pathname.startsWith("/stores") ? "text-[#60A5FA]" : "text-[#94A3B8]"
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Stores</span>
        </Link>
        <Link
          href={createStoreHref}
          className={`flex flex-col items-center justify-center text-[11px] gap-0.5 ${
            pathname.startsWith("/seller") ? "text-[#60A5FA]" : "text-[#94A3B8]"
          }`}
        >
          <Store className="w-4 h-4" />
          <span>{user?.hasStore ? "My Store" : "Sell"}</span>
        </Link>
        <Link
          href={user ? "/account" : "/login"}
          className={`flex flex-col items-center justify-center text-[11px] gap-0.5 ${
            pathname.startsWith("/account") ? "text-[#60A5FA]" : "text-[#94A3B8]"
          }`}
        >
          <User className="w-4 h-4" />
          <span>{user ? "Account" : "Login"}</span>
        </Link>
      </nav>
    </>
  );
}
