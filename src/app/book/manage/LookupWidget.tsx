"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const inputClass =
  "lfx-capture-input w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 transition-all duration-200";

export function LookupWidget() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/book/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, email }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.manageToken) {
        setError(json.error || "No booking matches that code and email.");
      } else {
        router.push(`/book/manage/${json.manageToken}`);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="lfx-capture-card rounded-xl p-6 space-y-4">
      <div>
        <label className="lfx-capture-subtext mb-1 block text-xs font-medium">Booking code</label>
        <input
          className={inputClass}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="XXXX-XXXX"
          autoComplete="off"
          required
        />
      </div>
      <div>
        <label className="lfx-capture-subtext mb-1 block text-xs font-medium">Email</label>
        <input
          className={inputClass}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
      </div>
      {error && <p className="text-center text-xs text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="lfx-capture-submit w-full rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50"
      >
        {busy ? "Finding…" : "Find my booking"}
      </button>
    </form>
  );
}
