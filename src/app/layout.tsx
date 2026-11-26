import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { HashSessionHandler } from "@/components/auth/hash-session-handler";
import { getLocale } from "@/lib/i18n/server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "MOTRIX HUB — Your Entire Digital World",
    template: "%s · MOTRIX HUB",
  },
  description:
    "A centralized command center for GitHub repositories, Vercel deployments, websites, environments, and monitoring.",
  applicationName: "MOTRIX HUB",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#050816",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <a
          href="#main-content"
          className="fixed start-4 top-4 z-[100] -translate-y-24 rounded-lg bg-violet-400 px-4 py-2 text-sm font-semibold text-white transition focus:translate-y-0"
        >
          {locale === "ar" ? "تخطي إلى المحتوى" : "Skip to content"}
        </a>
        <HashSessionHandler />
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
