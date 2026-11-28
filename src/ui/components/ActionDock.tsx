import { Flame, Search, Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { useState } from 'react';
import { IRONCLAD_CARDS, SILENT_CARDS } from '../../data/index.ts';
import { calculateHitDamage } from '../../engine/math.ts';
import type { ActivePowerId, CardDefinition, EnemyInstance, PlayerState } from '../../engine/types.ts';

interface ActionDockProps {
  players: PlayerState[];
  activePlayer: PlayerState;
  selectedEnemy: EnemyInstance | null;
  selectedRow: number;
  onSelectPlayer: (playerId: string) => void;
  onSelectRow: (row: number) => void;
  onPlayCard: (card: CardDefinition, upgraded: boolean, xValue?: number, ignoreCost?: boolean) => void;
  onQuickAttack: (baseDamage: number, hits: number, isAoe: boolean, strengthMultiplier?: number) => void;
  onQuickBlock: (amount: number) => void;
  onQuickEnemyToken: (stat: 'vulnerable' | 'weak' | 'poison', delta: number) => void;
  onQuickPlayerToken: (stat: 'energy' | 'strength' | 'shivs', delta: number) => void;
  onTogglePower: (powerId: ActivePowerId) => void;
  onOpenEndTurn: () => void;
}

const QUICK_POWERS_BY_CHAR: Record<
  'ironclad' | 'silent',
  { id: ActivePowerId; label: string; timing: 'Now' | 'End Turn' | 'Next Turn' }[]
> = {
  ironclad: [
    { id: 'barricade', label: 'Barricade', timing: 'Now' },
    { id: 'metallicize', label: 'Metallicize', timing: 'End Turn' },
    { id: 'feel_no_pain', label: 'Feel No Pain', timing: 'Now' },
    { id: 'flame_barrier_turn', label: 'Flame Barrier', timing: 'Now' },
    { id: 'combust', label: 'Combust', timing: 'End Turn' },
    { id: 'demon_form', label: 'Demon Form', timing: 'Next Turn' },
    { id: 'berserk', label: 'Berserk', timing: 'Next Turn' },
    { id: 'rage_turn', label: 'Rage', timing: 'Now' },
  ],
  silent: [
    { id: 'accuracy', label: 'Accuracy (+Shiv)', timing: 'Now' },
    { id: 'noxious_fumes', label: 'Noxious Fumes', timing: 'Next Turn' },
    { id: 'infinite_blades', label: 'Infinite Blades', timing: 'Next Turn' },
    { id: 'footwork', label: 'Footwork (+🛡)', timing: 'Now' },
    { id: 'envenom', label: 'Envenom', timing: 'Now' },
    { id: 'blur_turn', label: 'Blur (Keep 🛡)', timing: 'Now' },
    { id: 'tools_of_trade', label: 'Tools of Trade', timing: 'Next Turn' },
  ],
};

export function ActionDock({
  players,
  activePlayer,
  selectedEnemy,
  selectedRow,
  onSelectPlayer,
  onSelectRow,
  onPlayCard,
  onQuickAttack,
  onQuickBlock,
  onQuickEnemyToken,
  onQuickPlayerToken,
  onTogglePower,
  onOpenEndTurn,
}: ActionDockProps) {
  const [quickDmg, setQuickDmg] = useState(1);
  const [quickHits, setQuickHits] = useState(1);
  const [quickAoe, setQuickAoe] = useState(false);
  const [heavyBladeMult, setHeavyBladeMult] = useState(false);
  const [cardQuery, setCardQuery] = useState('');
  const [pendingXCard, setPendingXCard] = useState<{ card: CardDefinition; upgraded: boolean } | null>(null);

  const strengthMultiplier = heavyBladeMult ? 3 : 1;

  // Live calculated damage preview (Strength -> Weak/Vuln cancellation or 2x/-1)
  const calcPreview = selectedEnemy
    ? calculateHitDamage({
        baseDamage: quickDmg,
        hits: quickHits,
        attackerStrength: activePlayer.strength,
        strengthMultiplier,
        attackerWeak: activePlayer.weak,
        targetVulnerable: selectedEnemy.vulnerable,
      })
    : null;

  const charCards =
    activePlayer.character === 'ironclad'
      ? Object.values(IRONCLAD_CARDS)
      : Object.values(SILENT_CARDS);

  const searchMatches =
    cardQuery.trim().length >= 2
      ? charCards
          .filter((c) => c.name.toLowerCase().includes(cardQuery.trim().toLowerCase()))
          .slice(0, 6)
      : [];

  const quickPowers =
    activePlayer.character === 'silent'
      ? QUICK_POWERS_BY_CHAR.silent
      : QUICK_POWERS_BY_CHAR.ironclad;

  const handleCardQuickPlay = (card: CardDefinition, upgraded: boolean) => {
    const side = upgraded && card.upgraded ? card.upgraded : card.base;
    if (side.unplayable || side.cost === null) return;
    if (side.cost === 'X') {
      setPendingXCard({ card, upgraded });
      setCardQuery('');
      return;
    }
    onPlayCard(card, upgraded, undefined, false);
    setCardQuery('');
  };

  return (
    <div className="shrink-0 border-t border-slate-800 bg-slate-950/95 backdrop-blur-md px-3 py-2.5 shadow-[0_-8px_30px_rgba(0,0,0,0.45)] space-y-2">
      {/* Top Strip: Active Player + Energy Spend + Optional Instant Card Lookup + End Turn */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {players.map((p) => {
            const active = p.id === activePlayer.id;
            const isIc = p.character === 'ironclad';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 flex items-center gap-1.5 ${
                  active
                    ? isIc
                      ? 'bg-rose-600 text-white border-rose-400'
                      : 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                <span>{p.name}</span>
                <span className="inline-flex items-center gap-0.5 bg-black/30 px-1.5 py-0.5 rounded-md text-amber-300 tabular-nums">
                  <Zap className="w-3 h-3" /> {p.energy}
                </span>
              </button>
            );
          })}

          {/* Fast Energy Spend for Physical Cards Played on Table */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl px-2 py-1 text-[11px]">
            <span className="text-slate-400 font-semibold mr-0.5">Energy:</span>
            {([-1, -2, -3] as const).map((delta) => (
              <button
                key={delta}
                type="button"
                disabled={activePlayer.energy < Math.abs(delta)}
                onClick={() => onQuickPlayerToken('energy', delta)}
                className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-amber-500/25 disabled:opacity-35 text-amber-300 font-bold active:scale-95"
              >
                {delta}⚡
              </button>
            ))}
            <button
              type="button"
              onClick={() => onQuickPlayerToken('energy', 1)}
              className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-emerald-500/25 text-emerald-300 font-bold active:scale-95"
            >
              +1⚡
            </button>
          </div>

          {/* Optional Instant Card Lookup (Zero Deck Maintenance!) */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={cardQuery}
              onChange={(e) => setCardQuery(e.target.value)}
              placeholder={`Quick-play ${activePlayer.name} card...`}
              className="w-48 sm:w-56 rounded-xl bg-slate-900 border border-slate-700 pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
            {searchMatches.length > 0 && (
              <div className="absolute bottom-full left-0 mb-1.5 w-72 rounded-xl border border-slate-700 bg-slate-900 shadow-2xl p-1.5 z-40 space-y-1">
                {searchMatches.map((card) => (
                  <div
                    key={card.id}
                    className="rounded-lg bg-slate-950/80 border border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {card.name}{' '}
                        <span className="text-amber-300 font-semibold">
                          ({card.base.cost === null ? '—' : `${card.base.cost}⚡`})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{card.base.text}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCardQuickPlay(card, false)}
                        className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-[10px] font-black text-slate-950"
                      >
                        Play
                      </button>
                      {card.upgraded && (
                        <button
                          type="button"
                          onClick={() => handleCardQuickPlay(card, true)}
                          className="px-1.5 py-1 rounded bg-emerald-600/40 hover:bg-emerald-600/60 text-[10px] font-extrabold text-emerald-200"
                        >
                          +
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Step 3 -> Step 4 CTA */}
        <button
          type="button"
          onClick={onOpenEndTurn}
          className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-900/30 transition active:scale-95 flex items-center gap-1.5"
        >
          <Flame className="w-4 h-4" />
          Done Playing → Step 4: End of Turn
        </button>
      </div>

      {/* X-Cost Prompt Bar (when quick-playing an X-cost card like Whirlwind/Skewer/Malaise) */}
      {pendingXCard && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/15 border border-amber-400/50 px-3 py-2 text-xs">
          <span className="font-bold text-amber-200">
            Choose Energy (X) for {pendingXCard.card.name}
            {pendingXCard.upgraded ? '+' : ''}:
          </span>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: activePlayer.energy + 1 }).map((_, x) => (
              <button
                key={x}
                type="button"
                onClick={() => {
                  onPlayCard(pendingXCard.card, pendingXCard.upgraded, x, false);
                  setPendingXCard(null);
                }}
                className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
              >
                {x}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPendingXCard(null)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main Tabletop Action Pad: Attack Calculator (Left) + Block & Tokens (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
        {/* Attack / Hit Calculator */}
        <div className="lg:col-span-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-3 py-2 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-300">
            Attack Math
          </span>

          {/* Base Damage */}
          <div className="flex items-center bg-slate-950 border border-slate-700 rounded-lg text-xs">
            <span className="px-2 text-[10px] text-slate-400">Dmg</span>
            <button
              type="button"
              onClick={() => setQuickDmg((d) => Math.max(1, d - 1))}
              className="w-7 h-7 text-slate-200 hover:bg-slate-800 font-bold"
            >
              -
            </button>
            <span className="w-6 text-center font-black text-rose-300 tabular-nums">{quickDmg}</span>
            <button
              type="button"
              onClick={() => setQuickDmg((d) => Math.min(20, d + 1))}
              className="w-7 h-7 text-slate-200 hover:bg-slate-800 font-bold rounded-r-lg"
            >
              +
            </button>
          </div>

          {/* Hits */}
          <div className="flex items-center bg-slate-950 border border-slate-700 rounded-lg text-xs">
            <span className="px-2 text-[10px] text-slate-400">Hits</span>
            <button
              type="button"
              onClick={() => setQuickHits((h) => Math.max(1, h - 1))}
              className="w-7 h-7 text-slate-200 hover:bg-slate-800 font-bold"
            >
              -
            </button>
            <span className="w-6 text-center font-black text-amber-300 tabular-nums">{quickHits}</span>
            <button
              type="button"
              onClick={() => setQuickHits((h) => Math.min(10, h + 1))}
              className="w-7 h-7 text-slate-200 hover:bg-slate-800 font-bold rounded-r-lg"
            >
              +
            </button>
          </div>

          {/* AoE & Row Toggle */}
          <button
            type="button"
            onClick={() => setQuickAoe((a) => !a)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              quickAoe
                ? 'bg-orange-500/25 text-orange-200 border-orange-400'
                : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            AoE {quickAoe ? `(R${selectedRow + 1})` : ''}
          </button>

          {quickAoe && players.length > 1 && (
            <div className="flex items-center gap-1">
              {players.map((p) => (
                <button
                  key={`aoe_r_${p.row}`}
                  type="button"
                  onClick={() => onSelectRow(p.row)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                    selectedRow === p.row
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 text-slate-400 border-slate-700'
                  }`}
                >
                  R{p.row + 1}
                </button>
              ))}
            </div>
          )}

          {activePlayer.character === 'ironclad' && activePlayer.strength > 0 && (
            <button
              type="button"
              onClick={() => setHeavyBladeMult((v) => !v)}
              title="Heavy Blade: Strength adds +3 instead of +1"
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                heavyBladeMult
                  ? 'bg-amber-500/25 text-amber-200 border-amber-400'
                  : 'bg-slate-950 text-slate-400 border-slate-700'
              }`}
            >
              STR×3
            </button>
          )}

          <button
            type="button"
            disabled={!quickAoe && !selectedEnemy}
            onClick={() => onQuickAttack(quickDmg, quickHits, quickAoe, strengthMultiplier)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 px-3.5 py-1.5 text-xs font-black text-white shadow active:scale-95"
          >
            <Sword className="w-3.5 h-3.5" />
            {quickAoe
              ? `Deal AoE (R${selectedRow + 1})`
              : calcPreview
                ? `Deal ${calcPreview.totalDamage}⚔${
                    calcPreview.weakAndVulnerableCancelled
                      ? ' (Cancel)'
                      : calcPreview.vulnerableApplied
                        ? ' (2×)'
                        : calcPreview.weakApplied
                          ? ' (-1)'
                          : ''
                  }`
                : 'Deal Hit'}
          </button>
        </div>

        {/* Block & Status Tokens */}
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-300 mr-0.5">
            Block
          </span>
          {[1, 2, 3, 4].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => onQuickBlock(b)}
              className="inline-flex items-center gap-0.5 rounded-lg bg-sky-600/25 hover:bg-sky-600/45 border border-sky-500/40 px-2 py-1 text-xs font-bold text-sky-200 active:scale-95"
            >
              <Shield className="w-3 h-3" />+{b}
            </button>
          ))}

          <div className="h-5 w-px bg-slate-800 mx-0.5" />

          <button
            type="button"
            disabled={!selectedEnemy}
            onClick={() => onQuickEnemyToken('vulnerable', 1)}
            className="rounded-lg bg-pink-500/20 hover:bg-pink-500/35 disabled:opacity-40 border border-pink-500/40 px-2 py-1 text-xs font-bold text-pink-200 active:scale-95"
          >
            +1 Vuln
          </button>
          <button
            type="button"
            disabled={!selectedEnemy}
            onClick={() => onQuickEnemyToken('weak', 1)}
            className="rounded-lg bg-teal-500/20 hover:bg-teal-500/35 disabled:opacity-40 border border-teal-500/40 px-2 py-1 text-xs font-bold text-teal-200 active:scale-95"
          >
            +1 Weak
          </button>
          <button
            type="button"
            disabled={!selectedEnemy}
            onClick={() => onQuickEnemyToken('poison', 1)}
            className="rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-500/40 px-2 py-1 text-xs font-bold text-emerald-200 active:scale-95"
          >
            +1 Poison
          </button>
          <button
            type="button"
            onClick={() => onQuickPlayerToken('strength', 1)}
            className="rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 px-2 py-1 text-xs font-bold text-amber-200 active:scale-95"
          >
            +1 STR
          </button>
          {activePlayer.character === 'silent' && (
            <button
              type="button"
              onClick={() => onQuickPlayerToken('shivs', 1)}
              className="rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/40 px-2 py-1 text-xs font-bold text-emerald-100 active:scale-95"
            >
              +1 Shiv
            </button>
          )}
        </div>
      </div>

      {/* Compact Active Powers Toggle Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 shrink-0 inline-flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-400" /> Powers in Play:
        </span>
        {quickPowers.map((pw) => {
          const stacks = activePlayer.powers[pw.id] ?? 0;
          return (
            <button
              key={pw.id}
              type="button"
              onClick={() => onTogglePower(pw.id)}
              title={`Tap to toggle active power (${pw.timing === 'Next Turn' ? 'First triggers at Start of NEXT Round' : pw.timing === 'End Turn' ? 'Triggers at End of THIS Turn' : 'Active immediately'})`}
              className={`shrink-0 px-2 py-0.5 rounded-lg text-[11px] font-bold border transition active:scale-95 inline-flex items-center gap-1 ${
                stacks > 0
                  ? 'bg-indigo-500/30 text-indigo-100 border-indigo-400'
                  : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <span>{pw.label}</span>
              <span
                className={`text-[9px] px-1 rounded ${
                  pw.timing === 'Next Turn'
                    ? 'bg-amber-500/20 text-amber-300'
                    : pw.timing === 'End Turn'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-sky-500/20 text-sky-300'
                }`}
              >
                {pw.timing}
              </span>
              {stacks > 0 && <span>✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
