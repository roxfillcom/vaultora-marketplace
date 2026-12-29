import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.APP_URL || "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/explore", "/stores", "/store/", "/product/", "/pricing", "/how-it-works", "/affiliate-program", "/legal/"],
        disallow: [
          "/account/",
          "/seller/",
          "/affiliate/",
          "/control-center",
          "/control-center/",
          "/api/",
          "/login",
          "/signup",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
