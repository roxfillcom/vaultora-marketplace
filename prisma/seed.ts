import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import argon2 from "argon2";
import { PrismaClient, ProductType } from "@prisma/client";

const prisma = new PrismaClient();

const CATEGORIES = [
  { name: "E-books", slug: "e-books", iconName: "BookOpen", description: "Technical handbooks, playbooks, and digital guides", sortOrder: 1 },
  { name: "Online Courses", slug: "online-courses", iconName: "GraduationCap", description: "Self-paced video cohorts and workshops", sortOrder: 2 },
  { name: "Templates", slug: "templates", iconName: "LayoutTemplate", description: "Notion, Figma, SaaS boilerplates, and UI kits", sortOrder: 3 },
  { name: "Graphics & Design", slug: "graphics-design", iconName: "Palette", description: "Icon packs, 3D renders, and brand systems", sortOrder: 4 },
  { name: "Software & Tools", slug: "software-tools", iconName: "Terminal", description: "CLI utilities, browser extensions, and scripts", sortOrder: 5 },
  { name: "Presets", slug: "presets", iconName: "Sliders", description: "Lightroom LUTs, synth patches, and DAW racks", sortOrder: 6 },
  { name: "Music & Audio", slug: "music-audio", iconName: "Music", description: "Royalty-free stems, loops, and sound effects", sortOrder: 7 },
  { name: "Documents", slug: "documents", iconName: "FileText", description: "Legal templates, financial models, and SOPs", sortOrder: 8 },
  { name: "Digital Assets", slug: "digital-assets", iconName: "Layers", description: "Curated bundles, textures, and digital kits", sortOrder: 9 },
  { name: "Other Digital Products", slug: "other-digital-products", iconName: "Package", description: "Specialized digital downloads and licenses", sortOrder: 10 },
];

async function ensurePrivateSampleFile(filename: string, contents: string) {
  const baseDir = path.resolve(process.cwd(), process.env.LOCAL_PRIVATE_STORAGE_DIR || ".private-storage");
  fs.mkdirSync(baseDir, { recursive: true });
  const key = `seed-${filename}`;
  const fullPath = path.join(baseDir, key);
  const buf = Buffer.from(contents, "utf8");
  fs.writeFileSync(fullPath, buf);
  return {
    storageKey: key,
    sizeBytes: buf.byteLength,
    sha256: crypto.createHash("sha256").update(buf).digest("hex"),
  };
}

