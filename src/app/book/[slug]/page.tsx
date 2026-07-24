import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { BRANDING_SELECT, resolveBranding, PLATFORM_NAME } from "@/lib/branding";
import { SITE_URL } from "@/lib/site";
import { BookingWidget } from "./BookingWidget";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function getProfile(slug: string) {
  const clean = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!clean) return null;
  return prisma.bookingProfile.findUnique({ where: { slug: clean } });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getProfile(slug);
  if (!profile) return { title: "Book a meeting", robots: { index: false, follow: false } };
  return {
    title: profile.title,
    description: profile.description || undefined,
    robots: { index: false, follow: false },
  };
}

export default async function PublicBookingPage({ params }: PageProps) {
  const { slug } = await params;
  const profile = await getProfile(slug);
  if (!profile || !profile.isActive) notFound();

  const org = await prisma.organization.findUnique({
    where: { id: profile.organizationId },
    select: { id: true, ...BRANDING_SELECT },
  });
  if (!org) notFound();
  const brand = resolveBranding(org);
  const accent = brand.color;

  return (
    <div className="lfx-capture-root min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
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
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            >
              {brand.name.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="lfx-capture-title text-2xl font-bold">{profile.title}</h1>
          {profile.description && (
            <p className="lfx-capture-subtext mt-2 text-sm">{profile.description}</p>
          )}
        </div>

        <BookingWidget slug={profile.slug} accentColor={accent} />

        <div className="mt-4 text-center">
          <a
            href="/book/manage"
            className="lfx-capture-subtext text-xs hover:underline underline-offset-2"
          >
            Already have a booking? Find it here
          </a>
        </div>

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
