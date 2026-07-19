"use client";

import { useState, FormEvent } from "react";
import type { FormField } from "@/lib/form-schema";

interface PublicFormProps {
  slug: string;
  fields: FormField[];
  submitLabel: string;
  successMessage: string;
  accentColor: string;
}

const inputClass =
  "lfx-capture-input w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 transition-all duration-200";

export function PublicForm({
  slug,
  fields,
  submitLabel,
  successMessage,
  accentColor,
}: PublicFormProps) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg("");

    const formEl = e.currentTarget;
    const data: Record<string, string> = {};
    for (const field of fields) {
      const el = formEl.elements.namedItem(field.key) as
        | HTMLInputElement
        | HTMLTextAreaElement
        | null;
      if (el) data[field.key] = el.value;
    }

    try {
      const res = await fetch(`/api/forms/submit/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatus("error");
        setErrorMsg(json.error || "Something went wrong. Please try again.");
        return;
      }

      setStatus("success");
      formEl.reset();
    } catch {
      setStatus("error");
      setErrorMsg("Network error. Please check your connection and try again.");
    }
  }

  if (status === "success") {
    return (
      <div role="status" className="lfx-capture-card rounded-xl p-8 text-center">
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full text-2xl text-white"
          style={{ backgroundColor: accentColor }}
        >
          ✓
        </div>
        <h2 className="lfx-capture-title text-lg font-semibold">Thank you!</h2>
        <p className="lfx-capture-subtext mt-1 text-sm">{successMessage}</p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-4 text-sm font-medium hover:underline"
          style={{ color: accentColor }}
        >
          Submit another response
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="lfx-capture-card space-y-4 rounded-xl p-6"
      noValidate
      style={{ ["--lfx-accent" as string]: accentColor }}
    >
      {fields.map((field) => {
        const id = `ff-${field.key}`;
        return (
          <div key={field.key}>
            <label htmlFor={id} className="lfx-capture-title mb-1.5 block text-sm font-medium">
              {field.label}
              {field.required && <span className="text-red-400"> *</span>}
            </label>
            {field.type === "textarea" ? (
              <textarea
                id={id}
                name={field.key}
                rows={3}
                required={field.required}
                className={inputClass}
                placeholder={field.placeholder}
              />
            ) : (
              <input
                id={id}
                name={field.key}
                type={field.type}
                required={field.required}
                className={inputClass}
                placeholder={field.placeholder}
              />
            )}
          </div>
        );
      })}

      {status === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {errorMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="w-full justify-center rounded-lg py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 min-h-[44px]"
        style={{ backgroundColor: accentColor }}
      >
        {status === "submitting" ? "Sending..." : submitLabel}
      </button>
    </form>
  );
}