async function main() {
  // 1. Platform Settings singleton
  await prisma.platformSettings.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      platformName: "Vaultora",
      supportEmail: "support@vaultora.local",
      defaultCurrency: "INR",
      platformFeeBps: 500,
      gstTaxBps: 1800,
      defaultAffiliateBps: 2500,
      affiliateHoldDays: 7,
      affiliateAttributionDays: 30,
      minWithdrawalPaise: 50000,
      payoutScheduleText: "Weekly settlements every Friday after admin verification",
      maintenanceMode: false,
      requireStoreApproval: false,
      requireProductApproval: false,
      requireAffiliateApproval: false,
    },
  });

  // 2. Categories
  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const row = await prisma.productCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        iconName: cat.iconName,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categoryMap.set(cat.slug, row.id);
  }

  // 3. Subscription Plans
  const plans = [
    {
      code: "FREE",
      name: "Starter",
      description: "Launch your digital storefront with instant Razorpay checkout and secure file delivery.",
      monthlyPricePaise: 0,
      platformFeeBps: 500,
      maxProducts: 10,
      customDomainAllowed: false,
      bundlesAllowed: false,
      affiliateProgramAllowed: true,
      featuresJson: [
        "Up to 10 published digital products",
        "5% platform fee per transaction",
        "Private signed-URL digital delivery",
        "Built-in affiliate program participation",
        "Standard store appearance presets",
      ],
    },
    {
      code: "PRO",
      name: "Creator Pro",
      description: "Lower transaction fees, custom store domains, coupons, and advanced analytics.",
      monthlyPricePaise: 149900,
      platformFeeBps: 250,
      maxProducts: 100,
      customDomainAllowed: true,
      bundlesAllowed: true,
      affiliateProgramAllowed: true,
      featuresJson: [
        "Up to 100 published digital products",
        "2.5% reduced platform fee",
        "Custom domain DNS verification",
        "Product bundles & upsell workflows",
        "Priority seller payouts & coupon engine",
      ],
    },
    {
      code: "BUSINESS",
      name: "Studio Business",
      description: "Designed for high-volume digital studios, cohorts, and software teams.",
      monthlyPricePaise: 499900,
      platformFeeBps: 100,
      maxProducts: 1000,
      customDomainAllowed: true,
      bundlesAllowed: true,
      affiliateProgramAllowed: true,
      featuresJson: [
        "Unlimited active product listings",
        "1% platform fee on gross sales",
        "Custom domains & priority verification",
        "Dedicated affiliate campaign controls",
        "Automated GST invoice & ledger exports",
      ],
    },
  ];

  const planMap = new Map<string, string>();
  for (const plan of plans) {
    const p = await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: plan,
      create: plan,
    });
    planMap.set(plan.code, p.id);
  }

  // 4. Non-privileged showcase creators (random unguessable passwords — no default credentials)
  const randomHash = await argon2.hash(crypto.randomBytes(32).toString("hex"), {
    type: argon2.argon2id,
  });

  const creators = [
    {
      email: "aarav.studio@vaultora.example",
      name: "Aarav Mehta",
      storeName: "Aarav UI Studio",
      storeSlug: "aarav-ui-studio",
      storeDesc: "Production-grade Figma systems, Tailwind v4 kits, and SaaS interface blueprints crafted for modern engineering teams.",
      categorySlug: "templates",
      isFeatured: true,
      planCode: "PRO",
    },
    {
      email: "kinetix.labs@vaultora.example",
      name: "Divya Krishnan",
      storeName: "Kinetix Engineering",
      storeSlug: "kinetix-engineering",
      storeDesc: "Deep-dive distributed systems architecture handbooks, Next.js full-stack boilerplates, and database engineering courses.",
      categorySlug: "e-books",
      isFeatured: true,
      planCode: "BUSINESS",
    },
    {
      email: "soundforge.in@vaultora.example",
      name: "Rohan Deshmukh",
      storeName: "SoundForge India",
      storeSlug: "soundforge-india",
      storeDesc: "Analog-modeled synthesizer preset packs, 24-bit WAV stems, and mastering chains for film and electronic producers.",
      categorySlug: "presets",
      isFeatured: true,
      planCode: "FREE",
    },
  ];

  const storeIds: Record<string, string> = {};
  for (const c of creators) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: { name: c.name },
      create: {
        name: c.name,
        email: c.email,
        emailVerifiedAt: new Date(),
        passwordHash: randomHash,
        termsAcceptedAt: new Date(),
        roles: {
          create: [{ role: "BUYER" }, { role: "SELLER", grantedBy: "ONBOARDING_SEED" }],
        },
      },
    });

    const store = await prisma.store.upsert({
      where: { slug: c.storeSlug },
      update: {
        name: c.storeName,
        description: c.storeDesc,
        isFeatured: c.isFeatured,
        verifiedBadge: true,
        tagline:
          c.storeSlug === "aarav-ui-studio"
            ? "Design Systems · UI Kits · 1:1 Portfolio Reviews & VIP Community"
            : c.storeSlug === "kinetix-engineering"
              ? "Systems Engineering · Paid Cohorts · Ledger Blueprints"
              : "Synth Presets · Analog Packs · Film Score Libraries",
      },
      create: {
        ownerId: user.id,
        name: c.storeName,
        slug: c.storeSlug,
        description: c.storeDesc,
        tagline:
          c.storeSlug === "aarav-ui-studio"
            ? "Design Systems · UI Kits · 1:1 Portfolio Reviews & VIP Community"
            : undefined,
        verifiedBadge: true,
        categoryId: categoryMap.get(c.categorySlug),
        contactEmail: c.email,
        status: "ACTIVE",
        isFeatured: c.isFeatured,
        agreementAcceptedAt: new Date(),
        viewsCount: 1240,
        settings: {
          create: {
            themePreset: c.storeSlug === "aarav-ui-studio" ? "LIGHT" : "OBSIDIAN",
            brandColorPreset: c.storeSlug === "aarav-ui-studio" ? "ROSE" : "BLUE",
            typographyPreset: "INTER",
            layoutMode: "GRID",
            socialLinksJson: {
              website: `https://vaultora.local/store/${c.storeSlug}`,
              instagram: `@${c.storeSlug.replace(/-/g, "")}`,
              youtube: `@${c.storeSlug.replace(/-/g, "")}`,
              telegram: `https://t.me/${c.storeSlug}`,
              announcementText:
                c.storeSlug === "aarav-ui-studio"
                  ? "Flash Drop Live: Save up to 40% on UI Systems + Grab Free 2026 Token Guide"
                  : "",
              bioLinks:
                c.storeSlug === "aarav-ui-studio"
                  ? [
                      { label: "Grab Free Design Cheatsheet", url: "/product/saas-design-tokens-cheatsheet-free", badge: "FREE" },
                      { label: "Join Telegram VIP Community", url: "/product/design-founders-vip-telegram", badge: "VIP" },
                      { label: "Book 1:1 Portfolio Audit", url: "/product/1on1-design-system-review-call", badge: "1:1" },
                    ]
                  : [],
            },
          },
        },
        subscription: {
          create: {
            planId: planMap.get(c.planCode)!,
            status: "ACTIVE",
          },
        },
      },
    });

    if (c.storeSlug === "aarav-ui-studio") {
      await prisma.storeSettings.updateMany({
        where: { storeId: store.id },
        data: {
          themePreset: "LIGHT",
          brandColorPreset: "ROSE",
          socialLinksJson: {
            website: `https://vaultora.local/store/${c.storeSlug}`,
            instagram: "@aarav.uistudio",
            youtube: "@aaravdesignlabs",
            telegram: "https://t.me/aarav_uistudio",
            announcementText:
              "Flash Drop Live: Save up to 40% on UI Systems + Grab Free 2026 Token Guide",
            bioLinks: [
              { label: "Grab Free Design Cheatsheet", url: "/product/saas-design-tokens-cheatsheet-free", badge: "FREE" },
              { label: "Join Telegram VIP Community", url: "/product/design-founders-vip-telegram", badge: "VIP" },
              { label: "Book 1:1 Portfolio Audit", url: "/product/1on1-design-system-review-call", badge: "1:1" },
            ],
          },
        },
      });
    }

    // Ensure seller ledger accounts exist
    for (const accType of ["SELLER_PENDING", "SELLER_AVAILABLE", "SELLER_WITHDRAWN"] as const) {
      await prisma.ledgerAccount.upsert({
        where: {
          ownerUserId_accountType_currency: {
            ownerUserId: user.id,
            accountType: accType,
            currency: "INR",
          },
        },
        update: {},
        create: {
          ownerUserId: user.id,
          storeId: store.id,
          accountType: accType,
          currency: "INR",
          balancePaise: 0,
        },
      });
    }

    storeIds[c.storeSlug] = store.id;
  }

  // Ensure platform revenue & tax ledger accounts
  // Since ownerUserId is nullable, check by findFirst before creating
  for (const sysType of ["PLATFORM_REVENUE", "TAX_RESERVE", "REFUNDS_CONTRA"] as const) {
    const existing = await prisma.ledgerAccount.findFirst({
      where: { ownerUserId: null, accountType: sysType, currency: "INR" },
    });
    if (!existing) {
      await prisma.ledgerAccount.create({
        data: { ownerUserId: null, accountType: sysType, currency: "INR", balancePaise: 0 },
      });
    }
  }

  // 5. Showcase Published Products
  const sampleVaultFile = await ensurePrivateSampleFile(
    "vaultora-sample-handbook.txt",
    "Vaultora Verified Digital Asset Package\nIncludes license certificate, documentation, and starter templates.\n"
  );

  const products = [
    {
      storeSlug: "aarav-ui-studio",
      categorySlug: "templates",
      title: "Obsidian Fintech UI & Component Kit",
      slug: "obsidian-fintech-ui-kit",
      summary: "140+ responsive dark-mode SaaS screens, data tables, and chart primitives built for Tailwind & Figma.",
      description:
        "A complete production interface library engineered for SaaS founders, fintech dashboards, and multi-vendor marketplaces. Includes responsive mobile bottom navigation, accessible modal patterns, table-to-card layouts, and dark-navy semantic tokens.",
      productType: ProductType.TEMPLATE,
      pricePaise: 249900,
      discountPricePaise: 189900,
      cover: "/images/product-ui-kit.jpg",
      isFeatured: true,
      affiliateCommissionBps: 3000,
      salesCount: 184,
      viewsCount: 2940,
      featuresList: [
        "140+ Figma & React Tailwind components",
        "Responsive mobile card & drawer variants",
        "Lifetime commercial team license",
        "WCAG AA dark contrast verified tokens",
      ],
    },
    {
      storeSlug: "kinetix-engineering",
      categorySlug: "e-books",
      title: "Software Engineering Architecture Guide (2026 Edition)",
      slug: "software-engineering-architecture-guide",
      summary: "280-page handbook on distributed systems, PostgreSQL double-entry ledgers, and payment webhooks.",
      description:
        "Master real-world backend architecture from database normalization and append-only financial ledgers to idempotent payment gateway integration, RBAC enforcement, and zero-downtime migrations.",
      productType: ProductType.EBOOK,
      pricePaise: 149900,
      discountPricePaise: 99900,
      cover: "/images/product-architecture-guide.jpg",
      isFeatured: true,
      affiliateCommissionBps: 3500,
      salesCount: 312,
      viewsCount: 4120,
      featuresList: [
        "280-page illustrated PDF & EPUB formats",
        "Production PostgreSQL ledger SQL scripts",
        "Webhook idempotency & security checklists",
        "Free lifetime errata & edition updates",
      ],
    },
    {
      storeSlug: "soundforge-india",
      categorySlug: "presets",
      title: "Studio Preset Pack // 01 — Analog & Modular",
      slug: "studio-preset-pack-01",
      summary: "120 precision synth patches, 48kHz 24-bit WAV transient stems, and mastering racks.",
      description:
        "Hand-crafted hardware-sampled synthesizer presets and signal-processing chains tailored for ambient scores, electronic music, and trailer sound design. 100% royalty-free commercial release rights included.",
      productType: ProductType.ZIP,
      pricePaise: 179900,
      discountPricePaise: null,
      cover: "/images/product-audio-presets.jpg",
      isFeatured: true,
      affiliateCommissionBps: 2500,
      salesCount: 97,
      viewsCount: 1650,
      featuresList: [
        "120 Serum & Vital modular patches",
        "48kHz / 24-bit lossless WAV stem archive",
        "100% royalty-free commercial clearance",
        "Instant ZIP checksum-verified delivery",
      ],
    },
    {
      storeSlug: "kinetix-engineering",
      categorySlug: "online-courses",
      title: "Full-Stack Fintech Payments & Ledger Workshop",
      slug: "fullstack-fintech-payments-workshop",
      summary: "Hands-on video curriculum covering Razorpay Orders, HMAC signatures, and payout reconciliation.",
      description:
        "Step-by-step engineering course walking through server-side order locking, webhook signature verification, refund reversals, GST invoicing, and multi-tenant isolation in modern TypeScript backends.",
      productType: ProductType.COURSE,
      pricePaise: 399900,
      discountPricePaise: 299900,
      cover: "/images/product-architecture-guide.jpg",
      isFeatured: true,
      affiliateCommissionBps: 3000,
      salesCount: 142,
      viewsCount: 2210,
      featuresList: [
        "12 hours of 4K HD architecture walkthroughs",
        "Complete TypeScript & Prisma source labs",
        "Razorpay webhook test suite templates",
        "Certificate & codebase updates included",
      ],
    },
    {
      storeSlug: "aarav-ui-studio",
      categorySlug: "graphics-design",
      title: "Isometric Dark SaaS Illustration Bundle",
      slug: "isometric-dark-saas-illustrations",
      summary: "45 high-resolution 4K vector & PNG hardware/cloud scenes for product launches.",
      description:
        "Clean isometric dark-navy visual scenes designed for developer tools, cloud infrastructure landing pages, and pitch decks. Delivered in layered SVG, Figma, and 4K transparent PNG formats.",
      productType: ProductType.GRAPHICS,
      pricePaise: 129900,
      discountPricePaise: null,
      cover: "/images/product-ui-kit.jpg",
      isFeatured: false,
      affiliateCommissionBps: 2000,
      salesCount: 76,
      viewsCount: 1180,
      featuresList: [
        "45 modular isometric vector scenes",
        "Layered Figma + raw SVG source files",
        "Commercial client project rights",
      ],
    },
    {
      storeSlug: "soundforge-india",
      categorySlug: "music-audio",
      title: "Cinema Tension & Sub-Bass Score Library",
      slug: "cinema-tension-sub-bass-library",
      summary: "80 lossless atmospheric drones, pulses, and trailer transitions for film & games.",
      description:
        "Broadcast-ready sub-bass beds, rhythmic analog pulses, and transition risers recorded at 24-bit/48kHz for YouTube documentaries, indie games, and commercial trailers.",
      productType: ProductType.AUDIO,
      pricePaise: 159900,
      discountPricePaise: 119900,
      cover: "/images/product-audio-presets.jpg",
      isFeatured: false,
      affiliateCommissionBps: 2500,
      salesCount: 64,
      viewsCount: 940,
      featuresList: [
        "80 broadcast-ready WAV tracks & stems",
        "Metadata tagged for Premiere & DaVinci",
        "YouTube Content-ID safe commercial license",
      ],
    },
    {
      storeSlug: "aarav-ui-studio",
      categorySlug: "templates",
      title: "SaaS Design Tokens Cheatsheet (Free Drop)",
      slug: "saas-design-tokens-cheatsheet-free",
      summary: "Zero-cost typography scales, Tailwind v4 variables, and elevation cheatsheet PDF.",
      description:
        "Download Aarav UI Studio's verified color contrast and spacing playbook free of cost. Unlocks immediately into your buyer vault without checkout fees.",
      productType: ProductType.PDF,
      isFree: true,
      pricePaise: 0,
      discountPricePaise: null,
      cover: "/images/product-ui-kit.jpg",
      isFeatured: false,
      affiliateCommissionBps: 500,
      salesCount: 620,
      viewsCount: 5400,
      featuresList: [
        "24-page interactive spacing & contrast PDF",
        "Tailwind v4 CSS variables starter snippet",
        "Instant free download with lifetime access",
      ],
      offeringDetails: {
        faqItems: [
          {
            q: "Is this completely free with zero hidden charges?",
            a: "Yes — click Unlock Free to immediately access the PDF from your Downloads dashboard.",
          },
        ],
      },
    },
    {
      storeSlug: "aarav-ui-studio",
      categorySlug: "online-courses",
      title: "Design Founders VIP Telegram Community",
      slug: "design-founders-vip-telegram",
      summary: "Private Telegram group with weekly UI teardown streams, job board, and template drops.",
      description:
        "Join 1,400+ product designers and indie SaaS founders inside our curated Telegram channel. Unlock private invite credentials and monthly Figma drops right after verification.",
      productType: ProductType.COMMUNITY_PASS,
      isFree: false,
      pricePaise: 199900,
      discountPricePaise: 49900,
      cover: "/images/product-architecture-guide.jpg",
      isFeatured: true,
      affiliateCommissionBps: 3000,
      salesCount: 285,
      viewsCount: 3890,
      featuresList: [
        "Instant private Telegram invite link unlock",
        "Weekly live SaaS teardown & feedback threads",
        "Monthly bonus Figma components included",
      ],
      offeringDetails: {
        platformName: "Telegram VIP",
        seatsLabel: "Open Batch · Instant Invite",
        faqItems: [
          {
            q: "How do I receive the Telegram invite?",
            a: "Immediately upon payment verification, your private invite token and welcome packet appear inside My Downloads.",
          },
        ],
      },
    },
    {
      storeSlug: "aarav-ui-studio",
      categorySlug: "other-digital-products",
      title: "1:1 Design System & Storefront Audit Call",
      slug: "1on1-design-system-review-call",
      summary: "45-minute live architecture & UI/UX review with actionable Figma annotations.",
      description:
        "Book a focused 1:1 mentoring call covering SaaS conversion rates, design systems, and React/Tailwind Polish. Includes annotated Loom + action checklist.",
      productType: ProductType.CONSULTATION,
      isFree: false,
      pricePaise: 299900,
      discountPricePaise: 149900,
      cover: "/images/product-ui-kit.jpg",
      isFeatured: false,
      affiliateCommissionBps: 2000,
      salesCount: 89,
      viewsCount: 1520,
      featuresList: [
        "45-min live Google Meet / Zoom session",
        "Written Figma UX audit checklist included",
        "Priority calendar slot instructions on checkout",
      ],
      offeringDetails: {
        durationMinutes: 45,
        scheduleText: "Mon–Sat · 4 PM – 9 PM IST slots",
        platformName: "Google Meet",
        seatsLabel: "4 slots left this week",
      },
    },
    {
      storeSlug: "aarav-ui-studio",
      categorySlug: "online-courses",
      title: "Live Framer & AI SaaS UI Masterclass",
      slug: "framer-ai-saas-ui-webinar",
      summary: "90-minute weekend workshop building animated dark/light creator storefronts.",
      description:
        "Hands-on weekend live workshop demonstrating interactive motion primitives, Tailwind v4 tokens, and high-converting checkout layouts, plus replay access.",
      productType: ProductType.WEBINAR_EVENT,
      isFree: false,
      pricePaise: 99900,
      discountPricePaise: 29900,
      cover: "/images/product-ui-kit.jpg",
      isFeatured: true,
      affiliateCommissionBps: 3000,
      salesCount: 340,
      viewsCount: 4200,
      featuresList: [
        "90-minute interactive live coding session",
        "Lifetime HD replay & Figma file archive",
        "Live Q&A with studio engineering leads",
      ],
      offeringDetails: {
        durationMinutes: 90,
        scheduleText: "Saturday · 7:30 PM IST (Replay included)",
        platformName: "Zoom Live",
        seatsLabel: "18 seats remaining",
      },
    },
  ];

  for (const prod of products) {
    const existing = await prisma.product.findUnique({ where: { slug: prod.slug } });
    if (!existing) {
      await prisma.product.create({
        data: {
          storeId: storeIds[prod.storeSlug],
          categoryId: categoryMap.get(prod.categorySlug)!,
          title: prod.title,
          slug: prod.slug,
          summary: prod.summary,
          description: prod.description,
          productType: prod.productType,
          isFree: Boolean((prod as { isFree?: boolean }).isFree),
          pricePaise: prod.pricePaise,
          discountPricePaise: prod.discountPricePaise,
          status: "PUBLISHED",
          isFeatured: prod.isFeatured,
          affiliateEnabled: !(prod as { isFree?: boolean }).isFree,
          affiliateCommissionBps: prod.affiliateCommissionBps,
          affiliateAutoApprove: true,
          salesCount: prod.salesCount,
          viewsCount: prod.viewsCount,
          averageRating: 4.9,
          reviewsCount: 0,
          featuresList: prod.featuresList,
          offeringDetails: (prod as { offeringDetails?: object }).offeringDetails ?? {},
          images: {
            create: [{ storageKey: prod.cover, altText: prod.title, isCover: true, sortOrder: 0 }],
          },
          files: {
            create: [
              {
                storageKey: `${prod.slug}-${sampleVaultFile.storageKey}`,
                originalFilename: `${prod.slug}-package.txt`,
                mimeType: "text/plain",
                detectedExtension: "txt",
                fileSizeBytes: sampleVaultFile.sizeBytes,
                sha256Checksum: sampleVaultFile.sha256,
                isPreview: false,
                maxDownloads: 5,
                scanStatus: "CLEAN",
              },
            ],
          },
        },
      });
      // Ensure actual file exists for that exact storageKey
      const baseDir = path.resolve(process.cwd(), process.env.LOCAL_PRIVATE_STORAGE_DIR || ".private-storage");
      fs.copyFileSync(
        path.join(baseDir, sampleVaultFile.storageKey),
        path.join(baseDir, `${prod.slug}-${sampleVaultFile.storageKey}`)
      );
    }
  }

  // Ensure showcase bundle exists for Aarav UI Studio
  const aaravProds = await prisma.product.findMany({
    where: {
      storeId: storeIds["aarav-ui-studio"],
      slug: { in: ["obsidian-fintech-ui-kit", "isometric-dark-saas-illustrations"] },
    },
    select: { id: true },
  });
  if (aaravProds.length === 2) {
    await prisma.productBundle.upsert({
      where: { slug: "aarav-complete-saas-creator-bundle" },
      update: {},
      create: {
        storeId: storeIds["aarav-ui-studio"],
        title: "Complete SaaS Design & Illustration Mega Bundle",
        slug: "aarav-complete-saas-creator-bundle",
        description: "Get the Obsidian Fintech UI Kit + 45 Isometric Dark SaaS Illustrations in one discounted bundle.",
        bundlePricePaise: 249900,
        items: {
          create: aaravProds.map((p) => ({ productId: p.id })),
        },
      },
    });
  }

  console.log("Vaultora database seeded successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
