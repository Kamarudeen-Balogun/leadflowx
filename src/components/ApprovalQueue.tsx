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

interface ApprovalStats {
  pending: number
  approved: number
  rejected: number
  expired: number
  avgResponseTime?: number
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

export default function ApprovalQueue() {
  const [requests, setRequests] = useState<ApprovalRequest[]>([])
  const [stats, setStats] = useState<ApprovalStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null)
  const [processing, setProcessing] = useState<string | null>(null)
  const [filter, setFilter] = useState<string>('all')

  // Fetch approval requests
  const fetchApprovals = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (filter !== 'all') {
        params.set('actionType', filter)
      }
      params.set('stats', 'true')

      const response = await fetch(`/api/approvals?${params.toString()}`)
      if (!response.ok) throw new Error('Failed to fetch approvals')

      const data = await response.json()
      setRequests(data.requests)
      setStats(data.stats)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }, [filter])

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setProcessing(null)
    }
  }

  // Get action type display
  const getActionTypeDisplay = (type: string) => {
    return actionTypeConfig[type] || { icon: 'more_horiz', label: type, color: 'text-gray-400' }
  }

  // Get priority display
  const getPriorityDisplay = (priority: number) => {
    return priorityConfig[priority] || priorityConfig[0]
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white/5 rounded-xl p-4 border border-white/10">
            <div className="text-2xl font-bold text-yellow-400">{stats.pending}</div>
            <div className="text-sm text-gray-400">Pending</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4 border border-white/10">
            <div className="text-2xl font-bold text-green-400">{stats.approved}</div>
            <div className="text-sm text-gray-400">Approved</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4 border border-white/10">
            <div className="text-2xl font-bold text-red-400">{stats.rejected}</div>
            <div className="text-sm text-gray-400">Rejected</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4 border border-white/10">
            <div className="text-2xl text-blue-400">
              {stats.avgResponseTime ? `${Math.round(stats.avgResponseTime)}m` : '-'}
            </div>
            <div className="text-sm text-gray-400">Avg Response</div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
            filter === 'all'
              ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
          }`}
        >
          All
        </button>
        {Object.entries(actionTypeConfig).map(([type, config]) => (
          <button
            key={type}
            onClick={() => setFilter(type)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
              filter === type
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
            }`}
          >
            <span className="material-symbols-outlined text-sm">{config.icon}</span>
            {config.label}
          </button>
        ))}
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
          <span className="material-symbols-outlined text-red-400">warning</span>
          <span className="text-red-400">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-300">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
      )}

      {/* Approval Requests List */}
      {requests.length === 0 ? (
        <div className="text-center py-12">
          <span className="material-symbols-outlined text-5xl text-gray-500 block mx-auto mb-4">schedule</span>
          <h3 className="text-lg font-medium text-gray-300">No Pending Approvals</h3>
          <p className="text-gray-500 mt-1">All caught up! No actions require your review.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const actionConfig = getActionTypeDisplay(request.actionType)
            const priorityDisplay = getPriorityDisplay(request.priority)

            return (
              <div
                key={request.id}
                className="bg-white/5 rounded-xl border border-white/10 p-4 hover:border-white/20 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    {/* Action Type Icon */}
                    <div className={`p-3 rounded-lg bg-white/5 ${actionConfig.color}`}>
                      <span className="material-symbols-outlined">{actionConfig.icon}</span>
                    </div>

                    {/* Request Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-white">{actionConfig.label}</h4>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${priorityDisplay.color}`}>
                          {priorityDisplay.label}
                        </span>
                      </div>

                      {request.leadName && (
                        <p className="text-sm text-gray-300 mb-1">
                          Lead: <span className="text-white">{request.leadName}</span>
                          {request.leadEmail && (
                            <span className="text-gray-500 ml-2">({request.leadEmail})</span>
                          )}
                        </p>
                      )}

                      <p className="text-xs text-gray-500">
                        Requested {formatRelativeTime(request.createdAt)}
                        {request.expiresAt && (
                          <span className="text-yellow-500 ml-2">
                            • Expires {formatRelativeTime(request.expiresAt)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={() => handleAction(request.id, 'approve')}
                      disabled={processing === request.id}
                      className="px-4 py-2 rounded-lg bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">check</span>
                      Approve
                    </button>
                    <button
                      onClick={() => handleAction(request.id, 'reject')}
                      disabled={processing === request.id}
                      className="px-4 py-2 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                      Reject
                    </button>
                    <button
                      onClick={() => setSelectedRequest(request)}
                      className="px-4 py-2 rounded-lg bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10 transition-colors"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-xl border border-white/10 max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Request Details</h3>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-gray-400 hover:text-white"
              >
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