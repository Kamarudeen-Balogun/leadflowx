import { GlassCard } from "@/components/ui/GlassCard";
import { UpgradeToOrgButton } from "@/components/account/UpgradeToOrgButton";

/**
 * Shown on /chat for Individual accounts (Chat is an Organization-only feature).
 * Mirrors the individual-account card on the Team page. The upgrade button
 * defaults to router.refresh() on success, which re-runs the /chat server gate
 * and reveals TeamChatClient.
 */
export function ChatUpgradePrompt({ canUpgrade }: { canUpgrade: boolean }) {
  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <h1 className="text-headline-xl font-bold tracking-tight mb-2">Chat</h1>
      <GlassCard className="text-center py-12">
        <span className="material-symbols-outlined text-5xl text-text-secondary mb-4">chat</span>
        <h2 className="text-lg font-bold mb-2">Chat is an Organization feature</h2>
        <p className="text-sm text-text-secondary mb-6 max-w-md mx-auto">
          Team chat is available on Organization accounts. Upgrade to message your team and
          collaborate on leads in real time.
        </p>
        {canUpgrade ? (
          <div className="flex flex-col items-center">
            <UpgradeToOrgButton />
          </div>
        ) : (
          <p className="text-xs text-text-secondary">
            Ask the account owner to upgrade to an Organization plan.
          </p>
        )}
      </GlassCard>
    </div>
  );
}
