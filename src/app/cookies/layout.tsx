import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "Learn how LeadFlowX uses cookies and similar technologies to operate the platform, remember your preferences, and improve your experience.",
  alternates: {
    canonical: "/cookies",
  },
  openGraph: {
    title: "Cookie Policy | LeadFlowX",
    description:
      "How LeadFlowX uses cookies and similar technologies across our CRM platform.",
    url: "/cookies",
    type: "website",
  },
};

export default function CookiesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
