"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { NewLeadModal } from "@/components/ui/NewLeadModal";
import { NotificationPanel } from "@/components/ui/NotificationPanel";
import { ApprovalModal, useApprovalCount } from "@/components/ui/ApprovalModal";

interface SearchResult {
  id: string;
  name: string;
  company: string | null;
  email: string;
}

export function TopNav() {
  const router = useRouter();
  const [showNewLead, setShowNewLead] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showApprovals, setShowApprovals] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const pendingApprovals = useApprovalCount();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const searchRef = useRef<HTMLDivElement>(null);

  // Callback when a new lead is created - triggers silent refresh
  const handleLeadCreated = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const fetchUnread = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?unread=true");
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.unreadCount ?? 0);
      }
    } catch {
      // silently fail — badge just stays at 0
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [fetchUnread]);

  // Close search results when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search leads
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/leads?search=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data) ? data.slice(0, 5) : []);
          setShowSearchResults(true);
        }
      } catch {
        // silently fail
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectResult = (leadId: string) => {
    router.push(`/leads/${leadId}`);
    setSearchQuery("");
    setShowSearchResults(false);
  };

  // Expose refetch so NotificationPanel can trigger immediate badge update
  const onNotificationsRead = useCallback(() => {
    fetchUnread();
  }, [fetchUnread]);

  return (
    <>
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-bg-deep/80 backdrop-blur-md border-b border-border-subtle flex items-center gap-2 sm:gap-4 px-2 sm:px-4">
        {/* Mobile: compact logo */}
        <div className="flex items-center gap-1.5 shrink-0 sm:hidden">
          <img src="/logo.svg" alt="LeadFlowX" className="w-5 h-5" />
          <span className="text-xs font-bold text-text-primary whitespace-nowrap">LeadFlowX</span>
        </div>

        {/* Search bar — takes remaining space */}
        <div className="relative flex-1 max-w-2xl">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-lg">
            search
          </span>
          <input
            type="text"
            placeholder="Search leads, companies, actions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-surface-container border border-border-subtle rounded-full pl-10 pr-4 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-colors"
          />
          {showSearchResults && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 glass-overlay shadow-2xl shadow-black/40 z-50 rounded-lg overflow-hidden">
              {searchResults.map((result) => (
                <button
                  key={result.id}
                  onClick={() => handleSelectResult(result.id)}
                  className="w-full px-4 py-3 text-left hover:bg-surface-container-high transition-colors border-b border-border-subtle last:border-b-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary text-xs font-semibold">
                      {result.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">{result.name}</p>
                      <p className="text-xs text-text-secondary truncate">{result.company || result.email}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Approvals button */}
          <button
            onClick={() => setShowApprovals(true)}
            className="relative w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-text-secondary hover:bg-surface-container-high hover:text-text-primary transition-colors touch-manipulation"
            aria-label="Approvals"
          >
            <span className="material-symbols-outlined text-xl sm:text-lg">approval</span>
            {pendingApprovals > 0 && (
              <span className="absolute -top-0.5 -right-0.5 sm:top-1 sm:right-1 min-w-[20px] sm:min-w-[18px] h-5 sm:h-[18px] bg-tertiary rounded-full text-[10px] font-bold text-white flex items-center justify-center px-1.5 sm:px-1 shadow-lg shadow-tertiary/30">
                {pendingApprovals > 99 ? "99+" : pendingApprovals}
              </span>
            )}
          </button>

          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-text-secondary hover:bg-surface-container-high hover:text-text-primary transition-colors touch-manipulation"
            aria-label="Notifications"
          >
            <span className="material-symbols-outlined text-xl sm:text-lg">notifications</span>
             {unreadCount > 0 && (
               <span className="absolute -top-0.5 -right-0.5 sm:top-1 sm:right-1 min-w-[20px] sm:min-w-[18px] h-5 sm:h-[18px] bg-error rounded-full text-[10px] font-bold text-white flex items-center justify-center px-1.5 sm:px-1 shadow-lg shadow-error/30">
                 {unreadCount > 99 ? "99+" : unreadCount}
               </span>
             )}
          </button>

          <button
            data-tour="new-lead"
            onClick={() => setShowNewLead(true)}
            className="flex items-center gap-1.5 sm:gap-2 bg-primary hover:bg-primary/90 text-white px-4 sm:px-4 py-2.5 sm:py-2 rounded-lg text-sm font-semibold transition-colors touch-manipulation min-h-[44px] sm:min-h-0"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            <span className="hidden sm:inline">New Lead</span>
          </button>
        </div>
      </header>

      <NewLeadModal isOpen={showNewLead} onClose={() => setShowNewLead(false)} onLeadCreated={handleLeadCreated} />
      <NotificationPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} onRead={onNotificationsRead} />
      <ApprovalModal isOpen={showApprovals} onClose={() => setShowApprovals(false)} />
    </>
  );
}
