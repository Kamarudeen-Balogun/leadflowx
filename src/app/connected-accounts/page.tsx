"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useCallback, Suspense } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { IntegrationsSection } from "@/components/settings/IntegrationsSection";
import Link from "next/link";

// ── Main Page ────────────────────────────────────────────────────────────────

export default function ConnectedAccountsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><span className="material-symbols-outlined animate-spin text-text-secondary text-3xl">progress_activity</span></div>}>
      <ConnectedAccountsContent />
    </Suspense>
  );
}

function ConnectedAccountsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info"; icon: string } | null>(null);

  // Twitter state
  const [twitterAccount, setTwitterAccount] = useState<{ id: string; username: string } | null>(null);
  const [connectingTwitter, setConnectingTwitter] = useState(false);

  // LinkedIn state
  const [linkedinAccount, setLinkedinAccount] = useState<{ id: string; email: string } | null>(null);
  const [connectingLinkedin, setConnectingLinkedin] = useState(false);

  // Telegram state
  const [botHandle, setBotHandle] = useState<string | null>(null);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [telegramUsername, setTelegramUsername] = useState<string | null>(null);
  const [telegramConnectedAt, setTelegramConnectedAt] = useState<string | null>(null);
  const [telegramPending, setTelegramPending] = useState(false);
  const [checkingTelegramStatus, setCheckingTelegramStatus] = useState(false);
  const [connectingTelegram, setConnectingTelegram] = useState(false);
  const [newChatId, setNewChatId] = useState("");
  const [addingChatId, setAddingChatId] = useState(false);

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

  // Fetch social accounts on mount
  const fetchSocialAccounts = useCallback(async () => {
    try {
      // Twitter status
      const twitterRes = await fetch('/api/twitter/status');
      if (twitterRes.ok) {
        const twitterData = await twitterRes.json();
        if (twitterData.connected && twitterData.account) {
          setTwitterAccount({ id: twitterData.account.id, username: twitterData.account.username || 'Twitter' });
        } else {
          setTwitterAccount(null);
        }
      }
    } catch {
      setTwitterAccount(null);
    }
  }, []);

  // Check Telegram connection status
  const checkTelegramStatus = useCallback(async () => {
    setCheckingTelegramStatus(true);
    try {
      const res = await fetch('/api/telegram/status');
      if (res.ok) {
        const data = await res.json();
        setTelegramConnected(data.connected);
        setTelegramUsername(data.username);
        setTelegramConnectedAt(data.connectedAt);
        setTelegramPending(data.pending);
      }
    } catch {
      // ignore
    } finally {
      setCheckingTelegramStatus(false);
    }
  }, []);

  // Poll status for a window after the user opens Telegram, since completing
  // the connection requires them to switch apps, tap Start, and wait for the
  // webhook to arrive — usually longer than a single 2s check. Stops as soon as
  // the account connects or the window elapses.
  const pollTelegramUntilConnected = useCallback(async (): Promise<boolean> => {
    const deadline = Date.now() + 90_000; // ~90s window
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const res = await fetch('/api/telegram/status');
        if (res.ok) {
          const data = await res.json();
          if (data.connected) {
            setTelegramConnected(true);
            setTelegramUsername(data.username);
            setTelegramConnectedAt(data.connectedAt);
            setTelegramPending(false);
            return true;
          }
        }
      } catch {
        // transient; keep polling
      }
    }
    // Window elapsed without connecting — leave pending state for a manual retry.
    setTelegramPending(false);
    return false;
  }, []);

  // Fetch Telegram config
  useEffect(() => {
    fetch("/api/telegram/config")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: any) => {
        setBotHandle(data.botHandle || null);
      })
      .catch(() => {});
  }, []);

  // Check for URL params
  useEffect(() => {
    const twitterConnected = searchParams.get('twitter_connected');
    const twitterError = searchParams.get('twitter_error');
    const telegramConnected = searchParams.get('telegram_connected');
    const telegramError = searchParams.get('telegram_error');
    
    if (twitterConnected === 'true') {
      setToast({ message: "Twitter/X connected successfully!", variant: "success", icon: "check_circle" });
      fetchSocialAccounts();
      router.replace('/settings/connected-accounts');
    } else if (twitterError) {
      setToast({ message: `Twitter connection failed: ${twitterError}`, variant: "info", icon: "error" });
      router.replace('/settings/connected-accounts');
    } else if (telegramConnected === 'true') {
      setToast({ message: "Telegram connected successfully!", variant: "success", icon: "check_circle" });
      checkTelegramStatus();
      router.replace('/settings/connected-accounts');
    } else if (telegramError) {
      setToast({ message: `Telegram connection failed: ${telegramError}`, variant: "info", icon: "error" });
      router.replace('/settings/connected-accounts');
    }
  }, [searchParams, router, fetchSocialAccounts, checkTelegramStatus]);

  // Fetch on mount
  useEffect(() => {
    fetchSocialAccounts();
    checkTelegramStatus();
  }, [fetchSocialAccounts, checkTelegramStatus]);

  // Poll for Telegram status when pending
  useEffect(() => {
    const interval = setInterval(() => {
      if (telegramPending) {
        checkTelegramStatus();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [telegramPending, checkTelegramStatus]);

  // Twitter handlers
  const handleConnectTwitter = async () => {
    setConnectingTwitter(true);
    try {
      const res = await fetch('/api/auth/twitter/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect Twitter', variant: "info", icon: "error" });
      setConnectingTwitter(false);
    }
  };

  const handleDisconnectTwitter = async () => {
    try {
      const res = await fetch('/api/twitter/status', { method: 'DELETE' });
      if (res.ok) {
        setTwitterAccount(null);
        setToast({ message: "Twitter account disconnected", variant: "success", icon: "check_circle" });
      }
    } catch {
      setToast({ message: "Failed to disconnect Twitter", variant: "info", icon: "error" });
    }
  };

  // LinkedIn handlers
  const handleConnectLinkedin = async () => {
    setConnectingLinkedin(true);
    try {
      const res = await fetch('/api/auth/linkedin/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect LinkedIn', variant: "info", icon: "error" });
      setConnectingLinkedin(false);
    }
  };

  const handleDisconnectLinkedin = async () => {
    try {
      const res = await fetch('/api/auth/linkedin/disconnect', { method: 'POST' });
      if (res.ok) {
        setLinkedinAccount(null);
        setToast({ message: "LinkedIn account disconnected", variant: "success", icon: "check_circle" });
      }
    } catch {
      setToast({ message: "Failed to disconnect LinkedIn", variant: "info", icon: "error" });
    }
  };

  // Telegram handlers
  const handleConnectTelegram = async () => {
    setConnectingTelegram(true);
    try {
      const res = await fetch('/api/telegram/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      
      window.open(data.authUrl, '_blank');
      setTelegramPending(true);
      setToast({ message: "Opening Telegram... Tap Start in the bot to finish connecting.", variant: "success", icon: "send" });

      // Poll for the connection to complete. The user has to switch to Telegram,
      // tap Start, and let the webhook fire — usually longer than a single check
      // allows, so poll for ~90s and stop as soon as we see it connected.
      const connected = await pollTelegramUntilConnected();
      if (connected) {
        setToast({ message: "Telegram connected!", variant: "success", icon: "check_circle" });
      } else {
        setToast({ message: "Still waiting for Telegram. Tap Start in the bot, then Refresh.", variant: "info", icon: "info" });
      }
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect Telegram', variant: "info", icon: "error" });
    } finally {
      setConnectingTelegram(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    try {
      const res = await fetch('/api/telegram/status', { method: 'DELETE' });
      if (res.ok) {
        setTelegramConnected(false);
        setTelegramUsername(null);
        setTelegramConnectedAt(null);
        setTelegramPending(false);
        setToast({ message: "Telegram disconnected", variant: "success", icon: "check_circle" });
      }
    } catch {
      setToast({ message: "Failed to disconnect Telegram", variant: "info", icon: "error" });
    }
  };

  const handleAddChatId = async () => {
    if (!newChatId.trim()) return;
    setAddingChatId(true);
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: newChatId.trim() }),
      });
      if (res.ok) {
        setNewChatId("");
        setToast({ message: "Chat ID added", variant: "success", icon: "check_circle" });
        checkTelegramStatus();
      } else {
        setToast({ message: "Failed to add Chat ID", variant: "info", icon: "error" });
      }
    } catch {
      setToast({ message: "Failed to add Chat ID", variant: "info", icon: "error" });
    } finally {
      setAddingChatId(false);
    }
  };

  const showToast = (message: string, variant: "success" | "info", icon: string) => {
    setToast({ message, variant, icon });
  };

  return (
    <div className="max-w-4xl mx-auto animate-fade-in px-3 sm:px-4 py-4 sm:py-6 pb-20 sm:pb-6">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Header with Back Link */}
      <div className="mb-6">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary transition-colors mb-3">
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Back to Dashboard
        </Link>
        <h1 className="text-headline-xl font-bold tracking-tight">Connected Accounts</h1>
        <p className="text-text-secondary text-sm mt-1">Manage your social media and messaging integrations</p>
      </div>

      <div className="space-y-6">
        {/* LinkedIn Connection - Coming Soon */}
        <GlassCard className="opacity-75">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
              LinkedIn
            </h2>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
              <span className="material-symbols-outlined text-xs">schedule</span>
              Coming Soon
            </span>
          </div>
          <p className="text-xs text-text-secondary mb-4">
            Connect your LinkedIn account to automatically enrich leads with professional data and track their activity.
          </p>
          <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
              </div>
              <div>
                <p className="text-sm font-medium text-text-secondary">LinkedIn Integration</p>
                <p className="text-xs text-text-secondary/60">Feature coming in a future update</p>
              </div>
            </div>
            <Button
              size="sm"
              disabled
              className="bg-[#0077B5]/50 text-white/70 cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-sm">schedule</span>
              <span className="hidden sm:inline ml-1">Coming Soon</span>
            </Button>
          </div>
        </GlassCard>

        {/* Twitter/X Connection */}
        <GlassCard>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
              Twitter/X
            </h2>
            {twitterAccount ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-success/15 text-success border border-success/30">
                <span className="material-symbols-outlined text-xs">check_circle</span>
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
                <span className="material-symbols-outlined text-xs">add_circle</span>
                Not Connected
              </span>
            )}
          </div>
          <p className="text-xs text-text-secondary mb-4">
            Connect your Twitter/X account to enable Twitter automation in workflows and monitor mentions.
          </p>

          {twitterAccount ? (
            <div className="flex items-center justify-between p-4 rounded-lg border border-success/30 bg-success/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">@{twitterAccount.username || 'Twitter Account'}</p>
                  <p className="text-xs text-text-secondary">Twitter/X Integration</p>
                </div>
              </div>
              <button
                onClick={handleDisconnectTwitter}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-error hover:bg-error/10 transition-colors"
                title="Disconnect Twitter"
                aria-label="Disconnect Twitter account"
              >
                <span className="material-symbols-outlined text-lg">link_off</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Connect Twitter/X</p>
                  <p className="text-xs text-text-secondary">Enable Twitter automation</p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={handleConnectTwitter}
                disabled={connectingTwitter}
                className="bg-[#1DA1F2] hover:bg-[#1DA1F2]/90 text-white"
              >
                {connectingTwitter ? (
                  <>
                    <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                    <span className="hidden sm:inline ml-1">Connecting...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">link</span>
                    <span className="hidden sm:inline ml-1">Connect</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </GlassCard>

        {/* Telegram */}
        <GlassCard>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[#2AABEE] text-lg">send</span>
              Telegram
            </h2>
            {telegramConnected ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-success/15 text-success border border-success/30">
                <span className="material-symbols-outlined text-xs">check_circle</span>
                Connected
              </span>
            ) : telegramPending ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
                <span className="material-symbols-outlined text-xs animate-pulse">sync</span>
                Pending
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
                <span className="material-symbols-outlined text-xs">add_circle</span>
                Not Connected
              </span>
            )}
          </div>
          <p className="text-xs text-text-secondary mb-4">
            Connect Telegram to receive instant notifications about leads, replies, and sequence completions.
          </p>
          
          {/* Connection Status */}
          {checkingTelegramStatus ? (
            <div className="flex items-center justify-center py-8">
              <span className="material-symbols-outlined animate-spin text-[#2AABEE] text-2xl">progress_activity</span>
            </div>
          ) : telegramConnected ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 rounded-lg bg-success/10 border border-success/20">
                <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-success text-2xl">check_circle</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-text-primary">Connected to Telegram</p>
                  <p className="text-xs text-text-secondary">
                    {telegramUsername ? `@${telegramUsername}` : 'Your Telegram account'}
                    {telegramConnectedAt && ` • Connected ${new Date(telegramConnectedAt).toLocaleDateString()}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={checkTelegramStatus}
                    title="Verify connection"
                  >
                    <span className="material-symbols-outlined text-sm">sync</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleDisconnectTelegram}
                    className="text-red-400 hover:text-red-300"
                    title="Disconnect"
                  >
                    <span className="material-symbols-outlined text-sm">link_off</span>
                  </Button>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                <h4 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-xs">info</span>
                  What you&apos;ll receive
                </h4>
                <ul className="space-y-1 text-xs text-text-secondary">
                  <li className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-success text-sm">check</span>
                    New leads captured
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-success text-sm">check</span>
                    High-intent lead alerts
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-success text-sm">check</span>
                    Email replies detected
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-success text-sm">check</span>
                    Sequence completions
                  </li>
                </ul>
              </div>

              <a
                href={`https://t.me/${botHandle?.replace(/^@/, '') || 'leadflowx_bot'}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2AABEE] text-white text-sm font-medium hover:bg-[#229ED9] transition-colors"
              >
                <span className="material-symbols-outlined text-sm">chat</span>
                <span>Open Bot in Telegram</span>
              </a>
            </div>
          ) : telegramPending ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 rounded-lg bg-warning/10 border border-warning/20">
                <div className="w-12 h-12 rounded-full bg-warning/20 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-warning text-2xl animate-pulse">sync</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-text-primary">Waiting for Connection</p>
                  <p className="text-xs text-text-secondary">Open Telegram and start the bot to complete setup</p>
                </div>
              </div>
              
              <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                <h4 className="text-sm font-semibold text-text-primary mb-2">Steps to connect:</h4>
                <ol className="space-y-2 text-xs text-text-secondary list-decimal list-inside">
                  <li>Click &quot;Open Telegram&quot; below</li>
                  <li>Send <code className="bg-surface-container-high px-1 rounded text-[#2AABEE]">/start</code> in the chat</li>
                  <li>Your connection will be confirmed automatically</li>
                </ol>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={checkTelegramStatus}
                  className="flex-1"
                >
                  <span className="material-symbols-outlined text-sm mr-1">sync</span>
                  Check Status
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleDisconnectTelegram}
                  className="text-red-400 hover:text-red-300"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Not connected state */}
              <div className="flex items-center gap-3 p-4 rounded-lg bg-[#2AABEE]/10 border border-[#2AABEE]/20">
                <div className="w-12 h-12 rounded-full bg-[#2AABEE]/20 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#2AABEE] text-2xl">smart_toy</span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">Get Instant Notifications</p>
                  <p className="text-xs text-text-secondary mt-1">Receive alerts about leads and replies directly on Telegram</p>
                </div>
              </div>

              <Button
                onClick={handleConnectTelegram}
                disabled={connectingTelegram}
                className="w-full bg-[#2AABEE] hover:bg-[#229ED9] text-white shadow-lg shadow-[#2AABEE]/25"
              >
                {connectingTelegram ? (
                  <>
                    <span className="material-symbols-outlined text-sm animate-spin mr-2">progress_activity</span>
                    Connecting...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm mr-2">smart_toy</span>
                    Connect Telegram
                  </>
                )}
              </Button>

              {/* Manual Chat ID option */}
              <div className="relative">
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center">
                  <div className="w-full border-t border-border-subtle"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="px-3 bg-surface-container text-xs text-text-secondary">or enter manually</span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs text-text-secondary">
                  Already started the bot? Enter your Chat ID below:
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newChatId}
                    onChange={(e) => setNewChatId(e.target.value)}
                    placeholder="Your Telegram Chat ID"
                    className={`${inputClass} flex-1`}
                  />
                  <Button
                    size="sm"
                    onClick={handleAddChatId}
                    disabled={addingChatId || !newChatId.trim()}
                  >
                    {addingChatId ? (
                      <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-sm">add</span>
                    )}
                  </Button>
                </div>
                <p className="text-[10px] text-text-secondary/60">
                  💡 Send <code className="bg-surface-container-high px-1 rounded">/start</code> to the bot to get your Chat ID
                </p>
              </div>

              <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                <h4 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-xs">info</span>
                  How to connect
                </h4>
                <ol className="space-y-2 text-xs text-text-secondary list-decimal list-inside">
                  <li>Click &quot;Connect Telegram&quot; above, or</li>
                  <li>Open Telegram and search for the bot</li>
                  <li>Send <code className="bg-surface-container-high px-1 rounded text-[#2AABEE]">/start</code> to get your Chat ID</li>
                  <li>Enter the Chat ID in the field above</li>
                </ol>
              </div>
            </div>
          )}
        </GlassCard>

        {/* Slack + outbound webhooks */}
        <IntegrationsSection showToast={showToast} />

        {/* More integrations coming soon */}
        <GlassCard className="opacity-60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-surface-container/50 flex items-center justify-center">
                <span className="material-symbols-outlined text-text-secondary">add_circle</span>
              </div>
              <div>
                <p className="text-sm font-medium text-text-secondary">More Integrations Coming Soon</p>
                <p className="text-xs text-text-secondary/60">Facebook, Instagram, WhatsApp, and more</p>
              </div>
            </div>
            <span className="material-symbols-outlined text-text-secondary">schedule</span>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}