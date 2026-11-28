import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  ACADEMY_CATEGORIES,
  ACADEMY_GUIDES,
  AcademyCategory,
  AcademyGuide,
} from '../data/academyGuides';
import { useExperienceMode } from '../hooks/useExperienceMode';
import { NavRouteId } from '../types/squadvault';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';
import { ProgressBar } from '../components/ui/ProgressBar';

const STORAGE_KEY_COMPLETED = 'squadvault_academy_completed';

interface AcademyPageProps {
  onNavigate: (route: NavRouteId) => void;
}

export function AcademyPage({ onNavigate }: AcademyPageProps) {
  const { isAdvanced } = useExperienceMode();
  const [selectedCategory, setSelectedCategory] = useState<'All' | AcademyCategory>('All');
  const [search, setSearch] = useState('');
  const [selectedGuideId, setSelectedGuideId] = useState<string>(ACADEMY_GUIDES[0].id);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [quizChoice, setQuizChoice] = useState<Record<string, number>>({});
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_COMPLETED);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ACADEMY_GUIDES.filter((g) => {
      if (selectedCategory !== 'All' && g.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        (g.technicalTerm ?? '').toLowerCase().includes(q) ||
        g.whatIsIt.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, search]);

  const activeGuide: AcademyGuide =
    ACADEMY_GUIDES.find((g) => g.id === selectedGuideId) ?? ACADEMY_GUIDES[0];

  const toggleCompleted = (id: string) => {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY_COMPLETED, JSON.stringify(next));
      }
      return next;
    });
  };

  const isCompleted = completedIds.includes(activeGuide.id);
  const completionPct = Math.round((completedIds.length / ACADEMY_GUIDES.length) * 100);

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="SquadVault Academy" />

      {/* Progress & Search Banner */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-400" />
              <h2 className="text-base font-semibold text-slate-100">
                Learn Every Rule Step by Step
              </h2>
              <Badge tone={completedIds.length === ACADEMY_GUIDES.length ? 'emerald' : 'blue'}>
                {completedIds.length} / {ACADEMY_GUIDES.length} Completed
              </Badge>
            </div>
            <p className="text-xs text-slate-400">
              Plain-English guides with visual flows, real examples, and quick knowledge checks.
            </p>
          </div>
          <div className="w-full lg:w-72">
            <ProgressBar
              value={completedIds.length}
              max={ACADEMY_GUIDES.length}
              label="Academy Progress"
              valueLabel={`${completionPct}%`}
              tone={completionPct === 100 ? 'emerald' : 'blue'}
            />
          </div>
        </div>

        {/* Category Pills + Search */}
        <div className="mt-4 flex flex-col gap-3 border-t border-vault-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...ACADEMY_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-vault-950 text-slate-400 border border-vault-border hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guides (e.g. Guardian, Vote)..."
              aria-label="Search academy guides"
              className="w-full rounded-lg border border-vault-border bg-vault-950 pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </Card>

      {/* Main Split: Guide Index + Interactive Guide Viewer */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-2 max-h-[760px] overflow-y-auto pr-1">
          {filteredGuides.map((g) => {
            const done = completedIds.includes(g.id);
            const active = g.id === activeGuide.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGuideId(g.id);
                  setShowTechDetails(false);
                }}
                className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-blue-500/50 bg-blue-600/15 shadow-sm'
                    : 'border-vault-border bg-vault-900/70 hover:border-slate-700 hover:bg-vault-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {g.category} · {g.readTimeMin} min
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-slate-100">{g.title}</div>
                  </div>
                  {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                </div>
              </button>
            );
          })}
          {filteredGuides.length === 0 && (
            <Card className="p-5 text-center text-xs text-slate-400">
              No guides match "{search}".
            </Card>
          )}
        </div>

        {/* Right Interactive Guide Detail */}
        <div className="lg:col-span-8">
          <Card>
            <CardHeader
              title={activeGuide.title}
              subtitle={`${activeGuide.category} · ${activeGuide.readTimeMin} min read`}
              icon={<BookOpen className="h-4 w-4" />}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={isCompleted ? 'secondary' : 'primary'}
                    onClick={() => toggleCompleted(activeGuide.id)}
                    icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  >
                    {isCompleted ? 'Completed' : 'Mark Complete'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onNavigate(activeGuide.targetRoute)}
                    icon={<ArrowRight className="h-3.5 w-3.5" />}
                  >
                    {activeGuide.actionLabel}
                  </Button>
                </div>
              }
            />

            <div className="p-5 space-y-5 text-xs">
              {/* Visual Flow Diagram */}
              <div className="rounded-xl border border-vault-border bg-vault-950/70 p-4">
                <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Visual Flow
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeGuide.flowSteps.map((step, idx) => (
                    <div key={step} className="flex items-center gap-2">
                      <div className="flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-slate-100">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <span className="font-medium">{step}</span>
                      </div>
                      {idx < activeGuide.flowSteps.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 1 & 2: What & Why */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-vault-border bg-vault-950/50 p-4 space-y-1.5">
                  <div className="font-semibold text-blue-300">1. What is this feature?</div>
                  <p className="leading-relaxed text-slate-300">{activeGuide.whatIsIt}</p>
                </div>
                <div className="rounded-xl border border-vault-border bg-vault-950/50 p-4 space-y-1.5">
                  <div className="font-semibold text-violet-300">2. Why does SquadVault have it?</div>
                  <p className="leading-relaxed text-slate-300">{activeGuide.whyItExists}</p>
                </div>
              </div>

              {/* 3 & 4: When & How */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-vault-border bg-vault-950/50 p-4 space-y-1.5">
                  <div className="font-semibold text-emerald-300">3. When should I use it?</div>
                  <p className="leading-relaxed text-slate-300">{activeGuide.whenToUse}</p>
                </div>
                <div className="rounded-xl border border-vault-border bg-vault-950/50 p-4 space-y-1.5">
                  <div className="font-semibold text-slate-100">4. How do I use it?</div>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-300">
                    {activeGuide.howToUse.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* 5 & 6: What happens next & Risks */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-vault-border bg-vault-950/50 p-4 space-y-1.5">
                  <div className="font-semibold text-slate-100">5. What happens after I use it?</div>
                  <p className="leading-relaxed text-slate-300">{activeGuide.whatHappensNext}</p>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-4 space-y-1.5">
                  <div className="font-semibold text-amber-300">
                    6. Risks & Responsibilities
                  </div>
                  <p className="leading-relaxed text-slate-300">
                    {activeGuide.risksAndResponsibilities}
                  </p>
                </div>
              </div>

              {/* 7: Practical Example */}
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                  <Award className="h-3.5 w-3.5" />
                  7. Practical Example
                </div>
                <p className="leading-relaxed text-slate-200">{activeGuide.practicalExample}</p>
              </div>

              {/* Expandable Technical Term */}
              {activeGuide.technicalTerm && (
                <div className="rounded-xl border border-vault-border bg-vault-950/60">
                  <button
                    type="button"
                    onClick={() => setShowTechDetails((prev) => !prev)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-slate-300 hover:text-white"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      <HelpCircle className="h-3.5 w-3.5 text-violet-400" />
                      Technical / Smart Contract Reference
                    </span>
                    {showTechDetails || isAdvanced ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {(showTechDetails || isAdvanced) && (
                    <div className="border-t border-vault-border px-4 py-3 font-mono text-[11px] text-violet-200">
                      {activeGuide.technicalTerm}
                    </div>
                  )}
                </div>
              )}

              {/* Optional Knowledge-Check Quiz */}
              {activeGuide.quiz && (
                <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 p-4 space-y-3">
                  <div className="font-semibold text-blue-200">
                    Quick Knowledge Check: {activeGuide.quiz.question}
                  </div>
                  <div className="space-y-2">
                    {activeGuide.quiz.options.map((opt, idx) => {
                      const picked = quizChoice[activeGuide.id];
                      const isPicked = picked === idx;
                      const isCorrect = idx === activeGuide.quiz!.correctIndex;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setQuizChoice((prev) => ({ ...prev, [activeGuide.id]: idx }))
                          }
                          className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                            isPicked
                              ? isCorrect
                                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                              : 'border-vault-border bg-vault-950 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizChoice[activeGuide.id] !== undefined && (
                    <div className="text-[11px] text-slate-300">
                      {quizChoice[activeGuide.id] === activeGuide.quiz.correctIndex
                        ? 'Correct! '
                        : 'Not quite — '}
                      {activeGuide.quiz.explanation}
                    </div>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
