"use client";

import { useState, FormEvent } from "react";

interface CaptureFormProps {
  orgId: string;
  accentColor: string;
  buttonLabel: string;
}

// Theme-aware field styling. Colors come from CSS vars scoped to the capture
// page (see .lfx-capture-* in globals.css) so the form reads well in both the
// visitor's light and dark system themes.
const inputClass =
  "lfx-capture-input w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 transition-all duration-200";

export function CaptureForm({ orgId, accentColor, buttonLabel }: CaptureFormProps) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg("");

    const form = e.currentTarget;
    const data = {
      name: (form.elements.namedItem("name") as HTMLInputElement)?.value,
      email: (form.elements.namedItem("email") as HTMLInputElement)?.value,
      phone: (form.elements.namedItem("phone") as HTMLInputElement)?.value,
      company: (form.elements.namedItem("company") as HTMLInputElement)?.value,
      message: (form.elements.namedItem("message") as HTMLTextAreaElement)?.value,
    };

    try {
      const res = await fetch(`/api/capture/${orgId}`, {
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
      form.reset();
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
        <p className="lfx-capture-subtext mt-1 text-sm">
          Your details were received. We&apos;ll be in touch shortly.
        </p>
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
      <div>
        <label htmlFor="cf-name" className="lfx-capture-title mb-1.5 block text-sm font-medium">
          Name
        </label>
        <input id="cf-name" name="name" type="text" autoComplete="name" className={inputClass} placeholder="Jane Doe" />
      </div>

      <div>
        <label htmlFor="cf-email" className="lfx-capture-title mb-1.5 block text-sm font-medium">
          Email <span className="text-red-400">*</span>
        </label>
        <input
          id="cf-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className={inputClass}
          placeholder="jane@example.com"
        />
      </div>

      <div>
        <label htmlFor="cf-phone" className="lfx-capture-title mb-1.5 block text-sm font-medium">
          Phone
        </label>
        <input id="cf-phone" name="phone" type="tel" autoComplete="tel" className={inputClass} placeholder="+1 555 000 0000" />
      </div>

      <div>
        <label htmlFor="cf-company" className="lfx-capture-title mb-1.5 block text-sm font-medium">
          Company
        </label>
        <input id="cf-company" name="company" type="text" autoComplete="organization" className={inputClass} placeholder="Acme Inc." />
      </div>

      <div>
        <label htmlFor="cf-message" className="lfx-capture-title mb-1.5 block text-sm font-medium">
          Message
        </label>
        <textarea id="cf-message" name="message" rows={3} className={inputClass} placeholder="How can we help?" />
      </div>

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
        {status === "submitting" ? "Sending..." : buttonLabel}
      </button>
    </form>
  );
}
