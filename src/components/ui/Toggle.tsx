interface ToggleProps {
  enabled: boolean;
  onChange?: (enabled: boolean) => void;
  label?: string;
  loading?: boolean;
  initializing?: boolean;
}

export function Toggle({ enabled, onChange, label, loading, initializing }: ToggleProps) {
  const isDisabled = loading || initializing;
  
  return (
    <label className={`inline-flex items-center gap-2 ${isDisabled ? 'cursor-wait' : 'cursor-pointer'}`}>
      <div className="relative">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={enabled}
          onChange={(e) => !isDisabled && onChange?.(e.target.checked)}
          disabled={isDisabled}
        />
        <div className={`w-10 h-5 rounded-full transition-colors ${
          loading ? 'bg-surface-container-highest' :
          initializing ? 'bg-warning/50 animate-pulse' :
          enabled ? 'bg-secondary' : 'bg-surface-container-highest'
        }`} />
        <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-all ${
          loading ? 'left-1/2 -translate-x-1/2 bg-text-secondary' :
          enabled ? 'translate-x-5 bg-white' : 'bg-white'
        } ${loading ? 'animate-spin' : ''}`}>
          {loading && (
            <span className="material-symbols-outlined text-[10px] text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">progress_activity</span>
          )}
        </div>
        {initializing && (
          <div className="absolute inset-0 rounded-full overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
          </div>
        )}
      </div>
      {label && <span className="text-xs text-text-secondary">{label}</span>}
      {initializing && <span className="text-[10px] text-warning animate-pulse">Initializing...</span>}
    </label>
  );
}
