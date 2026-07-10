interface StatusBadgeProps {
  label: string;
  color: "green" | "purple" | "blue" | "red" | "gray" | "amber";
}

export function StatusBadge({ label, color }: StatusBadgeProps) {
  const colors = {
    green: "bg-success/15 text-success",
    purple: "bg-ai-purple/15 text-ai-purple-light",
    blue: "bg-primary/15 text-primary-light",
    red: "bg-error/15 text-error",
    gray: "bg-surface-container-highest text-text-secondary",
    amber: "bg-warning/15 text-warning",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${colors[color]}`}
    >
      {label}
    </span>
  );
}
