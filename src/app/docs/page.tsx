import Link from "next/link";
import type { Metadata } from "next";
import { docsNav, docDescriptions } from "@/lib/docs-nav";

export const metadata: Metadata = {
  title: "Documentation — LeadFlowX",
  description:
    "Guides and reference for LeadFlowX — capture leads, automate follow-up, connect your own AI, manage your team, and more.",
  openGraph: {
    title: "Documentation — LeadFlowX",
    description:
      "Guides and reference for LeadFlowX — capture leads, automate follow-up, connect your own AI, manage your team, and more.",
    type: "website",
  },
};

export default function DocsIndex() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Documentation</h1>
      <p className="text-text-secondary mb-6">
        Everything you need to capture, qualify, and follow up with leads. Browse by topic
        below, or jump straight into the quick start.
      </p>

      {/* Start-here CTA */}
      <Link
        href="/docs/getting-started"
        className="group flex items-center gap-3 p-4 rounded-lg border border-primary/20 bg-primary/5 hover:bg-primary/10 transition-colors mb-8"
      >
        <span className="w-10 h-10 shrink-0 rounded-lg bg-primary/15 flex items-center justify-center text-primary-light">
          <span className="material-symbols-outlined">rocket_launch</span>
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-text-primary">New to LeadFlowX? Start here</span>
          <span className="block text-xs text-text-secondary">
            Set up your account and capture your first lead in a few minutes.
          </span>
        </span>
        <span className="material-symbols-outlined text-text-secondary group-hover:text-primary-light transition-colors ml-auto shrink-0">
          arrow_forward
        </span>
      </Link>

      {/* Topic sections */}
      <div className="space-y-8">
        {docsNav.map((group) => (
          <section key={group.category}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-3">
              {group.category}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {group.items.map((item) => {
                const desc = docDescriptions[item.slug];
                return (
                  <Link
                    key={item.slug}
                    href={`/docs/${item.slug}`}
                    className="group flex items-start gap-3 p-3 rounded-lg bg-surface-container/30 border border-border-subtle hover:border-primary/40 hover:bg-surface-container-high/40 transition-colors"
                  >
                    <span className="w-8 h-8 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center text-primary-light">
                      <span className="material-symbols-outlined text-base">{item.icon}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-text-primary group-hover:text-primary-light transition-colors">
                        {item.title}
                      </span>
                      {desc && <span className="block text-xs text-text-secondary mt-0.5">{desc}</span>}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
