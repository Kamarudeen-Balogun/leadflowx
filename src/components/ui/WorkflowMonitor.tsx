"use client";

import { useState, useEffect } from "react";
import { GlassCard } from "./GlassCard";
import { Button } from "./Button";
import { Toast } from "./Toast";

// ── Types ──────────────────────────────────────────────────────────────────────

export type ExecutionStatus = 'running' | 'completed' | 'failed' | 'paused' | 'waiting';

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  leadId: string;
  currentStep: number;
  status: ExecutionStatus;
  startedAt: string;
  completedAt?: string;
  pausedAt?: string;
  resumedAt?: string;
  error?: string;
  context?: string;
  workflowName?: string;
  leadName?: string;
  leadEmail?: string;
  stepExecutions?: WorkflowStepExecution[];
}

export interface WorkflowStepExecution {
  id: string;
  stepId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  startedAt?: string;
  completedAt?: string;
  error?: string;
  output?: string;
}

export interface WorkflowExecutionLog {
  id: string;
  executionId: string;
  stepId?: string;
  level: 'info' | 'success' | 'warning' | 'error' | 'debug';
  message: string;
  data?: string;
  createdAt: string;
}

// ── Status Colors ──────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<ExecutionStatus, string> = {
  running: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  completed: 'bg-green-500/20 text-green-400 border-green-500/30',
  failed: 'bg-red-500/20 text-red-400 border-red-500/30',
  paused: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  waiting: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
};

const LEVEL_COLORS: Record<WorkflowExecutionLog['level'], string> = {
  info: 'bg-blue-500/10 text-blue-400',
  success: 'bg-green-500/10 text-green-400',
  warning: 'bg-yellow-500/10 text-yellow-400',
  error: 'bg-red-500/10 text-red-400',
  debug: 'bg-gray-500/10 text-gray-400',
};

// ── Workflow Monitor Component ────────────────────────────────────────────────

