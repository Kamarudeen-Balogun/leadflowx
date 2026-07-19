import type { Metadata, Viewport } from "next";
import "./globals.css";
import Script from "next/script";
import { AppChrome } from "@/components/layout/AppChrome";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { DataProvider } from "@/providers/DataProvider";
import { OrganizationSchema, SoftwareSchema } from "@/components/seo/StructuredData";
import { SITE_URL } from "@/lib/site";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#3B82F6",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LeadFlowX - AI-Powered B2B CRM",
    template: "%s | LeadFlowX",
  },
  description: "Autonomous lead intelligence platform. Capture, enrich, score, and engage leads with AI-driven automation.",
  applicationName: "LeadFlowX",
  keywords: [
    "AI CRM",
    "B2B CRM",
    "lead management",
    "lead enrichment",
    "lead scoring",
    "sales automation",
    "email outreach",
    "pipeline management",
  ],
  manifest: "/manifest.json",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: "LeadFlowX",
    title: "LeadFlowX - AI-Powered B2B CRM",
    description: "Autonomous lead intelligence platform. Capture, enrich, score, and engage leads with AI-driven automation.",
    url: SITE_URL,
    images: [{ url: "/logo.svg", alt: "LeadFlowX" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "LeadFlowX - AI-Powered B2B CRM",
    description: "Autonomous lead intelligence platform. Capture, enrich, score, and engage leads with AI-driven automation.",
    images: ["/logo.svg"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LeadFlowX",
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/logo.svg",
  },
  // Google AdSense verification
  other: {
    "google-adsense-account": "ca-pub-1342701472288552",
  },
};

// Blocking script to prevent theme flash on initial load
// This runs before React hydrates, ensuring correct theme immediately.
// Precedence: explicit saved choice > OS preference (prefers-color-scheme) > light.
// The 'light' class overrides the CSS :root dark defaults.
const themeScript = `
(function() {
  try {
    var saved = localStorage.getItem('theme');
    var isDark;
    if (saved === 'dark' || saved === 'light') {
      isDark = saved === 'dark';
    } else {
      // No saved choice yet — honor the OS setting on first visit.
      isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    if (!isDark) {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  } catch (e) {
    // Default to light if localStorage is unavailable
    document.documentElement.classList.add('light');
  }
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-bg-deep text-text-primary font-sans antialiased">
        <Script
          id="theme-script"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        <OrganizationSchema />
        <SoftwareSchema />
        <LoadingScreen />
        <ThemeProvider />
        <ToastProvider>
          <DataProvider>
            <AppChrome>
              {children}
            </AppChrome>
          </DataProvider>
        </ToastProvider>
      </body>
    </html>
  );
}