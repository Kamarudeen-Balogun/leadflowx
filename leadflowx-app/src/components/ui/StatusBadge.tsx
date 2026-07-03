interface StatusBadgeProps {
  label: string;
  color: "green" | "purple" | "blue" | "red" | "gray" | "amber";
}

export function StatusBadge({ label, color }: StatusBadgeProps) {
  const colors = {
    green: "bg-tertiary/15 text-tertiary-light",
    purple: "bg-secondary/15 text-secondary-light",
    blue: "bg-primary/15 text-primary-light",
    red: "bg-red-500/15 text-red-300",
    gray: "bg-surface-container-highest text-text-secondary",
    amber: "bg-amber-500/15 text-amber-400",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${colors[color]}`}
    >
      {label}
    </span>
  );
}
