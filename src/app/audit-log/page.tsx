'use client'

import { useState, useEffect, useCallback } from 'react'
import { GlassCard } from '@/components/ui/GlassCard'
import { Button } from '@/components/ui/Button'
import { getActionInfo, AuditAction } from '@/lib/audit'

interface AuditLog {
  id: string
  action: string
  leadId: string
  leadName: string
  leadEmail: string
  title: string
  description: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

interface AuditLogResponse {
  logs: AuditLog[]
  total: number
  hasMore: boolean
}

// Action filter options
const ACTION_FILTERS = [
  { value: '', label: 'All Actions' },
  { value: 'lead_created', label: 'Lead Created' },
  { value: 'email_sent', label: 'Email Sent' },
  { value: 'email_opened', label: 'Email Opened' },
  { value: 'email_replied', label: 'Email Reply' },
  { value: 'stage_changed', label: 'Stage Changed' },
  { value: 'deal_closed_won', label: 'Deal Won' },
  { value: 'deal_closed_lost', label: 'Deal Lost' },
  { value: 'approval_approved', label: 'Approved' },
  { value: 'approval_rejected', label: 'Rejected' },
  { value: 'workflow_triggered', label: 'Workflow Started' },
]

// Format relative time
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Format absolute time
function formatAbsoluteTime(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionFilter, setActionFilter] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [total, setTotal] = useState(0)

  // Fetch audit logs
  const fetchLogs = useCallback(async (offset = 0, append = false) => {
    try {
      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      setError(null)

      const params = new URLSearchParams()
      if (actionFilter) params.set('action', actionFilter)
      params.set('limit', '50')
      params.set('offset', offset.toString())

      const response = await fetch(`/api/audit-log?${params.toString()}`)
      if (!response.ok) throw new Error('Failed to fetch audit logs')

      const data: AuditLogResponse = await response.json()

      if (append) {
        setLogs(prev => [...prev, ...data.logs])
      } else {
        setLogs(data.logs)
      }
      setHasMore(data.hasMore)
      setTotal(data.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [actionFilter])

  // Initial fetch
  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  // Load more
  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchLogs(logs.length, true)
    }
  }

  // Get badge color classes based on action
  const getBadgeClasses = (color: string) => {
    const colorMap: Record<string, string> = {
      primary: 'bg-primary/15 text-primary border-primary/30',
      secondary: 'bg-secondary/15 text-secondary border-secondary/30',
      tertiary: 'bg-tertiary/15 text-tertiary border-tertiary/30',
      success: 'bg-success/15 text-success border-success/30',
      warning: 'bg-warning/15 text-warning border-warning/30',
      error: 'bg-error/15 text-error border-error/30',
    }
    return colorMap[color] || colorMap.secondary
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-3">
            <span className="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
            <p className="text-sm text-text-secondary">Loading audit logs...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight text-text-primary">Audit Log</h1>
          <p className="text-text-secondary text-sm mt-1">Track all actions and changes in your workspace.</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface-container border border-border-subtle text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {ACTION_FILTERS.map(filter => (
              <option key={filter.value} value={filter.value}>{filter.label}</option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={() => fetchLogs()}>
            <span className="material-symbols-outlined text-sm">refresh</span>
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-sm text-text-secondary">
        <span className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-base">list</span>
          {total} {total === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-error">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined">error</span>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Logs List */}
      <GlassCard className="overflow-hidden">
        {logs.length === 0 ? (
          <div className="text-center py-12">
            <span className="material-symbols-outlined text-5xl text-text-secondary/50 block mx-auto mb-4">history</span>
            <h3 className="text-lg font-medium text-text-primary">No Audit Logs</h3>
            <p className="text-text-secondary mt-1">Actions will appear here as they happen.</p>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {logs.map((log) => {
              const actionInfo = getActionInfo(log.action)
              return (
                <div
                  key={log.id}
                  className="p-4 hover:bg-surface-container/50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center bg-${actionInfo.color}/15`}>
                      <span className={`material-symbols-outlined text-${actionInfo.color}`}>
                        {actionInfo.icon}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${getBadgeClasses(actionInfo.color)}`}>
                          {actionInfo.label}
                        </span>
                        <span className="text-xs text-text-secondary">
                          {formatRelativeTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-text-primary mt-1">
                        {log.title}
                      </p>
                      {log.description && (
                        <p className="text-sm text-text-secondary mt-0.5">
                          {log.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-text-secondary">
                        {log.leadName && (
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">person</span>
                            {log.leadName}
                          </span>
                        )}
                        {log.leadEmail && (
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">mail</span>
                            {log.leadEmail}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Time */}
                    <div className="flex-shrink-0 text-right">
                      <span className="text-xs text-text-secondary">
                        {formatAbsoluteTime(log.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Load More */}
        {hasMore && (
          <div className="p-4 border-t border-border-subtle">
            <Button
              variant="secondary"
              className="w-full"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore ? (
                <>
                  <span className="material-symbols-outlined animate-spin">progress_activity</span>
                  Loading...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined">expand_more</span>
                  Load More
                </>
              )}
            </Button>
          </div>
        )}
      </GlassCard>
    </div>
  )
}