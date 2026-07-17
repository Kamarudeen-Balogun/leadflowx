'use client'

import { useState, useEffect, useCallback } from 'react'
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
    <div className="flex items-start justify-between gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
      <div className="flex-1">
        <h4 className="font-medium text-white flex items-center gap-2">
          {label}
          {warning && (
            <span className="px-2 py-0.5 rounded text-xs bg-yellow-500/20 text-yellow-400">
              Caution
            </span>
          )}
        </h4>
        <p className="text-sm text-gray-400 mt-1">{description}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        disabled={disabled}
        className={`relative w-12 h-6 rounded-full transition-colors ${
          value 
            ? 'bg-blue-500' 
            : 'bg-gray-600'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
            value ? 'left-7' : 'left-1'
          }`}
        />
      </button>
    </div>
  )
}

// Slider component for numeric settings
function Slider({
  label,
  description,
  value,
  min,
  max,
  step,
  onChange,
  unit = ''
}: {
  label: string
  description: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  unit?: string
}) {
  return (
    <div className="p-4 bg-white/5 rounded-xl border border-white/10">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-medium text-white">{label}</h4>
        <span className="text-blue-400 font-medium">{value}{unit}</span>
      </div>
      <p className="text-sm text-gray-400 mb-3">{description}</p>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
      />
      <div className="flex justify-between text-xs text-gray-500 mt-1">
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
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="text-center py-12">
        <span className="material-symbols-outlined text-5xl text-gray-500 block mx-auto mb-4">error</span>
        <h3 className="text-lg font-medium text-gray-300">Unable to Load Settings</h3>
        <p className="text-gray-500 mt-1">Please try refreshing the page.</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Automation Settings</h1>
        <p className="text-gray-400 mt-1">Configure how LeadFlowX handles automated actions and human reviews.</p>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
          <span className="material-symbols-outlined text-red-400">warning</span>
          <span className="text-red-400">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-300">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
      )}

      {success && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 flex items-center gap-3">
          <span className="material-symbols-outlined text-green-400">check_circle</span>
          <span className="text-green-400">{success}</span>
        </div>
      )}

      {/* AI Automation Section */}
      <section>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-blue-400">smart_toy</span>
          AI Automation
        </h2>
        <div className="space-y-4">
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
      </section>

      {/* Human Review Section */}
      <section>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-purple-400">rate_review</span>
          Human Review
        </h2>
        <div className="space-y-4">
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
      </section>

      {/* Notifications Section */}
      <section>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-yellow-400">notifications</span>
          Notifications
        </h2>
        <div className="space-y-4">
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
      </section>

      {/* Mode Presets */}
      <section>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-green-400">tune</span>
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
            className="p-4 bg-white/5 rounded-xl border border-white/10 hover:border-blue-500/50 text-left transition-colors disabled:opacity-50"
          >
            <h4 className="font-medium text-white mb-1">Manual Mode</h4>
            <p className="text-sm text-gray-400">Full control - approve every action manually.</p>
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
            className="p-4 bg-white/5 rounded-xl border border-white/10 hover:border-blue-500/50 text-left transition-colors disabled:opacity-50"
          >
            <h4 className="font-medium text-white mb-1">Balanced Mode</h4>
            <p className="text-sm text-gray-400">AI assists, but you approve emails and deals.</p>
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
            className="p-4 bg-white/5 rounded-xl border border-white/10 hover:border-yellow-500/50 text-left transition-colors disabled:opacity-50"
          >
            <h4 className="font-medium text-white mb-1 flex items-center gap-2">
              Automatic Mode
              <span className="px-2 py-0.5 rounded text-xs bg-yellow-500/20 text-yellow-400">
                Advanced
              </span>
            </h4>
            <p className="text-sm text-gray-400">AI handles most tasks automatically.</p>
          </button>
        </div>
      </section>
    </div>
  )
}