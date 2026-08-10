import type { Metadata } from "next";

// These routes (formerly /admin) are admin-only operational tooling. They are
// already gated three ways — the server APIs 403 via requireAdmin(), the
// middleware requires a session, and the client bounces non-admins — so this
// layout is defense-in-depth, not the primary gate. Its one job is to tell
// crawlers to keep away: emit noindex/nofollow so the path never lands in a
// search index or gets advertised. We deliberately do NOT list /flow in
// robots.txt (that would publish the very path we want kept quiet); a
// meta-robots header on the pages themselves is the quieter signal.
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function FlowLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
