'use client'

import { useState, useEffect, useCallback } from 'react'
import { GlassCard } from '@/components/ui/GlassCard'
import { Button } from '@/components/ui/Button'
import { Toast } from '@/components/ui/Toast'
import { getOrganizationSettings, updateOrganizationSettings, OrganizationAutomationSettings } from '@/lib/approvals'

// Toggle component for boolean settings
function Toggle({ 
  label, 
  description, 
  value, 
  onChange, 
  disabled = false,
  warning = false 
}: { 
  label: string
  description: string
  value: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
  warning?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 p-4 rounded-xl bg-surface-container/50 border border-border-subtle hover:border-border-subtle/80 transition-colors">
      <div className="flex-1">
        <h4 className="font-medium text-text-primary flex items-center gap-2">
          {label}
          {warning && (
            <span className="px-2 py-0.5 rounded text-xs bg-warning/15 text-warning border border-warning/30">
              Caution
            </span>
          )}
        </h4>
        <p className="text-sm text-text-secondary mt-1">{description}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        disabled={disabled}
        className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${
          value 
            ? 'bg-primary' 
            : 'bg-surface-container-highest'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform shadow-sm ${
            value ? 'left-7' : 'left-1'
          }`}
        />
      </button>
    </div>
  )
}

// Slider component for numeric settings with visual track
function Slider({
  label,
  description,
  value,
  min,
  max,
  step,
  onChange,
  unit = '',
  color = 'primary'
}: {
  label: string
  description: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  unit?: string
  color?: 'primary' | 'secondary' | 'tertiary'
}) {
  const percentage = ((value - min) / (max - min)) * 100
  const colorVar = color === 'secondary' ? 'var(--color-secondary)' : color === 'tertiary' ? 'var(--color-tertiary)' : 'var(--color-primary)'
  
  return (
    <div className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h4 className="font-medium text-text-primary">{label}</h4>
          <p className="text-sm text-text-secondary">{description}</p>
        </div>
        <span className={`text-lg font-bold ${color === 'secondary' ? 'text-secondary' : color === 'tertiary' ? 'text-tertiary' : 'text-primary'}`}>{value}{unit}</span>
      </div>
      
      {/* Visual slider track */}
      <div 
        className="relative h-6 flex items-center cursor-pointer"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const x = e.clientX - rect.left
          const percentage = Math.max(0, Math.min(1, x / rect.width))
          const calculatedValue = Math.round(min + percentage * (max - min))
          const steppedValue = Math.round(calculatedValue / step) * step
          onChange(Math.max(min, Math.min(max, steppedValue)))
        }}
      >
        {/* Track background - visible gray track */}
        <div className="absolute inset-x-0 h-2 bg-surface-container-high rounded-full border border-border-subtle" />
        
        {/* Filled track */}
        <div 
          className="absolute left-0 h-2 rounded-full transition-all"
          style={{ 
            width: `${percentage}%`,
            backgroundColor: colorVar
          }}
        />
        
        {/* Thumb */}
        <div 
          className="absolute w-5 h-5 bg-white rounded-full shadow-lg border-2 transition-all cursor-grab active:cursor-grabbing hover:scale-110"
          style={{ 
            left: `calc(${percentage}% - 10px)`,
            borderColor: colorVar
          }}
        />
      </div>
      
      <div className="flex justify-between text-xs text-text-secondary mt-1">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  )
}

export default function AutomationSettingsPage() {
  const [settings, setSettings] = useState<OrganizationAutomationSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Fetch current settings
  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/settings/automation')
      if (!response.ok) throw new Error('Failed to fetch settings')
      const data = await response.json()
      setSettings(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  // Update a single setting
  const updateSetting = async (key: keyof OrganizationAutomationSettings, value: boolean | number) => {
    if (!settings) return

    try {
      setSaving(true)
      setError(null)
      setSuccess(null)

      const response = await fetch('/api/settings/automation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      })

      if (!response.ok) throw new Error('Failed to update settings')

      setSettings({ ...settings, [key]: value })
      setSuccess('Settings saved successfully')
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-3">
            <span className="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
            <p className="text-sm text-text-secondary">Loading settings...</p>
          </div>
        </div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <GlassCard>
          <div className="text-center py-12">
            <span className="material-symbols-outlined text-5xl text-text-secondary/50 block mx-auto mb-4">error</span>
            <h3 className="text-lg font-medium text-text-primary">Unable to Load Settings</h3>
            <p className="text-text-secondary mt-1">Please try refreshing the page.</p>
            <Button variant="secondary" size="sm" onClick={fetchSettings} className="mt-4">
              <span className="material-symbols-outlined text-sm mr-1">refresh</span>
              Retry
            </Button>
          </div>
        </GlassCard>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-headline-xl font-bold tracking-tight text-text-primary">Automation Settings</h1>
        <p className="text-text-secondary text-sm mt-1">Configure how LeadFlowX handles automated actions and human reviews.</p>
      </div>

      {/* Floating Toast Notifications */}
      {success && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-container-high border border-success/30 shadow-lg animate-fade-in">
          <span className="material-symbols-outlined text-success">check_circle</span>
          <span className="text-sm font-medium text-text-primary">{success}</span>
        </div>
      )}

      {error && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-container-high border border-error/30 shadow-lg animate-fade-in">
          <span className="material-symbols-outlined text-error">warning</span>
          <span className="text-sm font-medium text-text-primary">{error}</span>
          <button onClick={() => setError(null)} className="ml-2 text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* AI Automation Section */}
      <GlassCard>
        <h2 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">smart_toy</span>
          AI Automation
        </h2>
        <div className="space-y-3">
          <Toggle
            label="Auto-Enrich Leads"
            description="Automatically enrich new leads with company data, social profiles, and business information using AI."
            value={settings.autoEnrich}
            onChange={(v) => updateSetting('autoEnrich', v)}
            disabled={saving}
          />
          <Toggle
            label="Auto-Score Intent"
            description="Automatically calculate intent scores for new leads based on their profile and behavior signals."
            value={settings.autoScore}
            onChange={(v) => updateSetting('autoScore', v)}
            disabled={saving}
          />
          <Toggle
            label="Auto-Draft Outreach"
            description="Automatically generate personalized email drafts for high-intent leads."
            value={settings.autoDraft}
            onChange={(v) => updateSetting('autoDraft', v)}
            disabled={saving}
          />
          <Toggle
            label="Auto-Send Emails"
            description="Automatically send emails without requiring approval. Use with caution!"
            value={settings.autoSend}
            onChange={(v) => updateSetting('autoSend', v)}
            disabled={saving}
            warning={true}
          />
        </div>
      </GlassCard>

      {/* Human Review Section */}
      <GlassCard>
        <h2 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-tertiary">rate_review</span>
          Human Review
        </h2>
        <div className="space-y-3">
          <Toggle
            label="Email Approval Required"
            description="Require human approval before sending outreach emails to leads."
            value={settings.emailApprovalRequired}
            onChange={(v) => updateSetting('emailApprovalRequired', v)}
            disabled={saving}
          />
          <Slider
            label="Auto-Approve Threshold"
            description="Leads with intent scores above this threshold will be auto-approved for email outreach."
            value={settings.emailApprovalMinScore}
            min={0}
            max={100}
            step={5}
            unit=""
            onChange={(v) => updateSetting('emailApprovalMinScore', v)}
          />
          <Toggle
            label="Deal Close Approval"
            description="Require approval before marking a deal as won or lost."
            value={settings.closeApprovalRequired}
            onChange={(v) => updateSetting('closeApprovalRequired', v)}
            disabled={saving}
          />
          <Toggle
            label="Stage Change Approval"
            description="Require approval when changing a lead's pipeline stage."
            value={settings.stageChangeApprovalRequired}
            onChange={(v) => updateSetting('stageChangeApprovalRequired', v)}
            disabled={saving}
          />
        </div>
      </GlassCard>

      {/* Notifications Section */}
      <GlassCard>
        <h2 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary">notifications</span>
          Notifications
        </h2>
        <div className="space-y-3">
          <Toggle
            label="Notify on New Lead"
            description="Receive a notification when a new lead is added to the system."
            value={settings.notifyOnNewLead}
            onChange={(v) => updateSetting('notifyOnNewLead', v)}
            disabled={saving}
          />
          <Toggle
            label="Notify on High Intent"
            description="Receive a notification when a lead reaches high intent status."
            value={settings.notifyOnHighIntent}
            onChange={(v) => updateSetting('notifyOnHighIntent', v)}
            disabled={saving}
          />
          <Toggle
            label="Notify on Email Reply"
            description="Receive a notification when a lead replies to an email."
            value={settings.notifyOnEmailReply}
            onChange={(v) => updateSetting('notifyOnEmailReply', v)}
            disabled={saving}
          />
          <Toggle
            label="Notify on Approval Request"
            description="Receive a notification when an action requires your approval."
            value={settings.notifyOnApprovalRequest}
            onChange={(v) => updateSetting('notifyOnApprovalRequest', v)}
            disabled={saving}
          />
        </div>
      </GlassCard>

      {/* Mode Presets */}
      <GlassCard>
        <h2 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-success">tune</span>
          Quick Presets
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => {
              // Manual Mode - all approvals required
              updateSetting('autoEnrich', true)
              updateSetting('autoScore', true)
              updateSetting('autoDraft', false)
              updateSetting('autoSend', false)
              updateSetting('emailApprovalRequired', true)
              updateSetting('closeApprovalRequired', true)
              updateSetting('stageChangeApprovalRequired', true)
            }}
            disabled={saving}
            className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle hover:border-primary/50 text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-primary">back_hand</span>
              <h4 className="font-medium text-text-primary">Manual Mode</h4>
            </div>
            <p className="text-sm text-text-secondary">Full control - approve every action manually.</p>
          </button>
          <button
            onClick={() => {
              // Balanced Mode - approve important actions
              updateSetting('autoEnrich', true)
              updateSetting('autoScore', true)
              updateSetting('autoDraft', true)
              updateSetting('autoSend', false)
              updateSetting('emailApprovalRequired', true)
              updateSetting('closeApprovalRequired', true)
              updateSetting('stageChangeApprovalRequired', false)
            }}
            disabled={saving}
            className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle hover:border-secondary/50 text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-secondary">balance</span>
              <h4 className="font-medium text-text-primary">Balanced Mode</h4>
            </div>
            <p className="text-sm text-text-secondary">AI assists, but you approve emails and deals.</p>
          </button>
          <button
            onClick={() => {
              // Automatic Mode - minimal approvals
              updateSetting('autoEnrich', true)
              updateSetting('autoScore', true)
              updateSetting('autoDraft', true)
              updateSetting('autoSend', false)
              updateSetting('emailApprovalRequired', false)
              updateSetting('closeApprovalRequired', false)
              updateSetting('stageChangeApprovalRequired', false)
            }}
            disabled={saving}
            className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle hover:border-tertiary/50 text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-tertiary">auto_awesome</span>
              <h4 className="font-medium text-text-primary flex items-center gap-2">
                Automatic Mode
                <span className="px-2 py-0.5 rounded text-xs bg-warning/15 text-warning border border-warning/30">
                  Advanced
                </span>
              </h4>
            </div>
            <p className="text-sm text-text-secondary">AI handles most tasks automatically.</p>
          </button>
        </div>
      </GlassCard>
    </div>
  )
}