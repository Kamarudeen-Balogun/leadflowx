"use client";

import { useState, FormEvent } from "react";
import { Button } from "@/components/ui/Button";

interface CaptureFormProps {
  orgId: string;
  orgName: string;
}

const inputClass =
  "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all duration-200";

export function CaptureForm({ orgId }: CaptureFormProps) {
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
      <div
        role="status"
        className="rounded-xl border border-border-subtle bg-surface-container-high/40 p-8 text-center"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary text-2xl">
          ✓
        </div>
        <h2 className="text-lg font-semibold text-text-primary">Thank you!</h2>
        <p className="mt-1 text-sm text-text-secondary">
          Your details were received. We&apos;ll be in touch shortly.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-4 text-sm text-primary hover:underline"
        >
          Submit another response
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-border-subtle bg-surface-container-high/40 p-6"
      noValidate
    >
      <div>
        <label htmlFor="cf-name" className="mb-1.5 block text-sm font-medium text-text-primary">
          Name
        </label>
        <input id="cf-name" name="name" type="text" autoComplete="name" className={inputClass} placeholder="Jane Doe" />
      </div>

      <div>
        <label htmlFor="cf-email" className="mb-1.5 block text-sm font-medium text-text-primary">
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
        <label htmlFor="cf-phone" className="mb-1.5 block text-sm font-medium text-text-primary">
          Phone
        </label>
        <input id="cf-phone" name="phone" type="tel" autoComplete="tel" className={inputClass} placeholder="+1 555 000 0000" />
      </div>

      <div>
        <label htmlFor="cf-company" className="mb-1.5 block text-sm font-medium text-text-primary">
          Company
        </label>
        <input id="cf-company" name="company" type="text" autoComplete="organization" className={inputClass} placeholder="Acme Inc." />
      </div>

      <div>
        <label htmlFor="cf-message" className="mb-1.5 block text-sm font-medium text-text-primary">
          Message
        </label>
        <textarea id="cf-message" name="message" rows={3} className={inputClass} placeholder="How can we help?" />
      </div>

      {status === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {errorMsg}
        </p>
      )}

      <Button type="submit" disabled={status === "submitting"} className="w-full justify-center py-2.5">
        {status === "submitting" ? "Sending..." : "Submit"}
      </Button>
    </form>
  );
}
