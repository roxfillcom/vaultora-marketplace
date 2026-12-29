"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Copy, FileUp, ImagePlus, Layers, Plus, Sparkles, Trash2 } from "lucide-react";
import { formatBytes, formatCurrency } from "@/lib/format";
import { PRODUCT_TYPE_LABELS } from "@/lib/constants";

type ProductRow = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  categoryId: string;
  productType: string;
  pricePaise: number;
  discountPricePaise: number | null;
  status: string;
  salesCount: number;
  viewsCount: number;
  affiliateEnabled: boolean;
  affiliateCommissionBps: number;
  featuresList: string[];
  previewUrl: string | null;
  coverUrl: string;
  files: {
    id: string;
    originalFilename: string;
    detectedExtension: string;
    fileSizeBytes: number;
    scanStatus: string;
  }[];
};

type BundleRow = {
  id: string;
  title: string;
  bundlePricePaise: number;
  items: { product: { id: string; title: string; pricePaise: number } }[];
};

const COVER_CHOICES = [
  { label: "UI Kit Artwork", value: "/images/product-ui-kit.jpg" },
  { label: "Architecture Guide Artwork", value: "/images/product-architecture-guide.jpg" },
  { label: "Audio & Presets Artwork", value: "/images/product-audio-presets.jpg" },
];

