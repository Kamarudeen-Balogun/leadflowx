import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn how LeadFlowX collects, uses, and protects your data. Your data is yours — we never sell it and use industry-standard encryption to protect it.",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    title: "Privacy Policy | LeadFlowX",
    description:
      "How LeadFlowX collects, uses, and protects your data across our AI-powered CRM platform.",
    url: "/privacy",
    type: "website",
  },
};

export default function PrivacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
