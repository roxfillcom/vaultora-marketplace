"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { CheckCircle2, Eye, Globe, ImagePlus, Save } from "lucide-react";
import {
  STORE_COLOR_PRESETS,
  STORE_THEME_PRESETS,
  STORE_TYPOGRAPHY_PRESETS,
} from "@/lib/constants";
import { formatCurrency } from "@/lib/format";

type StoreData = {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  description: string;
  categoryId: string | null;
  logoKey: string | null;
  bannerKey: string | null;
  contactEmail: string;
  contactPhone: string | null;
  businessName: string | null;
  status: string;
  settings: {
    themePreset: string;
    brandColorPreset: string;
    typographyPreset: string;
    layoutMode: string;
    featuredProductIds: string[];
    socialLinksJson: Record<string, unknown>;
    customDomain: string | null;
    domainVerificationToken: string | null;
    domainVerifiedAt: string | null;
  } | null;
  planCode: string;
  customDomainAllowed: boolean;
  products: { id: string; title: string; slug: string; pricePaise: number; status: string }[];
};

export function StoreBuilderClient({
  store,
  categories,
}: {
  store: StoreData;
  categories: { id: string; name: string }[];
}) {
  const socialJson = (store.settings?.socialLinksJson || {}) as {
    website?: string;
    twitter?: string;
    instagram?: string;
    telegram?: string;
    announcementText?: string;
    bioLinks?: { label: string; url: string; badge?: string }[];
  };
  const [name, setName] = useState(store.name);
  const [tagline, setTagline] = useState(store.tagline || "");
  const [description, setDescription] = useState(store.description);
  const [categoryId, setCategoryId] = useState(store.categoryId || "");
  const [logoKey, setLogoKey] = useState<string | null>(store.logoKey);
  const [bannerKey, setBannerKey] = useState<string | null>(store.bannerKey);
  const [contactEmail, setContactEmail] = useState(store.contactEmail);
  const [contactPhone, setContactPhone] = useState(store.contactPhone || "");
  const [businessName, setBusinessName] = useState(store.businessName || "");
  const [status, setStatus] = useState<"ACTIVE" | "UNPUBLISHED">(
    store.status === "UNPUBLISHED" ? "UNPUBLISHED" : "ACTIVE"
  );
  const [themePreset, setThemePreset] = useState(store.settings?.themePreset || "LIGHT");
  const [brandColorPreset, setBrandColorPreset] = useState(
    store.settings?.brandColorPreset || "ROSE"
  );
  const [typographyPreset, setTypographyPreset] = useState(
    store.settings?.typographyPreset || "INTER"
  );
  const [layoutMode, setLayoutMode] = useState(store.settings?.layoutMode || "GRID");
  const [website, setWebsite] = useState(socialJson.website || "");
  const [twitter, setTwitter] = useState(socialJson.twitter || "");
  const [instagram, setInstagram] = useState(socialJson.instagram || "");
  const [telegram, setTelegram] = useState(socialJson.telegram || "");
  const [announcementText, setAnnouncementText] = useState(socialJson.announcementText || "");
  const [bioLinksText, setBioLinksText] = useState(
    Array.isArray(socialJson.bioLinks)
      ? socialJson.bioLinks.map((b) => `${b.label} | ${b.url}${b.badge ? ` | ${b.badge}` : ""}`).join("\n")
      : ""
  );
  const [customDomain, setCustomDomain] = useState(store.settings?.customDomain || "");
  const [verifyToken, setVerifyToken] = useState(store.settings?.domainVerificationToken || null);
  const [domainVerified, setDomainVerified] = useState(Boolean(store.settings?.domainVerifiedAt));
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const selectedTheme =
    STORE_THEME_PRESETS.find((t) => t.id === themePreset) || STORE_THEME_PRESETS[0];
  const selectedColor =
    STORE_COLOR_PRESETS.find((c) => c.id === brandColorPreset) || STORE_COLOR_PRESETS[0];

  async function uploadBrandMedia(target: "logo" | "banner", file: File) {
    setUploadingMedia(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/seller/media", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error || "Image upload failed");
        return;
      }
      if (target === "logo") setLogoKey(d.url);
      else setBannerKey(d.url);
      setMsg(`${target === "logo" ? "Logo" : "Banner"} uploaded — click Save Storefront to publish.`);
    } finally {
      setUploadingMedia(false);
    }
  }

  async function saveStore(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const bioLinks = bioLinksText
        .split("\n")
        .map((line) => line.split("|").map((s) => s.trim()))
        .filter((parts) => parts.length >= 2 && parts[0].length >= 2 && parts[1].length >= 1)
        .slice(0, 6)
        .map(([label, url, badge]) => ({ label, url, ...(badge ? { badge } : {}) }));

      const res = await fetch("/api/seller/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          tagline: tagline || null,
          description,
          categoryId: categoryId || null,
          logoKey,
          bannerKey,
          contactEmail,
          contactPhone: contactPhone || null,
          businessName: businessName || null,
          status,
          themePreset,
          brandColorPreset,
          typographyPreset,
          layoutMode,
          socialLinks: {
            website,
            twitter,
            instagram,
            telegram,
            announcementText,
            bioLinks,
          },
          customDomain: store.customDomainAllowed ? customDomain || null : null,
        }),
      });
      const d = await res.json();
      if (!res.ok) setErr(d.error || "Failed to update store");
      else {
        setMsg("Storefront settings saved and live.");
        setVerifyToken(d.settings?.domainVerificationToken || null);
        setDomainVerified(Boolean(d.settings?.domainVerifiedAt));
      }
    } finally {
      setSaving(false);
    }
  }

  async function verifyDomainDns() {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/seller/store/verify-domain", { method: "POST" });
    const d = await res.json();
    if (!res.ok) setErr(d.error || "DNS check failed");
    else {
      setDomainVerified(true);
      setMsg(`Custom domain ${d.domain} verified!`);
    }
  }

  return (
    <div className="grid xl:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={saveStore}
        className="xl:col-span-7 bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 space-y-5"
      >
        {msg && (
          <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-sm text-[#22C55E]">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
            {err}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1E293B]">
          <div>
            <h2 className="text-lg font-semibold text-white">Store Profile & Visuals</h2>
            <p className="text-xs text-[#94A3B8]">Public URL: /store/{store.slug}</p>
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "ACTIVE" | "UNPUBLISHED")}
            className="h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs font-semibold text-white"
          >
            <option value="ACTIVE">Published (Public)</option>
            <option value="UNPUBLISHED">Unpublished (Hidden)</option>
          </select>
        </div>

        {/* Logo & Promotional Banner Upload */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-white">Store Logo (PNG/JPG/WEBP)</p>
            <div className="flex items-center gap-3">
              {logoKey ? (
                <Image
                  src={logoKey}
                  alt="Store logo"
                  width={44}
                  height={44}
                  className="w-11 h-11 rounded-full object-cover border border-[#1E293B]"
                />
              ) : (
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm"
                  style={{ backgroundColor: selectedColor.hex }}
                >
                  {name.slice(0, 2).toUpperCase() || "ST"}
                </div>
              )}
              <label className="px-3 py-1.5 rounded-lg bg-[#101A2B] border border-[#1E293B] text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5 text-[#60A5FA]" />
                {uploadingMedia ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBrandMedia("logo", f);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-white">Store Hero Banner (Wide Promo)</p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#94A3B8] truncate">
                {bannerKey ? "Custom banner active" : "Auto-generated store hero"}
              </span>
              <label className="px-3 py-1.5 rounded-lg bg-[#101A2B] border border-[#1E293B] text-xs text-white cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                <ImagePlus className="w-3.5 h-3.5 text-[#60A5FA]" />
                Upload Banner
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBrandMedia("banner", f);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Store Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0B1220]">
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#94A3B8] mb-1">Creator Tagline / Bio Headline</label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Design Systems · 1:1 Calls · Locked Telegram Community"
            className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs text-[#94A3B8] mb-1">Store Description</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Contact Email</label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Contact Phone</label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Business Name</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
        </div>

        {/* Appearance Presets */}
        <div className="pt-3 border-t border-[#1E293B] space-y-4">
          <h3 className="text-sm font-semibold text-white">Storefront Appearance</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">Default Theme Mode</label>
              <div className="grid grid-cols-2 gap-2">
                {STORE_THEME_PRESETS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemePreset(t.id)}
                    className={`px-3 py-2 rounded-lg border text-xs text-left cursor-pointer ${
                      themePreset === t.id
                        ? "border-[#2563EB] bg-[#2563EB]/15 text-white"
                        : "border-[#1E293B] bg-[#0B1220] text-[#94A3B8]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">Buy & Page Button Accent</label>
              <div className="grid grid-cols-2 gap-2">
                {STORE_COLOR_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setBrandColorPreset(c.id)}
                    className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                      brandColorPreset === c.id
                        ? "border-[#2563EB] bg-[#2563EB]/15 text-white"
                        : "border-[#1E293B] bg-[#0B1220] text-[#94A3B8]"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Typography</label>
              <select
                value={typographyPreset}
                onChange={(e) => setTypographyPreset(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              >
                {STORE_TYPOGRAPHY_PRESETS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0B1220]">
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Product Layout</label>
              <select
                value={layoutMode}
                onChange={(e) => setLayoutMode(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              >
                <option value="GRID">2-Col Mobile / Multi-Col Grid</option>
                <option value="COMPACT">Compact List Grid</option>
                <option value="EDITORIAL">Editorial Showcase</option>
              </select>
            </div>
          </div>
        </div>

        {/* SuperProfile Link-in-Bio, Promo Strip & Socials */}
        <div className="pt-3 border-t border-[#1E293B] space-y-4">
          <h3 className="text-sm font-semibold text-white">SuperProfile Bio Links & Social Handles</h3>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Top Announcement Ticker (Optional)
            </label>
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g. Flash Sale: 40% Off UI Systems + Free Resource Guide"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Website URL</label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourstudio.com"
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">X / Twitter Handle</label>
              <input
                type="text"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="@yourstudio"
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Instagram Handle</label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@yourstudio"
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Telegram Channel / Bot</label>
              <input
                type="text"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="https://t.me/yourcommunity"
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Pinned Link-in-Bio Pills (one per line: Label | /path-or-url | Badge)
            </label>
            <textarea
              rows={3}
              value={bioLinksText}
              onChange={(e) => setBioLinksText(e.target.value)}
              placeholder={"Grab Free Cheatsheet | /product/free-guide | FREE\nJoin Telegram VIP | /product/vip-community | VIP"}
              className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[#60A5FA]" />
              Custom Store Domain ({store.planCode} Plan)
            </span>
            {domainVerified && (
              <span className="text-xs text-[#22C55E] inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                DNS Verified
              </span>
            )}
          </div>
          <input
            type="text"
            disabled={!store.customDomainAllowed}
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder={
              store.customDomainAllowed
                ? "store.yourdomain.com"
                : "Upgrade to Creator Pro or Studio Business to connect a custom domain"
            }
            className="w-full h-9 px-3 rounded-lg bg-[#070B14] border border-[#1E293B] text-xs text-white disabled:opacity-50"
          />
          {verifyToken && !domainVerified && (
            <div className="text-xs text-[#94A3B8] space-y-2">
              <p>
                Add a DNS TXT record on <code className="text-white">{customDomain}</code> with value:{" "}
                <code className="text-[#60A5FA] break-all">{verifyToken}</code>
              </p>
              <button
                type="button"
                onClick={verifyDomainDns}
                className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Verify DNS TXT Record
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Link
            href={`/store/${store.slug}`}
            className="text-xs text-[#60A5FA] hover:underline inline-flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            Open Public Storefront
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Storefront"}
          </button>
        </div>
      </form>

      {/* Live Storefront Preview (reflects Light/Dark + Rose/Blue + Buy & Page cards) */}
      <div className="xl:col-span-5 bg-[#101A2B] border border-[#1E293B] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#94A3B8]">
          <span className="font-semibold text-white">Live Storefront Preview</span>
          <span>
            {selectedTheme.label} · {selectedColor.label}
          </span>
        </div>

        <div
          className="rounded-xl border border-[#1E293B] p-4 space-y-4"
          style={{
            backgroundColor: selectedTheme.bg,
            color: selectedTheme.isLight ? "#0F172A" : "#FFFFFF",
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0"
              style={{ backgroundColor: selectedColor.hex }}
            >
              {name.slice(0, 2).toUpperCase() || "ST"}
            </span>
            <div className="flex-1 h-8 rounded-full border border-[#CBD5E1]/30 bg-black/5 px-3 flex items-center text-[11px] opacity-70">
              Search digital products...
            </div>
          </div>

          <div
            className="rounded-xl p-3 text-xs font-semibold"
            style={{
              backgroundColor: `${selectedColor.hex}18`,
              border: `1px solid ${selectedColor.hex}40`,
            }}
          >
            {name || "Your Store"} — Digital Bundle Showcase
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {(store.products.length > 0
              ? store.products.slice(0, 2)
              : [
                  { id: "p1", title: "1500+ Reels Bundle", pricePaise: 9900, status: "PUBLISHED" },
                  { id: "p2", title: "10,000+ PSD Pack", pricePaise: 19900, status: "PUBLISHED" },
                ]
            ).map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-[#1E293B]/20 p-2.5 space-y-2"
                style={{ backgroundColor: selectedTheme.card }}
              >
                <p className="text-xs font-semibold truncate">{p.title}</p>
                <p className="text-sm font-bold">{formatCurrency(p.pricePaise)}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <span
                    className="text-[10px] font-semibold text-white text-center py-1 rounded-full"
                    style={{ backgroundColor: selectedColor.hex }}
                  >
                    Buy
                  </span>
                  <span
                    className="text-[10px] font-semibold text-white text-center py-1 rounded-full"
                    style={{ backgroundColor: selectedColor.hex }}
                  >
                    Page
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
