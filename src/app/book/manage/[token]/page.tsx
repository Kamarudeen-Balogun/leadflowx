import { prisma } from "@/lib/prisma";
import { BRANDING_SELECT, resolveBranding, PLATFORM_NAME } from "@/lib/branding";
import { SITE_URL } from "@/lib/site";
import { ManageWidget } from "./ManageWidget";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ token: string }>;
}

export const metadata: Metadata = {
  title: "Manage your booking",
  robots: { index: false, follow: false },
};

// Resolve the host org's branding so the manage page matches the booking page.
async function getBranding(token: string) {
  if (!token || token.length < 16) return null;
  const meeting = await prisma.meeting.findUnique({
    where: { manageToken: token },
    select: { organizationId: true },
  });
  if (!meeting) return null;
  const org = await prisma.organization.findUnique({
    where: { id: meeting.organizationId },
    select: { id: true, ...BRANDING_SELECT },
  });
  return org ? resolveBranding(org) : null;
}

export default async function ManageBookingPage({ params }: PageProps) {
  const { token } = await params;
  const brand = await getBranding(token);
  const accent = brand?.color || "#6366F1";

  return (
    <div className="lfx-capture-root min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="flex flex-col items-center text-center mb-8">
          {brand?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.logoUrl}
              alt={`${brand.name} logo`}
              className="mb-5 h-14 w-auto max-w-[220px] object-contain"
            />
          ) : (
            <div
              className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-bold text-white"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            >
              {(brand?.name || "B").charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="lfx-capture-title text-2xl font-bold">Manage your booking</h1>
        </div>

        <ManageWidget token={token} accentColor={accent} />

        <p className="lfx-mark-subtle mt-6 text-center text-[10px]">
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
      </div>
    </div>
  );
}
