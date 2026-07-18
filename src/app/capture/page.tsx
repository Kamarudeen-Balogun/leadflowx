"use client";

import { useEffect, useState, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";

interface CaptureInfo {
  captureUrl: string;
  qr: string; // data URL
  embedSnippet: string;
}

export default function CapturePage() {
  const [info, setInfo] = useState<CaptureInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/capture/qr");
      if (res.status === 401) {
        setError("Please sign in to view your capture tools.");
        return;
      }
      if (!res.ok) throw new Error("Failed to load capture tools");
      const data = await res.json();
      const origin = window.location.origin;
      const scriptSrc = `${origin}/widget.js`;
      const orgId = data.url.split("/c/")[1] || "";
      const embedSnippet = `<script src="${scriptSrc}" data-org="${orgId}" async></script>`;
      setInfo({ captureUrl: data.url, qr: data.qr, embedSnippet });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function copy(text: string, label: string) {
    navigator.clipboard.writeText(text).then(
      () => setToast(`${label} copied to clipboard`),
      () => setToast("Copy failed — please copy manually")
    );
  }

  function downloadPng() {
    if (!info) return;
    const a = document.createElement("a");
    a.href = info.qr;
    a.download = "leadflowx-qr.png";
    a.click();
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-text-primary">Lead Capture</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Share a link, print a QR code, or embed a form on your site. Every submission
          becomes a real lead in your pipeline.
        </p>
      </header>

      {loading && (
        <GlassCard>
          <p className="text-sm text-text-secondary">Loading your capture tools...</p>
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

      {info && !loading && (
        <>
          {/* Shareable link */}
          <GlassCard>
            <h2 className="text-base font-semibold text-text-primary">Shareable link</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Perfect for link-in-bio, email signatures, and DMs.
            </p>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <input
                readOnly
                value={info.captureUrl}
                aria-label="Capture link"
                className="flex-1 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary"
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button onClick={() => copy(info.captureUrl, "Link")}>Copy link</Button>
              <a href={info.captureUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" className="w-full sm:w-auto justify-center">
                  Preview
                </Button>
              </a>
            </div>
          </GlassCard>

          {/* QR code */}
          <GlassCard>
            <h2 className="text-base font-semibold text-text-primary">QR code</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Print it on flyers, posters, business cards, or event booths.
            </p>
            <div className="mt-4 flex flex-col sm:flex-row items-center gap-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={info.qr}
                alt="QR code linking to your capture page"
                width={180}
                height={180}
                className="rounded-lg bg-white p-2"
              />
              <div className="flex flex-col gap-2 w-full sm:w-auto">
                <Button onClick={downloadPng}>Download PNG</Button>
                <a href="/api/capture/qr?format=svg" download>
                  <Button variant="secondary" className="w-full justify-center">
                    Download SVG
                  </Button>
                </a>
              </div>
            </div>
          </GlassCard>

          {/* Embed widget */}
          <GlassCard>
            <h2 className="text-base font-semibold text-text-primary">Embed on your website</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Paste this snippet before the closing <code>&lt;/body&gt;</code> tag. A floating
              contact button will appear on your site.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-bg-deep border border-border-subtle p-3 text-xs text-text-primary">
              <code>{info.embedSnippet}</code>
            </pre>
            <Button className="mt-3" onClick={() => copy(info.embedSnippet, "Embed snippet")}>
              Copy snippet
            </Button>
          </GlassCard>
        </>
      )}

      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
