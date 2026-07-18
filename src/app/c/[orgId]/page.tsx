import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CaptureForm } from "./CaptureForm";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ orgId: string }>;
}

async function getOrg(orgId: string) {
  const id = orgId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!id) return null;
  return prisma.organization.findUnique({
    where: { id },
    select: { id: true, name: true, description: true },
  });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orgId } = await params;
  const org = await getOrg(orgId);
  const title = org ? `Get in touch with ${org.name}` : "Get in touch";
  return {
    title,
    description: org?.description || "Leave your details and we'll be in touch shortly.",
    robots: { index: false, follow: false }, // per-tenant capture pages aren't for the index
  };
}

export default async function CapturePage({ params }: PageProps) {
  const { orgId } = await params;
  const org = await getOrg(orgId);

  if (!org) notFound();

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-deep px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-text-primary">
            Get in touch with {org.name}
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {org.description || "Leave your details and we'll get back to you shortly."}
          </p>
        </div>

        <CaptureForm orgId={org.id} orgName={org.name} />

        <p className="mt-6 text-center text-xs text-text-secondary">
          Powered by LeadFlowX
        </p>
      </div>
    </div>
  );
}
