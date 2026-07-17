"use client";

import { useState, useEffect, useCallback } from "react";
import { BaseModal } from "./BaseModal";
import { Button } from "@/components/ui/Button";

interface ApprovalRequest {
  id: string;
  actionType: string;
  actionData: Record<string, any>;
  leadId: string | null;
  leadName: string | null;
  leadEmail: string | null;
  status: string;
  priority: number;
  reason: string | null;
  createdAt: string;
  expiresAt: string | null;
}

// Action type icons and labels
const actionTypeConfig: Record<string, { icon: string; label: string; color: string }> = {
  send_email: { icon: "mail", label: "Send Email", color: "text-blue-400" },
  close_deal: { icon: "check_circle", label: "Close Deal", color: "text-green-400" },
  change_stage: { icon: "arrow_forward", label: "Change Stage", color: "text-purple-400" },
  add_tag: { icon: "label", label: "Add Tag", color: "text-yellow-400" },
  delete_lead: { icon: "delete", label: "Delete Lead", color: "text-red-400" },
  bulk_action: { icon: "more_horiz", label: "Bulk Action", color: "text-orange-400" },
};

// Priority badges
const priorityConfig: Record<number, { label: string; color: string }> = {
  0: { label: "Normal", color: "bg-gray-500/20 text-gray-400" },
  1: { label: "High", color: "bg-yellow-500/20 text-yellow-400" },
  2: { label: "Urgent", color: "bg-red-500/20 text-red-400" },
};

// Format relative time
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

interface ApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApprovalChange?: () => void;
}

