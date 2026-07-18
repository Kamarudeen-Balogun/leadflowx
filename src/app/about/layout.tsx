import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "LeadFlowX is on a mission to make enterprise-grade sales automation accessible to every business. Learn about our story, values, and the team building the AI-powered CRM.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About LeadFlowX",
    description:
      "We're building the CRM we wished existed — one that uses AI to handle research, scoring, and outreach so sales teams can focus on closing deals.",
    url: "/about",
    type: "website",
  },
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