export function SellerProductsClient({
  initialProducts,
  initialBundles,
  categories,
}: {
  initialProducts: ProductRow[];
  initialBundles: BundleRow[];
  categories: { id: string; name: string }[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [bundles, setBundles] = useState(initialBundles);
  const [showForm, setShowForm] = useState(false);
  const [showBundleForm, setShowBundleForm] = useState(false);

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [productType, setProductType] = useState("TEMPLATE");
  const [isFree, setIsFree] = useState(false);
  const [priceRupees, setPriceRupees] = useState("1999");
  const [discountRupees, setDiscountRupees] = useState("99");
  const [affiliatePct, setAffiliatePct] = useState("25");
  const [scheduleText, setScheduleText] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [platformName, setPlatformName] = useState("");
  const [seatsLabel, setSeatsLabel] = useState("");
  const [featuresText, setFeaturesText] = useState(
    "Instant ZIP Download\n100% Commercial License\nLifetime Updates"
  );
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewNote, setPreviewNote] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState(COVER_CHOICES[0].value);
  const [publishNow, setPublishNow] = useState(true);

  const [bundleTitle, setBundleTitle] = useState("");
  const [bundleDesc, setBundleDesc] = useState("");
  const [bundlePriceRupees, setBundlePriceRupees] = useState("299");
  const [bundleProductIds, setBundleProductIds] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function uploadCoverImage(file: File) {
    setErr(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/seller/media", { method: "POST", body: fd });
    const d = await res.json();
    if (!res.ok) setErr(d.error || "Cover upload failed");
    else {
      setCoverImageUrl(d.url);
      setMsg("Custom product thumbnail uploaded.");
    }
  }

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const pricePaise = isFree ? 0 : Math.round(Number(priceRupees) * 100);
      const discountPricePaise =
        !isFree && discountRupees ? Math.round(Number(discountRupees) * 100) : null;
      const featuresList = featuresText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);

      const res = await fetch("/api/seller/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary,
          description,
          categoryId,
          productType,
          isFree,
          pricePaise,
          discountPricePaise,
          featuresList,
          offeringDetails: {
            ...(scheduleText.trim() ? { scheduleText: scheduleText.trim() } : {}),
            ...(durationMinutes ? { durationMinutes: Number(durationMinutes) } : {}),
            ...(platformName.trim() ? { platformName: platformName.trim() } : {}),
            ...(seatsLabel.trim() ? { seatsLabel: seatsLabel.trim() } : {}),
          },
          previewUrl: previewUrl || null,
          previewNote: previewNote || null,
          coverImageUrl,
          status: publishNow ? "PUBLISHED" : "DRAFT",
          affiliateEnabled: !isFree && Number(affiliatePct) > 0,
          affiliateCommissionBps: Math.max(
            500,
            Math.min(7000, Math.round(Number(affiliatePct) * 100))
          ),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error || "Could not create product");
        return;
      }
      const nextProd: ProductRow = {
        ...d.product,
        coverUrl: d.product.images?.[0]?.storageKey || coverImageUrl,
      };
      setProducts((prev) => [nextProd, ...prev]);
      setShowForm(false);
      setTitle("");
      setSummary("");
      setDescription("");
      setPreviewUrl("");
      setPreviewNote("");
      setScheduleText("");
      setDurationMinutes("");
      setPlatformName("");
      setSeatsLabel("");
      setIsFree(false);
      setMsg("Digital product created. Upload your deliverable file below.");
    } finally {
      setBusy(false);
    }
  }

  async function createBundle(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/seller/bundles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: bundleTitle,
          description: bundleDesc,
          bundlePricePaise: Math.round(Number(bundlePriceRupees) * 100),
          productIds: bundleProductIds,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error || "Failed to create bundle");
        return;
      }
      setBundles((prev) => [d.bundle, ...prev]);
      setShowBundleForm(false);
      setBundleTitle("");
      setBundleDesc("");
      setBundleProductIds([]);
      setMsg("Digital product bundle published to your storefront!");
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(productId: string, file: File) {
    setErr(null);
    setMsg(null);
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`/api/seller/products/${productId}/files`, {
      method: "POST",
      body: formData,
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || "Upload failed");
      return;
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, files: [...p.files, d.file] } : p
      )
    );
    setMsg(`Securely stored "${d.file.originalFilename}" in private vault.`);
  }

  async function togglePublish(p: ProductRow) {
    const nextStatus = p.status === "PUBLISHED" ? "UNPUBLISHED" : "PUBLISHED";
    const res = await fetch(`/api/seller/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const d = await res.json();
    if (res.ok) {
      setProducts((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, status: d.product.status } : item))
      );
    }
  }

  async function duplicateProduct(id: string) {
    const res = await fetch(`/api/seller/products/${id}`, { method: "POST" });
    const d = await res.json();
    if (res.ok) {
      setProducts((prev) => [
        { ...d.product, coverUrl: d.product.images?.[0]?.storageKey || COVER_CHOICES[0].value },
        ...prev,
      ]);
      setMsg("Product duplicated as Draft.");
    }
  }

  async function deleteProduct(id: string) {
    const res = await fetch(`/api/seller/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#94A3B8]">
          {products.length} product{products.length === 1 ? "" : "s"} · {bundles.length} bundle
          {bundles.length === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowBundleForm(!showBundleForm)}
            className="px-4 py-2.5 rounded-xl bg-[#101A2B] hover:bg-[#142136] border border-[#1E293B] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#60A5FA]" />
            Create Bundle
          </button>
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Digital Product
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-sm text-[#22C55E]">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {err}
        </div>
      )}

      {/* Bundle Form */}
      {showBundleForm && (
        <form
          onSubmit={createBundle}
          className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">Create Digital Product Bundle</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              minLength={4}
              value={bundleTitle}
              onChange={(e) => setBundleTitle(e.target.value)}
              placeholder="e.g. Complete Creator Mega Bundle"
              className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
            <input
              type="number"
              required
              min={10}
              value={bundlePriceRupees}
              onChange={(e) => setBundlePriceRupees(e.target.value)}
              placeholder="Bundle Price (INR ₹)"
              className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <textarea
            required
            rows={2}
            minLength={10}
            value={bundleDesc}
            onChange={(e) => setBundleDesc(e.target.value)}
            placeholder="Describe what buyers save in this bundle..."
            className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
          <div className="space-y-1.5">
            <p className="text-xs text-[#94A3B8]">Select at least 2 products to bundle:</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {products.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 text-xs text-white bg-[#0B1220] border border-[#1E293B] rounded-lg p-2.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={bundleProductIds.includes(p.id)}
                    onChange={(e) =>
                      setBundleProductIds((prev) =>
                        e.target.checked
                          ? [...prev, p.id]
                          : prev.filter((id) => id !== p.id)
                      )
                    }
                    className="accent-[#2563EB]"
                  />
                  <span className="truncate">{p.title}</span>
                </label>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={busy || bundleProductIds.length < 2}
            className="px-5 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            Publish Bundle
          </button>
        </form>
      )}

      {/* Product Creation Form */}
      {showForm && (
        <form
          onSubmit={createProduct}
          className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">New Digital Product</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Product Title *</label>
              <input
                type="text"
                required
                minLength={4}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="1500+ AI Viral Reels Bundle"
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Category *</label>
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
            <label className="block text-xs text-[#94A3B8] mb-1">Short Summary *</label>
            <input
              type="text"
              required
              minLength={10}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Concise one-line value proposition for store cards"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Full Description *</label>
            <textarea
              required
              rows={3}
              minLength={30}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed overview, included files, prerequisites, and license scope..."
              className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>

          {/* Digital Product Features & Preview */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Product Features (one per line)
              </label>
              <textarea
                rows={3}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Live Demo / Preview URL (Optional)
                </label>
                <input
                  type="url"
                  value={previewUrl}
                  onChange={(e) => setPreviewUrl(e.target.value)}
                  placeholder="https://demo.yourstudio.com"
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Preview Note (Optional)
                </label>
                <input
                  type="text"
                  value={previewNote}
                  onChange={(e) => setPreviewNote(e.target.value)}
                  placeholder="e.g. Includes 10 free sample clips & setup PDF"
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
                />
              </div>
            </div>
          </div>

          <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3.5 flex items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => setIsFree(e.target.checked)}
                className="accent-[#22C55E]"
              />
              Free Lead Magnet (₹0 Instant Drop — captures customer leads into CRM)
            </label>
            {isFree && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E]">
                FREE
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Offering Format</label>
              <select
                value={productType}
                onChange={(e) => setProductType(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              >
                {Object.entries(PRODUCT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k} className="bg-[#0B1220]">
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Original Price (INR ₹)</label>
              <input
                type="number"
                required={!isFree}
                disabled={isFree}
                min={isFree ? 0 : 10}
                value={isFree ? "0" : priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Offer Price (₹ Optional)</label>
              <input
                type="number"
                disabled={isFree}
                min={5}
                value={isFree ? "" : discountRupees}
                onChange={(e) => setDiscountRupees(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Affiliate Commission (%)</label>
              <input
                type="number"
                disabled={isFree}
                min={5}
                max={70}
                value={isFree ? "0" : affiliatePct}
                onChange={(e) => setAffiliatePct(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white disabled:opacity-50"
              />
            </div>
          </div>

          {/* Cosmofeed Community / 1:1 Call / Webinar Scheduling Fields */}
          <div className="grid sm:grid-cols-4 gap-3 bg-[#0B1220] border border-[#1E293B] rounded-xl p-3.5">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Platform (Optional)</label>
              <input
                type="text"
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                placeholder="Telegram / Meet / Zoom"
                className="w-full h-9 px-2.5 rounded-lg bg-[#070B14] border border-[#1E293B] text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Schedule / Window</label>
              <input
                type="text"
                value={scheduleText}
                onChange={(e) => setScheduleText(e.target.value)}
                placeholder="Sat 7:30 PM IST / Mon-Fri"
                className="w-full h-9 px-2.5 rounded-lg bg-[#070B14] border border-[#1E293B] text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Duration (Minutes)</label>
              <input
                type="number"
                min={5}
                max={600}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="45"
                className="w-full h-9 px-2.5 rounded-lg bg-[#070B14] border border-[#1E293B] text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Seats / Slot Note</label>
              <input
                type="text"
                value={seatsLabel}
                onChange={(e) => setSeatsLabel(e.target.value)}
                placeholder="10 slots left"
                className="w-full h-9 px-2.5 rounded-lg bg-[#070B14] border border-[#1E293B] text-xs text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#1E293B]">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
              >
                {COVER_CHOICES.map((c) => (
                  <option key={c.value} value={c.value} className="bg-[#0B1220]">
                    {c.label}
                  </option>
                ))}
                {!COVER_CHOICES.some((c) => c.value === coverImageUrl) && (
                  <option value={coverImageUrl}>Custom Uploaded Cover</option>
                )}
              </select>

              <label className="h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-[#60A5FA]" />
                Upload Thumbnail
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadCoverImage(f);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="accent-[#2563EB]"
              />
              Publish immediately
            </label>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Saving..." : "Create Product"}
            </button>
          </div>
        </form>
      )}

      {/* Active Bundles List */}
      {bundles.length > 0 && (
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#60A5FA]" />
            Store Bundles
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {bundles.map((b) => (
              <div key={b.id} className="bg-[#0B1220] border border-[#1E293B] rounded-lg p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white text-sm">{b.title}</span>
                  <span className="font-bold text-[#22C55E]">
                    {formatCurrency(b.bundlePricePaise)}
                  </span>
                </div>
                <p className="text-[#94A3B8] mt-1">
                  Includes: {b.items.map((i) => i.product.title).join(" + ")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Products List */}
      <div className="space-y-4">
        {products.map((p) => (
          <div
            key={p.id}
            className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <Image
                  src={p.coverUrl}
                  alt={p.title}
                  width={56}
                  height={56}
                  className="w-14 h-14 rounded-lg object-cover border border-[#1E293B] shrink-0"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/product/${p.slug}`}
                      className="text-base font-semibold text-white hover:text-[#60A5FA]"
                    >
                      {p.title}
                    </Link>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded border ${
                        p.status === "PUBLISHED"
                          ? "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30"
                          : "bg-[#0B1220] text-[#94A3B8] border-[#1E293B]"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {formatCurrency(p.discountPricePaise ?? p.pricePaise)}{" "}
                    {p.discountPricePaise ? `(was ${formatCurrency(p.pricePaise)})` : ""} ·{" "}
                    {p.salesCount} sales · {(p.affiliateCommissionBps / 100).toFixed(0)}% affiliate
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => togglePublish(p)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs font-medium text-white hover:bg-[#142136] cursor-pointer"
                >
                  {p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                </button>
                <button
                  type="button"
                  onClick={() => duplicateProduct(p.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => deleteProduct(p.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/25 text-xs text-[#EF4444] cursor-pointer"
                  aria-label="Delete product"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {p.featuresList?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.featuresList.map((feat) => (
                  <span
                    key={feat}
                    className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#0B1220] border border-[#1E293B] text-[#94A3B8]"
                  >
                    ✓ {feat}
                  </span>
                ))}
              </div>
            )}

            <div className="bg-[#0B1220] border border-[#1E293B] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-white">
                  Private Deliverable Files ({p.files.length})
                </p>
                {p.files.length === 0 ? (
                  <p className="text-[#F59E0B]">
                    Upload at least one verified digital file (PDF, ZIP, MP4, MP3, TXT, PNG/JPG).
                  </p>
                ) : (
                  p.files.map((f) => (
                    <p key={f.id} className="text-[#94A3B8] font-mono">
                      • {f.originalFilename} ({f.detectedExtension.toUpperCase()} ·{" "}
                      {formatBytes(f.fileSizeBytes)})
                    </p>
                  ))
                )}
              </div>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-semibold cursor-pointer shrink-0 w-fit">
                <FileUp className="w-3.5 h-3.5" />
                Upload File
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadFile(p.id, file);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