export function ApprovalModal({ isOpen, onClose, onApprovalChange }: ApprovalModalProps) {
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null);

  // Fetch approval requests
  const fetchApprovals = useCallback(async () => {
    if (!isOpen) return;
    try {
      setLoading(true);
      const response = await fetch("/api/approvals?status=pending");
      if (!response.ok) throw new Error("Failed to fetch approvals");
      const data = await response.json();
      setRequests(data.requests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  // Handle approve/reject
  const handleAction = async (requestId: string, action: "approve" | "reject", reason?: string) => {
    try {
      setProcessing(requestId);
      const response = await fetch(`/api/approvals/${requestId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to process request");
      }

      // Refresh the list
      await fetchApprovals();
      setSelectedRequest(null);
      onApprovalChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setProcessing(null);
    }
  };

  const getActionTypeDisplay = (type: string) => {
    return actionTypeConfig[type] || { icon: "more_horiz", label: type, color: "text-gray-400" };
  };

  const getPriorityDisplay = (priority: number) => {
    return priorityConfig[priority] || priorityConfig[0];
  };

  return (
    <>
      <BaseModal
        isOpen={isOpen}
        onClose={onClose}
        title="Approval Queue"
        description={`${requests.length} pending action${requests.length !== 1 ? "s" : ""} require review`}
        size="xl"
        icon={
          <span className="material-symbols-outlined text-primary text-xl">
            approval
          </span>
        }
      >
        <div className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : error ? (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
              <span className="material-symbols-outlined text-red-400">warning</span>
              <span className="text-red-400">{error}</span>
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-5xl text-success block mx-auto mb-4">
                check_circle
              </span>
              <h3 className="text-lg font-medium text-text-primary">All Caught Up!</h3>
              <p className="text-text-secondary mt-1">No pending approvals at the moment.</p>
            </div>
          ) : (
            requests.map((request) => {
              const actionConfig = getActionTypeDisplay(request.actionType);
              const priorityDisplay = getPriorityDisplay(request.priority);

              return (
                <div
                  key={request.id}
                  className="bg-surface-container/50 rounded-xl border border-border-subtle p-4 hover:border-primary/20 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      {/* Action Type Icon */}
                      <div className={`p-2.5 rounded-lg bg-surface-container ${actionConfig.color} shrink-0`}>
                        <span className="material-symbols-outlined text-lg">{actionConfig.icon}</span>
                      </div>

                      {/* Request Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h4 className="font-medium text-text-primary text-sm">{actionConfig.label}</h4>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${priorityDisplay.color}`}>
                            {priorityDisplay.label}
                          </span>
                        </div>

                        {request.leadName && (
                          <p className="text-sm text-text-secondary mb-1 truncate">
                            Lead: <span className="text-text-primary">{request.leadName}</span>
                            {request.leadEmail && (
                              <span className="text-text-secondary ml-1">({request.leadEmail})</span>
                            )}
                          </p>
                        )}

                        <p className="text-xs text-text-secondary">
                          Requested {formatRelativeTime(request.createdAt)}
                        </p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAction(request.id, "approve")}
                        disabled={processing === request.id}
                        className="!bg-success/20 !text-success !border-success/30 hover:!bg-success/30"
                      >
                        <span className="material-symbols-outlined text-sm">check</span>
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAction(request.id, "reject")}
                        disabled={processing === request.id}
                        className="!bg-error/20 !text-error !border-error/30 hover:!bg-error/30"
                      >
                        <span className="material-symbols-outlined text-sm">close</span>
                        Reject
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedRequest(request)}
                      >
                        Details
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="mt-4 pt-4 border-t border-border-subtle">
          <p className="text-xs text-text-secondary text-center">
            Approvals help you review AI-suggested actions before they are executed.
          </p>
        </div>
      </BaseModal>

      {/* Detail Modal */}
      <BaseModal
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        title="Request Details"
        size="md"
        icon={
          <span className="material-symbols-outlined text-primary text-xl">
            info
          </span>
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedRequest(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => selectedRequest && handleAction(selectedRequest.id, "approve")}
              disabled={processing === selectedRequest?.id}
              className="!bg-success/20 !text-success !border-success/30 hover:!bg-success/30"
            >
              <span className="material-symbols-outlined text-sm mr-1">check</span>
              Approve
            </Button>
            <Button
              size="sm"
              onClick={() => selectedRequest && handleAction(selectedRequest.id, "reject")}
              disabled={processing === selectedRequest?.id}
              className="!bg-error/20 !text-error !border-error/30 hover:!bg-error/30"
            >
              <span className="material-symbols-outlined text-sm mr-1">close</span>
              Reject
            </Button>
          </>
        }
      >
        {selectedRequest && (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-text-secondary font-medium">Action Type</label>
              <p className="text-sm text-text-primary mt-1">
                {getActionTypeDisplay(selectedRequest.actionType).label}
              </p>
            </div>

            {selectedRequest.leadName && (
              <div>
                <label className="text-xs text-text-secondary font-medium">Lead</label>
                <p className="text-sm text-text-primary mt-1">{selectedRequest.leadName}</p>
                {selectedRequest.leadEmail && (
                  <p className="text-xs text-text-secondary">{selectedRequest.leadEmail}</p>
                )}
              </div>
            )}

            <div>
              <label className="text-xs text-text-secondary font-medium">Action Data</label>
              <pre className="bg-bg-deep rounded-lg p-3 text-xs text-text-secondary overflow-auto max-h-40 mt-1">
                {JSON.stringify(selectedRequest.actionData, null, 2)}
              </pre>
            </div>

            {selectedRequest.reason && (
              <div>
                <label className="text-xs text-text-secondary font-medium">Reason</label>
                <p className="text-sm text-text-primary mt-1">{selectedRequest.reason}</p>
              </div>
            )}
          </div>
        )}
      </BaseModal>
    </>
  );
}

// Hook to fetch pending approval count
export function useApprovalCount() {
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await fetch("/api/approvals?status=pending");
        if (res.ok) {
          const data = await res.json();
          setPendingCount(data.requests?.length || 0);
        }
      } catch {
        // silently fail
      }
    };
    fetchCount();
    const interval = setInterval(fetchCount, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, []);

  return pendingCount;
}