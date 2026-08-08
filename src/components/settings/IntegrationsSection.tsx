"use client";

import { useCallback, useEffect, useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

interface WebhookEndpoint {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
  lastStatus: number | null;
  lastDeliveryAt: string | null;
  createdAt: string;
}

interface Props {
  showToast: (message: string, variant: "success" | "info", icon: string) => void;
}

const EVENT_LABELS: Record<string, string> = {
  "lead.created": "Lead created",
  "lead.stage_changed": "Lead stage changed",
  "meeting.booked": "Meeting booked",
  "meeting.cancelled": "Meeting cancelled",
  "meeting.rescheduled": "Meeting rescheduled",
};

const inputClass =
  "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

/**
 * Integrations: Slack incoming-webhook notifications + outbound webhook endpoints
 * (Zapier / Make / custom). Rendered inside the Connected Accounts page. Admin/
 * owner only — the API routes enforce the same gate.
 */
export function IntegrationsSection({ showToast }: Props) {
  // ── Google Calendar ──────────────────────────────────────────────────────
  const [calConfigured, setCalConfigured] = useState(false);
  const [calConnected, setCalConnected] = useState(false);
  const [calEmail, setCalEmail] = useState<string | null>(null);
  const [calNeedsReconnect, setCalNeedsReconnect] = useState(false);
  const [calBusy, setCalBusy] = useState(false);

  // ── Slack ──────────────────────────────────────────────────────────────────
  const [slackEnabled, setSlackEnabled] = useState(false);
  const [slackConfigured, setSlackConfigured] = useState(false);
  const [slackUrl, setSlackUrl] = useState("");
  const [savingSlack, setSavingSlack] = useState(false);

  // ── Webhooks ───────────────────────────────────────────────────────────────
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([]);
  const [newUrl, setNewUrl] = useState("");
  const [newEvents, setNewEvents] = useState<string[]>(["lead.created", "meeting.booked"]);
  const [creating, setCreating] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<{ id: string; secret: string } | null>(null);

  const loadCalendar = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/calendar");
      if (res.ok) {
        const data = await res.json();
        setCalConfigured(!!data.configured);
        setCalConnected(!!data.connected);
        setCalEmail(data.email ?? null);
        setCalNeedsReconnect(!!data.needsReconnect);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const loadSlack = useCallback(async () => {    try {
      const res = await fetch("/api/integrations/slack");
      if (res.ok) {
        const data = await res.json();
        setSlackEnabled(!!data.enabled);
        setSlackConfigured(!!data.configured);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const loadWebhooks = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/webhooks");
      if (res.ok) {
        const data = await res.json();
        setEndpoints(Array.isArray(data.endpoints) ? data.endpoints : []);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    loadCalendar();
    loadSlack();
    loadWebhooks();
  }, [loadCalendar, loadSlack, loadWebhooks]);

  // Surface the OAuth callback result (?calendar_connected / ?calendar_error).
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("calendar_connected")) {
      showToast("Google Calendar connected", "success", "check_circle");
    } else if (sp.get("calendar_error")) {
      showToast("Could not connect Google Calendar", "info", "error");
    }
    if (sp.get("calendar_connected") || sp.get("calendar_error")) {
      sp.delete("calendar_connected");
      sp.delete("calendar_error");
      const qs = sp.toString();
      window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
    }
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connectCalendar = async () => {
    setCalBusy(true);
    try {
      const res = await fetch("/api/auth/calendar/connect");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.authUrl) throw new Error(data.error || "Could not start Google Calendar connection");
      window.location.href = data.authUrl;
    } catch (err) {
      showToast((err as Error).message, "info", "error");
      setCalBusy(false);
    }
  };

  const disconnectCalendar = async () => {
    setCalBusy(true);
    try {
      const res = await fetch("/api/integrations/calendar", { method: "DELETE" });
      if (!res.ok) throw new Error();
      setCalConnected(false);
      setCalEmail(null);
      setCalNeedsReconnect(false);
      showToast("Google Calendar disconnected", "success", "check_circle");
    } catch {
      showToast("Could not disconnect Google Calendar", "info", "error");
    } finally {
      setCalBusy(false);
    }
  };

  const saveSlack = async (opts: { enabled?: boolean; url?: string }) => {
    setSavingSlack(true);
    try {
      const body: Record<string, unknown> = { enabled: opts.enabled ?? slackEnabled };
      if (opts.url !== undefined) body.webhookUrl = opts.url;
      const res = await fetch("/api/integrations/slack", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save Slack settings");
      setSlackEnabled(!!data.enabled);
      if (opts.url !== undefined) {
        setSlackConfigured(opts.url !== "");
        setSlackUrl("");
      }
      showToast("Slack settings saved", "success", "check_circle");
    } catch (err) {
      showToast((err as Error).message, "info", "error");
    } finally {
      setSavingSlack(false);
    }
  };

  const toggleNewEvent = (evt: string) => {
    setNewEvents((prev) => (prev.includes(evt) ? prev.filter((e) => e !== evt) : [...prev, evt]));
  };

  const createEndpoint = async () => {
    if (!newUrl.trim()) {
      showToast("Enter a URL for the webhook", "info", "error");
      return;
    }
    if (newEvents.length === 0) {
      showToast("Pick at least one event", "info", "error");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/integrations/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: newUrl.trim(), events: newEvents }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not add webhook");
      setNewUrl("");
      setNewEvents(["lead.created", "meeting.booked"]);
      setRevealedSecret({ id: data.endpoint.id, secret: data.secret });
      await loadWebhooks();
      showToast("Webhook added", "success", "check_circle");
    } catch (err) {
      showToast((err as Error).message, "info", "error");
    } finally {
      setCreating(false);
    }
  };

  const toggleEndpointActive = async (endpoint: WebhookEndpoint) => {
    try {
      const res = await fetch(`/api/integrations/webhooks/${endpoint.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !endpoint.isActive }),
      });
      if (!res.ok) throw new Error();
      await loadWebhooks();
    } catch {
      showToast("Could not update webhook", "info", "error");
    }
  };

  const deleteEndpoint = async (id: string) => {
    try {
      const res = await fetch(`/api/integrations/webhooks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      if (revealedSecret?.id === id) setRevealedSecret(null);
      await loadWebhooks();
      showToast("Webhook removed", "success", "check_circle");
    } catch {
      showToast("Could not remove webhook", "info", "error");
    }
  };

  return (
    <>
      {/* Google Calendar */}
      <GlassCard>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-[#4285F4] text-lg">calendar_month</span>
            Google Calendar
          </h2>
          {calConnected ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-success/15 text-success border border-success/30">
              <span className="material-symbols-outlined text-xs">check_circle</span>
              Connected
            </span>
          ) : calNeedsReconnect ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
              <span className="material-symbols-outlined text-xs">sync_problem</span>
              Reconnect
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
              <span className="material-symbols-outlined text-xs">add_circle</span>
              Not Connected
            </span>
          )}
        </div>
        <p className="text-xs text-text-secondary mb-4">
          Push booked meetings to your calendar (with an auto-generated Google Meet link) and block
          out times you&apos;re already busy so nobody can double-book you on your public page.
        </p>

        {!calConfigured ? (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-border-subtle bg-surface-container/30">
            <span className="material-symbols-outlined text-text-secondary text-base">info</span>
            <span className="text-xs text-text-secondary">
              Google Calendar isn&apos;t configured on this server yet.
            </span>
          </div>
        ) : calConnected || calNeedsReconnect ? (
          <div className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-surface-container/30">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-success text-base">event_available</span>
              <span className="text-xs text-text-secondary truncate">
                {calEmail ? (
                  <>
                    Connected as <span className="text-text-primary">{calEmail}</span>
                  </>
                ) : (
                  "Calendar connected"
                )}
                {calNeedsReconnect && " — reconnect to resume syncing."}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {calNeedsReconnect && (
                <Button size="sm" onClick={connectCalendar} disabled={calBusy}>
                  Reconnect
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={disconnectCalendar}
                disabled={calBusy}
                className="text-red-400 hover:text-red-300"
              >
                Disconnect
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" onClick={connectCalendar} disabled={calBusy}>
            <span className="material-symbols-outlined text-sm mr-1">link</span>
            {calBusy ? "Connecting…" : "Connect Google Calendar"}
          </Button>
        )}
      </GlassCard>

      {/* Slack */}
      <GlassCard>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-[#4A154B] text-lg">tag</span>
            Slack
          </h2>
          {slackConfigured && slackEnabled ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-success/15 text-success border border-success/30">
              <span className="material-symbols-outlined text-xs">check_circle</span>
              Active
            </span>
          ) : slackConfigured ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
              <span className="material-symbols-outlined text-xs">pause_circle</span>
              Paused
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
              <span className="material-symbols-outlined text-xs">add_circle</span>
              Not Connected
            </span>
          )}
        </div>
        <p className="text-xs text-text-secondary mb-4">
          Post high-signal alerts (new leads, meetings, replies) to a Slack channel via an incoming
          webhook. Create one in Slack under <span className="text-text-primary">Apps → Incoming Webhooks</span>,
          then paste the URL here.
        </p>

        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={slackUrl}
              onChange={(e) => setSlackUrl(e.target.value)}
              placeholder={slackConfigured ? "Paste a new URL to replace the current one" : "https://hooks.slack.com/services/…"}
              className={`${inputClass} flex-1`}
            />
            <Button
              size="sm"
              onClick={() => saveSlack({ url: slackUrl.trim(), enabled: true })}
              disabled={savingSlack || !slackUrl.trim()}
            >
              {savingSlack ? "Saving…" : slackConfigured ? "Replace" : "Save"}
            </Button>
          </div>

          {slackConfigured && (
            <div className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-surface-container/30">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-success text-base">lock</span>
                <span className="text-xs text-text-secondary">
                  A webhook URL is saved (hidden for security).
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => saveSlack({ enabled: !slackEnabled })}
                  disabled={savingSlack}
                >
                  {slackEnabled ? "Pause" : "Enable"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => saveSlack({ url: "", enabled: false })}
                  disabled={savingSlack}
                  className="text-red-400 hover:text-red-300"
                >
                  Remove
                </Button>
              </div>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Outbound webhooks */}
      <GlassCard>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">webhook</span>
            Webhooks
          </h2>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
            {endpoints.length} endpoint{endpoints.length === 1 ? "" : "s"}
          </span>
        </div>
        <p className="text-xs text-text-secondary mb-4">
          Send events to Zapier, Make, or your own server. Each delivery is signed with an HMAC
          in the <code className="bg-surface-container-high px-1 rounded">X-LeadFlowX-Signature</code>{" "}
          header so you can verify it came from us.
        </p>

        {/* Existing endpoints */}
        {endpoints.length > 0 && (
          <div className="space-y-2 mb-4">
            {endpoints.map((e) => (
              <div key={e.id} className="p-3 rounded-lg border border-border-subtle bg-surface-container/30">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-text-primary truncate">{e.url}</p>
                    <p className="text-xs text-text-secondary mt-0.5">
                      {e.events.map((ev) => EVENT_LABELS[ev] || ev).join(", ")}
                    </p>
                    <p className="text-[10px] text-text-secondary/60 mt-1">
                      {e.lastDeliveryAt
                        ? `Last delivery: ${e.lastStatus ?? "—"} · ${new Date(e.lastDeliveryAt).toLocaleString()}`
                        : "No deliveries yet"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`inline-flex items-center text-[10px] font-medium px-2 py-1 rounded-full border ${
                        e.isActive
                          ? "bg-success/15 text-success border-success/30"
                          : "bg-surface-container/50 text-text-secondary border-border-subtle"
                      }`}
                    >
                      {e.isActive ? "Active" : "Paused"}
                    </span>
                    <button
                      onClick={() => toggleEndpointActive(e)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-container transition-colors"
                      title={e.isActive ? "Pause" : "Activate"}
                    >
                      <span className="material-symbols-outlined text-base">
                        {e.isActive ? "pause" : "play_arrow"}
                      </span>
                    </button>
                    <button
                      onClick={() => deleteEndpoint(e.id)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-error hover:bg-error/10 transition-colors"
                      title="Delete"
                    >
                      <span className="material-symbols-outlined text-base">delete</span>
                    </button>
                  </div>
                </div>

                {revealedSecret?.id === e.id && (
                  <div className="mt-2 p-2 rounded-md bg-amber-500/10 border border-amber-500/30">
                    <p className="text-[11px] text-amber-300 font-medium mb-1">
                      Signing secret — copy it now, it won&apos;t be shown again:
                    </p>
                    <code className="block text-[11px] text-text-primary break-all bg-bg-deep rounded px-2 py-1">
                      {revealedSecret.secret}
                    </code>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Add new endpoint */}
        <div className="p-3 rounded-lg border border-border-subtle bg-surface-container/20 space-y-3">
          <input
            type="url"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://your-endpoint.example.com/hook"
            className={inputClass}
          />
          <div className="flex flex-wrap gap-2">
            {Object.entries(EVENT_LABELS).map(([evt, label]) => (
              <button
                key={evt}
                type="button"
                onClick={() => toggleNewEvent(evt)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  newEvents.includes(evt)
                    ? "bg-primary/15 text-primary border-primary/40"
                    : "bg-surface-container/40 text-text-secondary border-border-subtle hover:text-text-primary"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={createEndpoint} disabled={creating}>
            {creating ? (
              <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
            ) : (
              <>
                <span className="material-symbols-outlined text-sm mr-1">add</span>
                Add webhook
              </>
            )}
          </Button>
        </div>
      </GlassCard>
    </>
  );
}
