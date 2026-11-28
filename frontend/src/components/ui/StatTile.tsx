import React from 'react';
import { Card } from './Card';

interface StatTileProps {
  label: string;
  value: string;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'violet' | 'emerald' | 'amber' | 'slate';
}

const ACCENT_ICON: Record<NonNullable<StatTileProps['accent']>, string> = {
  blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  violet: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  slate: 'bg-slate-800 text-slate-300 border-slate-700',
};

export function StatTile({
  label,
  value,
  sublabel,
  icon,
  accent = 'blue',
}: StatTileProps) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-50">
            {value}
          </p>
          {sublabel && <p className="mt-1 text-xs text-slate-400">{sublabel}</p>}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${ACCENT_ICON[accent]}`}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}
