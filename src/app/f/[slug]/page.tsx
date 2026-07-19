import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PublicForm } from "./PublicForm";
import { BRANDING_SELECT, resolveBranding, PLATFORM_NAME } from "@/lib/branding";
import { SITE_URL } from "@/lib/site";
import type { FormField } from "@/lib/form-schema";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function getForm(slug: string) {
  const clean = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!clean) return null;
  return prisma.leadForm.findUnique({ where: { slug: clean } });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const form = await getForm(slug);
  if (!form) return { title: "Get in touch", robots: { index: false, follow: false } };
  return {
    title: form.name,
    description: form.description || undefined,
    robots: { index: false, follow: false }, // public capture forms aren't for the index
  };
}

export default async function PublicFormPage({ params }: PageProps) {
  const { slug } = await params;
  const form = await getForm(slug);

  if (!form || !form.isActive) notFound();

  const org = await prisma.organization.findUnique({
    where: { id: form.organizationId },
    select: { id: true, ...BRANDING_SELECT },
  });
  if (!org) notFound();
  const brand = resolveBranding(org);
  const fields: FormField[] = JSON.parse(form.fields);
  // Form's own accent overrides the org default when explicitly set.
  const accent = form.accentColor || brand.color;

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
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            >
              {brand.name.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="lfx-capture-title text-2xl font-bold">{form.name}</h1>
          {form.description && (
            <p className="lfx-capture-subtext mt-2 text-sm">{form.description}</p>
          )}
        </div>

        <PublicForm
          slug={form.slug}
          fields={fields}
          submitLabel={form.submitLabel}
          successMessage={form.successMessage}
          accentColor={accent}
        />

        <PlatformMark variant={brand.platformMark} />
      </div>
    </div>
  );
}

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
