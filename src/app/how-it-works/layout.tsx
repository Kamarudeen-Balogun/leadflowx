import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "See how LeadFlowX transforms your sales process in 6 simple steps — from AI lead capture and enrichment to scoring, automated outreach, and closing deals.",
  alternates: {
    canonical: "/how-it-works",
  },
  openGraph: {
    title: "How LeadFlowX Works",
    description:
      "From lead capture to deal closure, see how our AI-powered platform transforms your sales process in 6 simple steps.",
    url: "/how-it-works",
    type: "website",
  },
};

export default function HowItWorksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
