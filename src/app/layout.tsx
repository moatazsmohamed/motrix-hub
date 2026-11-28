import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { HashSessionHandler } from "@/components/auth/hash-session-handler";
import { getLocale } from "@/lib/i18n/server";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://motrix-hub.vercel.app"),
  openGraph: {
    type: "website",
    siteName: "MOTRIX HUB",
    title: "موتريكس هاب | MOTRIX HUB",
    description: "مركز قيادة واحد لمستودعات GitHub ونشرات Vercel والمواقع والبيئات والمراقبة.",
    locale: "ar_EG",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "موتريكس هاب - عالمك الرقمي كله في مكان واحد" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "موتريكس هاب | MOTRIX HUB",
    description: "مركز قيادة واحد لمستودعات GitHub ونشرات Vercel والمواقع والبيئات والمراقبة.",
    images: ["/og-image.png"],
  },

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
  themeColor: "#0B1020",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${inter.variable} ${jakarta.variable} ${plexArabic.variable} h-full antialiased`}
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
