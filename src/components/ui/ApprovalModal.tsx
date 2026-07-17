'use client'

import { useState, useEffect, useCallback } from 'react'

interface ApprovalRequest {
  id: string
  actionType: string
  actionData: Record<string, any>
  leadId: string | null
  leadName: string | null
  leadEmail: string | null
  status: string
  priority: number
  reason: string | null
  createdAt: string
  expiresAt: string | null
}

// Action type icons and labels
const actionTypeConfig: Record<string, { icon: string; label: string; color: string }> = {
  send_email: { icon: 'mail', label: 'Send Email', color: 'text-blue-400' },
  close_deal: { icon: 'check_circle', label: 'Close Deal', color: 'text-green-400' },
  change_stage: { icon: 'arrow_forward', label: 'Change Stage', color: 'text-purple-400' },
  add_tag: { icon: 'label', label: 'Add Tag', color: 'text-yellow-400' },
  delete_lead: { icon: 'delete', label: 'Delete Lead', color: 'text-red-400' },
  bulk_action: { icon: 'more_horiz', label: 'Bulk Action', color: 'text-orange-400' },
}

// Priority badges
const priorityConfig: Record<number, { label: string; color: string }> = {
  0: { label: 'Normal', color: 'bg-gray-500/20 text-gray-400' },
  1: { label: 'High', color: 'bg-yellow-500/20 text-yellow-400' },
  2: { label: 'Urgent', color: 'bg-red-500/20 text-red-400' },
}

// Format relative time
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

interface ApprovalModalProps {
  isOpen: boolean
  onClose: () => void
  onApprovalChange?: () => void
}

export function ApprovalModal({ isOpen, onClose, onApprovalChange }: ApprovalModalProps) {
  const [requests, setRequests] = useState<ApprovalRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [processing, setProcessing] = useState<string | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null)

  // Fetch approval requests
  const fetchApprovals = useCallback(async () => {
    if (!isOpen) return
    try {
      setLoading(true)
      const response = await fetch('/api/approvals?status=pending')
      if (!response.ok) throw new Error('Failed to fetch approvals')
      const data = await response.json()
      setRequests(data.requests || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }, [isOpen])

  useEffect(() => {
    fetchApprovals()
  }, [fetchApprovals])

  // Handle approve/reject
  const handleAction = async (requestId: string, action: 'approve' | 'reject', reason?: string) => {
    try {
      setProcessing(requestId)
      const response = await fetch(`/api/approvals/${requestId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to process request')
      }

      // Refresh the list
      await fetchApprovals()
      setSelectedRequest(null)
      onApprovalChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setProcessing(null)
    }
  }

  const getActionTypeDisplay = (type: string) => {
    return actionTypeConfig[type] || { icon: 'more_horiz', label: type, color: 'text-gray-400' }
  }

  const getPriorityDisplay = (priority: number) => {
    return priorityConfig[priority] || priorityConfig[0]
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={onClose}>
      <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-xl">approval</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold">Approval Queue</h3>
              <p className="text-xs text-text-secondary">{requests.length} pending action{requests.length !== 1 ? 's' : ''} require review</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : error ? (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
              <span className="material-symbols-outlined text-red-400">warning</span>
              <span className="text-red-400">{error}</span>
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-5xl text-gray-500 block mx-auto mb-4">check_circle</span>
              <h3 className="text-lg font-medium text-gray-300">All Caught Up!</h3>
              <p className="text-gray-500 mt-1">No pending approvals at the moment.</p>
            </div>
          ) : (
            requests.map((request) => {
              const actionConfig = getActionTypeDisplay(request.actionType)
              const priorityDisplay = getPriorityDisplay(request.priority)

              return (
                <div
                  key={request.id}
                  className="bg-white/5 rounded-xl border border-white/10 p-4 hover:border-white/20 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      {/* Action Type Icon */}
                      <div className={`p-2.5 rounded-lg bg-white/5 ${actionConfig.color} shrink-0`}>
                        <span className="material-symbols-outlined text-lg">{actionConfig.icon}</span>
                      </div>

                      {/* Request Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h4 className="font-medium text-white text-sm">{actionConfig.label}</h4>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${priorityDisplay.color}`}>
                            {priorityDisplay.label}
                          </span>
                        </div>

                        {request.leadName && (
                          <p className="text-sm text-gray-300 mb-1 truncate">
                            Lead: <span className="text-white">{request.leadName}</span>
                            {request.leadEmail && (
                              <span className="text-gray-500 ml-1">({request.leadEmail})</span>
                            )}
                          </p>
                        )}

                        <p className="text-xs text-gray-500">
                          Requested {formatRelativeTime(request.createdAt)}
                        </p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => handleAction(request.id, 'approve')}
                        disabled={processing === request.id}
                        className="px-3 py-1.5 rounded-lg bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30 transition-colors disabled:opacity-50 flex items-center gap-1.5 text-sm"
                      >
                        <span className="material-symbols-outlined text-sm">check</span>
                        Approve
                      </button>
                      <button
                        onClick={() => handleAction(request.id, 'reject')}
                        disabled={processing === request.id}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors disabled:opacity-50 flex items-center gap-1.5 text-sm"
                      >
                        <span className="material-symbols-outlined text-sm">close</span>
                        Reject
                      </button>
                      <button
                        onClick={() => setSelectedRequest(request)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10 transition-colors text-sm"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border-subtle bg-surface-container/50 shrink-0">
          <p className="text-xs text-text-secondary text-center">
            Approvals help you review AI-suggested actions before they are executed.
          </p>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setSelectedRequest(null)}>
          <div className="bg-surface-container border border-border-subtle rounded-xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Request Details</h3>
              <button onClick={() => setSelectedRequest(null)} className="text-gray-400 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-400">Action Type</label>
                <p className="text-white">{getActionTypeDisplay(selectedRequest.actionType).label}</p>
              </div>

              {selectedRequest.leadName && (
                <div>
                  <label className="text-sm text-gray-400">Lead</label>
                  <p className="text-white">{selectedRequest.leadName}</p>
                  {selectedRequest.leadEmail && (
                    <p className="text-sm text-gray-500">{selectedRequest.leadEmail}</p>
                  )}
                </div>
              )}

              <div>
                <label className="text-sm text-gray-400">Action Data</label>
                <pre className="bg-black/30 rounded-lg p-3 text-sm text-gray-300 overflow-auto max-h-40">
                  {JSON.stringify(selectedRequest.actionData, null, 2)}
                </pre>
              </div>

              {selectedRequest.reason && (
                <div>
                  <label className="text-sm text-gray-400">Reason</label>
                  <p className="text-white">{selectedRequest.reason}</p>
                </div>
              )}

              <div className="flex gap-2 pt-4">
                <button
                  onClick={() => handleAction(selectedRequest.id, 'approve')}
                  disabled={processing === selectedRequest.id}
                  className="flex-1 px-4 py-2 rounded-lg bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30 transition-colors disabled:opacity-50"
                >
                  Approve
                </button>
                <button
                  onClick={() => handleAction(selectedRequest.id, 'reject')}
                  disabled={processing === selectedRequest.id}
                  className="flex-1 px-4 py-2 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Hook to fetch pending approval count
export function useApprovalCount() {
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await fetch('/api/approvals?status=pending')
        if (res.ok) {
          const data = await res.json()
          setPendingCount(data.requests?.length || 0)
        }
      } catch {
        // silently fail
      }
    }
    fetchCount()
    const interval = setInterval(fetchCount, 60000) // Refresh every minute
    return () => clearInterval(interval)
  }, [])

  return pendingCount
}