export function WorkflowMonitor({
  executions,
  logs,
  onRefresh,
}: {
  executions: WorkflowExecution[];
  logs: WorkflowExecutionLog[];
  onRefresh?: () => void;
}) {
  const [selectedExecution, setSelectedExecution] = useState<WorkflowExecution | null>(null);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);

  const showToast = (message: string, icon: string, variant: "success" | "info" | "ai" = "success") => {
    setToast({ message, icon, variant });
    setTimeout(() => setToast(null), 3000);
  };

  const getStatusIcon = (status: ExecutionStatus) => {
    switch (status) {
      case 'running': return 'play_arrow';
      case 'completed': return 'check_circle';
      case 'failed': return 'error';
      case 'paused': return 'pause';
      case 'waiting': return 'schedule';
    }
  };

  const getDuration = (startedAt: string, completedAt?: string) => {
    const start = new Date(startedAt).getTime();
    const end = completedAt ? new Date(completedAt).getTime() : Date.now();
    const diff = end - start;
    
    if (diff < 60000) return `${Math.round(diff / 1000)}s`;
    if (diff < 3600000) return `${Math.round(diff / 60000)}m ${Math.round((diff % 60000) / 1000)}s`;
    return `${Math.round(diff / 3600000)}h ${Math.round((diff % 3600000) / 60000)}m`;
  };

  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Workflow Monitor</h1>
          <p className="text-text-secondary text-sm mt-1">
            Track and debug your workflow executions
          </p>
        </div>
        {onRefresh && (
          <Button variant="secondary" onClick={onRefresh}>
            <span className="material-symbols-outlined text-base">refresh</span>
            Refresh
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <GlassCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-500/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-blue-400">play_arrow</span>
          </div>
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Running</p>
            <p className="text-2xl font-bold">{executions.filter(e => e.status === 'running').length}</p>
          </div>
        </GlassCard>
        <GlassCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-green-500/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-green-400">check_circle</span>
          </div>
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Completed</p>
            <p className="text-2xl font-bold">{executions.filter(e => e.status === 'completed').length}</p>
          </div>
        </GlassCard>
        <GlassCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-red-500/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-red-400">error</span>
          </div>
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Failed</p>
            <p className="text-2xl font-bold">{executions.filter(e => e.status === 'failed').length}</p>
          </div>
        </GlassCard>
        <GlassCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-purple-500/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-purple-400">schedule</span>
          </div>
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Waiting</p>
            <p className="text-2xl font-bold">{executions.filter(e => e.status === 'waiting').length}</p>
          </div>
        </GlassCard>
      </div>

      {/* Executions List */}
      <GlassCard className="overflow-hidden">
        <div className="p-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold">Recent Executions</h2>
        </div>
        
        {executions.length === 0 ? (
          <div className="p-8 text-center">
            <span className="material-symbols-outlined text-5xl text-text-secondary mb-4">schedule</span>
            <p className="text-text-secondary">No executions yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-surface-container/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Workflow</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Lead</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Started</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Duration</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-text-secondary uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {executions.map((execution) => (
                  <tr
                    key={execution.id}
                    className="hover:bg-surface-container/30 transition-colors cursor-pointer"
                    onClick={() => setSelectedExecution(execution)}
                  >
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[execution.status]}`}>
                        <span className="material-symbols-outlined text-sm">{getStatusIcon(execution.status)}</span>
                        {execution.status.charAt(0).toUpperCase() + execution.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-text-primary">{execution.workflowName || 'Unknown'}</div>
                      <div className="text-xs text-text-secondary">ID: {execution.id.slice(0, 8)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-text-primary">{execution.leadName || 'Unknown'}</div>
                      <div className="text-xs text-text-secondary">{execution.leadEmail || 'N/A'}</div>
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      {new Date(execution.startedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      {getDuration(execution.startedAt, execution.completedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button className="text-primary hover:text-primary/80">
                        <span className="material-symbols-outlined text-sm">visibility</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Execution Details Modal */}
      {selectedExecution && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedExecution(null)}>
          <GlassCard className="w-full max-w-3xl max-h-[80vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold">{selectedExecution.workflowName || 'Workflow Execution'}</h2>
                <p className="text-sm text-text-secondary">Lead: {selectedExecution.leadName || 'Unknown'}</p>
              </div>
              <button onClick={() => setSelectedExecution(null)} className="text-text-secondary hover:text-text-primary">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="flex items-center gap-2 mb-4">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${STATUS_COLORS[selectedExecution.status]}`}>
                <span className="material-symbols-outlined text-sm">{getStatusIcon(selectedExecution.status)}</span>
                {selectedExecution.status.charAt(0).toUpperCase() + selectedExecution.status.slice(1)}
              </span>
              <span className="text-xs bg-surface-container px-2 py-1 rounded-full text-text-secondary">
                ID: {selectedExecution.id.slice(0, 8)}
              </span>
            </div>

            {/* Step Executions */}
            {selectedExecution.stepExecutions && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-3">Step Executions</h3>
                <div className="space-y-2">
                  {selectedExecution.stepExecutions.map((stepExec) => (
                    <div
                      key={stepExec.id}
                      className={`flex items-center gap-3 p-3 rounded-lg ${
                        stepExec.status === 'completed' ? 'bg-green-500/5' :
                        stepExec.status === 'failed' ? 'bg-red-500/5' :
                        stepExec.status === 'running' ? 'bg-blue-500/5' :
                        'bg-surface-container/30'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        stepExec.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                        stepExec.status === 'failed' ? 'bg-red-500/20 text-red-400' :
                        stepExec.status === 'running' ? 'bg-blue-500/20 text-blue-400' :
                        'bg-surface-container text-text-secondary'
                      }`}>
                        <span className="material-symbols-outlined text-sm">
                          {stepExec.status === 'completed' ? 'check' :
                           stepExec.status === 'failed' ? 'error' :
                           stepExec.status === 'running' ? 'play_arrow' : 'schedule'}
                        </span>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-text-primary">Step {stepExec.id.slice(0, 8)}</span>
                          <span className="text-xs bg-surface-container px-2 py-0.5 rounded-full text-text-secondary">
                            {stepExec.status}
                          </span>
                        </div>
                        {stepExec.startedAt && (
                          <div className="text-xs text-text-secondary mt-1">
                            Started: {new Date(stepExec.startedAt).toLocaleTimeString()}
                          </div>
                        )}
                        {stepExec.completedAt && (
                          <div className="text-xs text-text-secondary">
                            Completed: {new Date(stepExec.completedAt).toLocaleTimeString()}
                          </div>
                        )}
                        {stepExec.error && (
                          <div className="text-xs text-red-400 mt-1 font-mono">
                            Error: {stepExec.error}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Logs */}
            {logs.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-3">Execution Logs</h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {logs.filter(l => l.executionId === selectedExecution.id).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 p-2 rounded bg-surface-container/30"
                    >
                      <span className={`text-xs px-2 py-0.5 rounded-full ${LEVEL_COLORS[log.level]}`}>
                        {log.level.toUpperCase()}
                      </span>
                      <div className="flex-1">
                        <p className="text-sm text-text-primary">{log.message}</p>
                        {log.data && (
                          <pre className="text-xs text-text-secondary mt-1 font-mono bg-black/20 p-2 rounded overflow-x-auto">
                            {log.data}
                          </pre>
                        )}
                        <p className="text-xs text-text-secondary mt-1">
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Error Message */}
            {selectedExecution.error && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                <h4 className="text-sm font-semibold text-red-400 mb-1">Error</h4>
                <p className="text-sm text-red-300 font-mono">{selectedExecution.error}</p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelectedExecution(null)}>
                Close
              </Button>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}