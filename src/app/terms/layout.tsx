import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Read the LeadFlowX Terms of Service governing your access to and use of our AI-powered CRM platform, website, and related services.",
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    title: "Terms of Service | LeadFlowX",
    description:
      "The terms governing your access to and use of the LeadFlowX CRM platform and related services.",
    url: "/terms",
    type: "website",
  },
};

export default function TermsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
