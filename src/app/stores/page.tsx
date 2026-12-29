import Link from "next/link";
import { Store } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Discover Creator Stores",
  description: "Browse verified independent creator storefronts selling digital downloads on Vaultora.",
};

export default async function StoresDirectoryPage() {
  const [user, stores] = await Promise.all([
    getHeaderUserSummary(),
    prisma.store.findMany({
      where: { status: "ACTIVE" },
      include: {
        category: { select: { name: true } },
        _count: { select: { products: { where: { status: "PUBLISHED", deletedAt: null } } } },
      },
      orderBy: [{ isFeatured: "desc" }, { viewsCount: "desc" }],
    }),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold text-white">Discover Creator Stores</h1>
            <p className="text-sm text-[#94A3B8]">
              Independent studios, engineers, designers, and educators hosted on Vaultora.
            </p>
          </div>
          <Link
            href={!user ? "/login?next=/seller/onboarding" : user.hasStore ? "/seller/dashboard" : "/seller/onboarding"}
            className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold w-fit"
          >
            {user?.hasStore ? "Open Your Store" : "Create Your Store"}
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {stores.map((s) => (
            <Link
              key={s.id}
              href={`/store/${s.slug}`}
              className="bg-[#101A2B] border border-[#1E293B] hover:border-[#3B82F6]/60 rounded-xl p-6 space-y-4 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/30 flex items-center justify-center text-[#60A5FA]">
                  <Store className="w-5 h-5" />
                </div>
                <span className="text-xs px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B] text-[#94A3B8]">
                  {s._count.products} products
                </span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">{s.name}</h2>
                <p className="text-xs text-[#60A5FA]">
                  {s.category?.name || "Digital Storefront"} · /store/{s.slug}
                </p>
                <p className="text-sm text-[#94A3B8] mt-2 line-clamp-2">
                  {s.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>

      <SiteFooter user={user} />
    </div>
  );
}
