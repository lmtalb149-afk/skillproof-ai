interface DemoBadgeProps {
  isDemo?: boolean;
  className?: string;
}

export function DemoBadge({ isDemo, className = '' }: DemoBadgeProps) {
  if (!isDemo) return null;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[11px] font-bold whitespace-nowrap shrink-0 ${className}`}
    >
      تجريبية | Demo
    </span>
  );
}
