export const PLATFORM_DEFAULTS = {
  brandName: "Vaultora",
  tagline: "Create Your Store. Sell Digital Products. Earn More.",
  supportEmail: "support@vaultora.local",
  currency: "INR",
};

export const STORE_THEME_PRESETS = [
  { id: "LIGHT", label: "Crisp Light Store", bg: "#FFFFFF", card: "#F8FAFC", isLight: true },
  { id: "OBSIDIAN", label: "Obsidian Navy", bg: "#070B14", card: "#101A2B", isLight: false },
  { id: "COBALT", label: "Deep Cobalt", bg: "#081020", card: "#0F1E38", isLight: false },
  { id: "SLATE", label: "Graphite Slate", bg: "#090D16", card: "#141B29", isLight: false },
  { id: "MONO", label: "Midnight Mono", bg: "#05070C", card: "#11151E", isLight: false },
] as const;

export const STORE_COLOR_PRESETS = [
  { id: "BLUE", label: "Electric Blue", hex: "#2563EB", accent: "#60A5FA" },
  { id: "ROSE", label: "Vibrant Rose", hex: "#EC1C69", accent: "#F43F5E" },
  { id: "CYAN", label: "Azure Cyan", hex: "#0284C7", accent: "#38BDF8" },
  { id: "EMERALD", label: "Fintech Emerald", hex: "#059669", accent: "#34D399" },
  { id: "AMBER", label: "Warm Gold", hex: "#D97706", accent: "#FBBF24" },
] as const;

export const STORE_TYPOGRAPHY_PRESETS = [
  { id: "INTER", label: "Inter Clean" },
  { id: "MANROPE", label: "Manrope Editorial" },
  { id: "MONO", label: "Technical Mono" },
] as const;

export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  PDF: "PDF Document",
  EBOOK: "E-book",
  ZIP: "Archive (ZIP)",
  TEMPLATE: "Template",
  VIDEO: "Video Asset",
  AUDIO: "Music & Audio",
  COURSE: "Online Course",
  SOFTWARE: "Software & Tool",
  GRAPHICS: "Graphics & Design",
  DOCUMENT: "Digital Document",
  COMMUNITY_PASS: "Locked Community",
  CONSULTATION: "1:1 Call & Coaching",
  WEBINAR_EVENT: "Webinar & Event",
};

export const PRODUCT_TYPE_ACTION_LABELS: Record<string, string> = {
  COMMUNITY_PASS: "Join",
  CONSULTATION: "Book",
  WEBINAR_EVENT: "Reserve",
};

