import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CaptureForm } from "./CaptureForm";
import { BRANDING_SELECT, resolveBranding, PLATFORM_NAME } from "@/lib/branding";
import { SITE_URL } from "@/lib/site";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ orgId: string }>;
}

async function getOrg(orgId: string) {
  const id = orgId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!id) return null;
  return prisma.organization.findUnique({
    where: { id },
    select: { id: true, ...BRANDING_SELECT },
  });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orgId } = await params;
  const org = await getOrg(orgId);
  if (!org) return { title: "Get in touch", robots: { index: false, follow: false } };
  const brand = resolveBranding(org);
  return {
    title: brand.headline,
    description: brand.subtext,
    robots: { index: false, follow: false }, // per-tenant capture pages aren't for the index
  };
}

export default async function CapturePage({ params }: PageProps) {
  const { orgId } = await params;
  const org = await getOrg(orgId);

  if (!org) notFound();

  const brand = resolveBranding(org);

  // The public capture page follows the visitor's system theme rather than the
  // app's stored preference (they're anonymous, no localStorage yet), so it
  // reads well in both light and dark. Business branding sits on top of that.
  return (
    <div className="lfx-capture-root min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-8">
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.logoUrl}
              alt={`${brand.name} logo`}
              className="mb-5 h-14 w-auto max-w-[220px] object-contain"
            />
          ) : (
            <div
              className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-bold text-white"
              style={{ backgroundColor: brand.color }}
              aria-hidden="true"
            >
              {brand.name.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="lfx-capture-title text-2xl font-bold">{brand.headline}</h1>
          <p className="lfx-capture-subtext mt-2 text-sm">{brand.subtext}</p>
        </div>

        <CaptureForm
          orgId={org.id}
          accentColor={brand.color}
          buttonLabel={brand.buttonLabel}
        />

        <PlatformMark variant={brand.platformMark} />
      </div>
    </div>
  );
}

/**
 * "Powered by LeadFlowX" credit. Always rendered — prominent on free/trial,
 * subtle on paid. Never removed (see src/lib/branding.ts).
 */
function PlatformMark({ variant }: { variant: "prominent" | "subtle" }) {
  const prominent = variant === "prominent";
  return (
    <p
      className={`mt-6 text-center ${
        prominent ? "lfx-mark-prominent text-xs" : "lfx-mark-subtle text-[10px]"
      }`}
    >
      Powered by{" "}
      <a
        href={SITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold underline-offset-2 hover:underline"
      >
        {PLATFORM_NAME}
      </a>
    </p>
  );
}
