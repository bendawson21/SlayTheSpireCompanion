import { Check, Dices, Flame, Skull, Sparkles, Sword } from 'lucide-react';
import type { CombatPhase } from '../../engine/types.ts';

interface TurnStepperBarProps {
  act?: 1 | 2 | 3;
  round: number;
  phase: CombatPhase;
}

const STEPS: { phase: CombatPhase; num: number; label: string; icon: React.ReactNode }[] = [
  { phase: 'AWAIT_DIE_ROLL', num: 1, label: 'Roll Die', icon: <Dices className="w-3.5 h-3.5" /> },
  { phase: 'START_OF_TURN_TRIGGERS', num: 2, label: 'Die & Start Effects', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { phase: 'PLAYER_PLAY', num: 3, label: 'Play Cards', icon: <Sword className="w-3.5 h-3.5" /> },
  { phase: 'END_OF_TURN', num: 4, label: 'End of Turn', icon: <Flame className="w-3.5 h-3.5" /> },
  { phase: 'ENEMY_TURN', num: 5, label: 'Monster Attacks', icon: <Skull className="w-3.5 h-3.5" /> },
];

export function TurnStepperBar({ act = 1, round, phase }: TurnStepperBarProps) {
  const activeIdx = STEPS.findIndex((s) => s.phase === phase);
  const actRoman = act === 1 ? 'I' : act === 2 ? 'II' : 'III';

  return (
    <div className="shrink-0 border-b border-slate-800 bg-slate-900/90 px-3 py-2">
      <div className="flex items-center gap-1.5 overflow-x-auto">
        <span className="shrink-0 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs font-extrabold text-slate-300">
          Act {actRoman}
        </span>
        <span className="shrink-0 rounded-lg bg-slate-950 border border-amber-500/40 px-2.5 py-1 text-xs font-extrabold text-amber-300 mr-1">
          Round {round}
        </span>

        {STEPS.map((step, idx) => {
          const isCurrent = idx === activeIdx;
          const isDone = activeIdx > idx || phase === 'VICTORY';

          return (
            <div key={step.phase} className="flex items-center gap-1.5 shrink-0">
              <div
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold border transition-all ${
                  isCurrent
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                    : isDone
                      ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/35'
                      : 'bg-slate-950/60 text-slate-500 border-slate-800'
                }`}
              >
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black ${
                    isCurrent
                      ? 'bg-amber-400 text-slate-950'
                      : isDone
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {isDone ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : step.num}
                </span>
                {step.icon}
                <span>{step.label}</span>
              </div>
              {idx < STEPS.length - 1 && (
                <span className={`text-xs font-bold ${isDone ? 'text-emerald-500/60' : 'text-slate-700'}`}>
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
