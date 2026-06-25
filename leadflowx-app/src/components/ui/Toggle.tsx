interface ToggleProps {
  enabled: boolean;
  onChange?: (enabled: boolean) => void;
  label?: string;
}

export function Toggle({ enabled, onChange, label }: ToggleProps) {
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer">
      <div className="relative">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={enabled}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        <div className="w-10 h-5 bg-surface-container-highest rounded-full peer-checked:bg-secondary transition-colors" />
        <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-5" />
      </div>
      {label && <span className="text-xs text-text-secondary">{label}</span>}
    </label>
  );
}
