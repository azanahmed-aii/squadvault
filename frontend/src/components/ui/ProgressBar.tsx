interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  tone?: 'blue' | 'violet' | 'emerald' | 'amber';
}

const TONE_FILL = {
  blue: 'bg-blue-500',
  violet: 'bg-violet-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
};

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  tone = 'blue',
}: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div>
      {(label || valueLabel) && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-slate-400">{label}</span>
          <span className="font-mono font-medium text-slate-200">{valueLabel}</span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-vault-800 border border-vault-border">
        <div
          className={`h-full rounded-full transition-all duration-300 ${TONE_FILL[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
