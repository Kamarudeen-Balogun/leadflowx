"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { FormField } from "@/lib/form-schema";

interface LeadForm {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  fields: FormField[];
  isActive: boolean;
  submissionCount: number;
}

export default function FormsListPage() {
  const [forms, setForms] = useState<LeadForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<LeadForm | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/forms");
      if (res.status === 401) {
        setError("Please sign in to manage forms.");
        return;
      }
      if (!res.ok) throw new Error("Failed to load forms");
      const data = await res.json();
      setForms(data.forms || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function copyLink(slug: string) {
    const url = `${window.location.origin}/f/${slug}`;
    navigator.clipboard.writeText(url).then(
      () => setToast("Form link copied to clipboard"),
      () => setToast("Copy failed — please copy manually"),
    );
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      const res = await fetch(`/api/forms/${target.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      setForms((prev) => prev.filter((f) => f.id !== target.id));
      setToast("Form deleted");
    } catch {
      setToast("Failed to delete form");
    }
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in px-3 sm:px-4 py-4 sm:py-6 pb-20 sm:pb-6">
      <div className="mb-6">
        <Link
          href="/settings/lead-capture"
          className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary transition-colors mb-3"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Lead Capture
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-headline-xl font-bold tracking-tight">Custom forms</h1>
            <p className="text-text-secondary text-sm mt-1">
              Build tailored capture forms with your own fields. Each form has its own
              shareable link and feeds straight into your pipeline.
            </p>
          </div>
          <Link href="/settings/lead-capture/forms/new">
            <Button className="whitespace-nowrap">
              <span className="material-symbols-outlined text-base">add</span>
              New form
            </Button>
          </Link>
        </div>
      </div>

      <div className="space-y-4">
        {loading && (
          <GlassCard>
            <p className="text-sm text-text-secondary">Loading your forms...</p>
          </GlassCard>
        )}

        {error && (
          <GlassCard>
            <p className="text-sm text-red-400">{error}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={load}>
              Retry
            </Button>
          </GlassCard>
        )}

        {!loading && !error && forms.length === 0 && (
          <GlassCard>
            <div className="text-center py-8">
              <span className="material-symbols-outlined text-4xl text-text-secondary/50">
                dynamic_form
              </span>
              <p className="mt-2 text-sm text-text-secondary">
                No custom forms yet. Create one to collect exactly the details you need.
              </p>
              <Link href="/settings/lead-capture/forms/new">
                <Button className="mt-4">Create your first form</Button>
              </Link>
            </div>
          </GlassCard>
        )}

        {forms.map((form) => (
          <GlassCard key={form.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-text-primary truncate">{form.name}</h2>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      form.isActive
                        ? "bg-green-500/15 text-green-400"
                        : "bg-text-secondary/15 text-text-secondary"
                    }`}
                  >
                    {form.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                {form.description && (
                  <p className="mt-1 text-sm text-text-secondary line-clamp-2">
                    {form.description}
                  </p>
                )}
                <p className="mt-2 text-xs text-text-secondary">
                  {form.fields.length} field{form.fields.length === 1 ? "" : "s"} ·{" "}
                  {form.submissionCount} submission{form.submissionCount === 1 ? "" : "s"} ·{" "}
                  <span className="font-mono">/f/{form.slug}</span>
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => copyLink(form.slug)}>
                <span className="material-symbols-outlined text-base">link</span>
                Copy link
              </Button>
              <a href={`/f/${form.slug}`} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="secondary">
                  <span className="material-symbols-outlined text-base">open_in_new</span>
                  Preview
                </Button>
              </a>
              <Link href={`/settings/lead-capture/forms/${form.id}`}>
                <Button size="sm" variant="secondary">
                  <span className="material-symbols-outlined text-base">edit</span>
                  Edit
                </Button>
              </Link>
              <Button size="sm" variant="secondary" onClick={() => setDeleteTarget(form)}>
                <span className="material-symbols-outlined text-base">delete</span>
                Delete
              </Button>
            </div>
          </GlassCard>
        ))}
      </div>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete form"
        message={`Delete "${deleteTarget?.name}"? Its link will stop working. This cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
