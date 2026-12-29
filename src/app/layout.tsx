import type { Metadata } from "next";
import { Inter, Manrope, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Vaultora — Multi-Vendor Digital Products Marketplace & Store Builder",
    template: "%s | Vaultora",
  },
  description:
    "Create your store, sell digital products, and earn through tracked affiliate commissions with instant Razorpay checkout and private signed delivery.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${manrope.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#070B14] text-white flex flex-col selection:bg-[#2563EB]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
