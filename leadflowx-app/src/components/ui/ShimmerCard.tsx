interface ShimmerCardProps {
  className?: string;
  lines?: number;
  height?: string;
}

export function ShimmerCard({ className = "", lines = 3, height = "h-4" }: ShimmerCardProps) {
  return (
    <div className={`glass-card rounded-xl p-5 ${className}`}>
      <div className="flex items-center gap-2 mb-4">
        <div className="w-5 h-5 rounded bg-surface-container-highest animate-skeleton" />
        <div className="h-5 w-32 rounded bg-surface-container-highest animate-skeleton" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: lines }).map((_, i) => (
          <div key={i} className={`${height} rounded bg-surface-container-highest animate-skeleton`} style={{ width: `${100 - (i * 15)}%`, animationDelay: `${i * 0.1}s` }} />
        ))}
      </div>
    </div>
  );
}

export function ShimmerRow() {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="w-8 h-8 rounded-full bg-surface-container-highest animate-skeleton" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-1/3 rounded bg-surface-container-highest animate-skeleton" style={{ animationDelay: "0.1s" }} />
        <div className="h-3 w-1/4 rounded bg-surface-container-highest animate-skeleton" style={{ animationDelay: "0.2s" }} />
      </div>
      <div className="h-6 w-16 rounded bg-surface-container-highest animate-skeleton" style={{ animationDelay: "0.3s" }} />
    </div>
  );
}

export function ShimmerStat() {
  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 rounded-lg bg-surface-container-highest animate-skeleton" />
        <div className="h-4 w-12 rounded bg-surface-container-highest animate-skeleton" style={{ animationDelay: "0.1s" }} />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-20 rounded bg-surface-container-highest animate-skeleton" style={{ animationDelay: "0.2s" }} />
        <div className="h-8 w-16 rounded bg-surface-container-highest animate-skeleton" style={{ animationDelay: "0.3s" }} />
      </div>
    </div>
  );
}
