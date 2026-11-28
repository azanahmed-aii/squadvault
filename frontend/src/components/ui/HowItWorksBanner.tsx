import { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { useExperienceMode } from '../../hooks/useExperienceMode';

interface HowItWorksBannerProps {
  title: string;
  summary: string;
  bullets: string[];
  technicalNote?: string;
}

export function HowItWorksBanner({
  title,
  summary,
  bullets,
  technicalNote,
}: HowItWorksBannerProps) {
  const { isBeginner, isAdvanced } = useExperienceMode();
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-blue-500/25 bg-blue-950/20 text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-blue-950/30"
      >
        <div className="flex items-center gap-2.5">
          <HelpCircle className="h-4 w-4 shrink-0 text-blue-400" />
          <span className="font-semibold text-blue-200">How does this work?</span>
          <span className="hidden text-slate-300 sm:inline">· {title}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-300">
          {open ? 'Hide' : isBeginner ? 'Learn in 30 sec' : 'Expand'}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-blue-500/20 px-4 py-3.5 space-y-2.5 text-slate-300">
          <p className="leading-relaxed text-slate-200">{summary}</p>
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-300">
            {bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          {technicalNote && isAdvanced && (
            <div className="rounded-lg border border-vault-border bg-vault-950/70 px-3 py-2 font-mono text-[11px] text-violet-200">
              Contract note: {technicalNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
