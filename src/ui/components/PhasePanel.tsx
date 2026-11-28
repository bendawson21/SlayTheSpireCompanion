import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  FastForward,
  Flame,
  Skull,
  Sparkles,
} from 'lucide-react';
import { FULL_CATALOG } from '../../data/index.ts';
import {
  getEnemyCurrentAction,
  getEnemyExecutionOrder,
  getNextUnresolvedEnemy,
  getTriggeredDieRelics,
  previewEndOfTurn,
  previewEnemyTurn,
} from '../../engine/combat.ts';
import type { ActivePowerId, CardDefinition, CombatState, DieFace, EnemyInstance, PlayerState } from '../../engine/types.ts';
import { ActionDock } from './ActionDock.tsx';

interface PhasePanelProps {
  state: CombatState;
  activePlayer: PlayerState;
  selectedEnemy: EnemyInstance | null;
  selectedRow: number;
  onRollDie: (face: DieFace) => void;
  onRollRandomDie: () => void;
  onApplyStartTriggers: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectRow: (row: number) => void;
  onPlayCard: (card: CardDefinition, upgraded: boolean, xValue?: number, ignoreCost?: boolean) => void;
  onQuickAttack: (baseDamage: number, hits: number, isAoe: boolean, strengthMultiplier?: number) => void;
  onQuickBlock: (amount: number) => void;
  onQuickEnemyToken: (stat: 'vulnerable' | 'weak' | 'poison', delta: number) => void;
  onQuickPlayerToken: (stat: 'energy' | 'strength' | 'shivs', delta: number) => void;
  onTogglePower: (powerId: ActivePowerId) => void;
  onAdjustPlayerBurns: (playerId: string, delta: number) => void;
  onEnterEndOfTurn: () => void;
  onBackToPlay: () => void;
  onResolveEndOfTurn: () => void;
  onResolveNextEnemy: () => void;
  onResolveAllEnemies: () => void;
}

export function PhasePanel({
  state,
  activePlayer,
  selectedEnemy,
  selectedRow,
  onRollDie,
  onRollRandomDie,
  onApplyStartTriggers,
  onSelectPlayer,
  onSelectRow,
  onPlayCard,
  onQuickAttack,
  onQuickBlock,
  onQuickEnemyToken,
  onQuickPlayerToken,
  onTogglePower,
  onAdjustPlayerBurns,
  onEnterEndOfTurn,
  onBackToPlay,
  onResolveEndOfTurn,
  onResolveNextEnemy,
  onResolveAllEnemies,
}: PhasePanelProps) {
  // =========================================================================
  // STEP 1: ROLL THE DIE
  // =========================================================================
  if (state.phase === 'AWAIT_DIE_ROLL') {
    return (
      <div className="shrink-0 border-t border-amber-500/40 bg-slate-950/95 px-4 py-3.5 shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Dices className="w-4 h-4" /> Step 1 of 5 • Start of Round {state.round}: Roll the Die
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              ✓ Energy reset to 3 &amp; Block reset to 0. Draw <strong>5 cards</strong> on the table, then tap the die face you rolled (or roll digitally):
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRollRandomDie}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-3.5 py-2 text-sm font-black text-slate-950 shadow-lg active:scale-95 shrink-0"
            >
              <Dices className="w-4 h-4" /> Roll 1d6
            </button>
            <div className="h-7 w-px bg-slate-800 mx-0.5 shrink-0" />
            {([1, 2, 3, 4, 5, 6] as const).map((face) => (
              <button
                key={face}
                type="button"
                onClick={() => onRollDie(face)}
                className="w-10 h-10 rounded-xl border-2 border-slate-700 bg-slate-900 hover:border-amber-400 hover:bg-amber-500/20 text-base font-black text-white transition active:scale-95 shrink-0"
              >
                {face}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 2: APPLY DIE & START-OF-TURN EFFECTS (MONSTERS + PLAYERS)
  // =========================================================================
  if (state.phase === 'START_OF_TURN_TRIGGERS') {
    const die = state.dieRoll!;
    const dieRelics = getTriggeredDieRelics(state, die, FULL_CATALOG);

    const playerTriggers: string[] = [];
    for (const p of state.players) {
      if (state.round === 1 && p.character === 'silent') {
        playerTriggers.push(`${p.name} (Ring of the Snake): Draw 2 extra cards on Turn 1`);
      }
      for (const rid of p.relicIds) {
        const relic = FULL_CATALOG.relics[rid];
        if (!relic) continue;
        if (relic.trigger === 'start_of_combat' && state.round === 1) {
          playerTriggers.push(`${p.name} (${relic.name}): ${relic.text}`);
        } else if (relic.trigger === 'start_of_turn') {
          playerTriggers.push(`${p.name} (${relic.name}): ${relic.text}`);
        }
      }
      if (p.powers.demon_form) {
        playerTriggers.push(`${p.name} (Demon Form): +${p.powers.demon_form} Strength`);
      }
      if (p.powers.infinite_blades) {
        playerTriggers.push(`${p.name} (Infinite Blades): +${p.powers.infinite_blades} Shiv`);
      }
      if (p.powers.noxious_fumes) {
        playerTriggers.push(`${p.name} (Noxious Fumes): +${p.powers.noxious_fumes} Poison to Row ${p.row + 1}`);
      }
    }
    for (const dr of dieRelics) {
      const targetHint =
        dr.relic.id === 'pen_nib' || dr.relic.id === 'red_mask'
          ? ` → targeting ${selectedEnemy?.name ?? 'first enemy'} (tap enemy above to change)`
          : '';
      playerTriggers.push(`🎲 ${dr.playerName} (${dr.relic.name}): ${dr.relic.text}${targetHint}`);
    }

    const monsterIntents = getEnemyExecutionOrder(state.enemies).map((enemy) => {
      const def = FULL_CATALOG.enemies[enemy.defId];
      const action = def ? getEnemyCurrentAction(enemy, def, die) : null;
      const isDieDriven = def?.behavior.kind === 'die';
      return {
        id: enemy.instanceId,
        name: enemy.name,
        isDieDriven,
        label: action?.label ?? '—',
        pendingMode: enemy.pendingModeId,
      };
    });

    return (
      <div className="shrink-0 border-t border-amber-500/40 bg-slate-950/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
        <div className="max-w-6xl mx-auto space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Step 2 of 5 • Die {die} Rolled — Check &amp; Apply Triggers
              </span>
              <div className="flex items-center gap-1 text-[11px] text-slate-400 bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5">
                <span>Reroll / Change Die:</span>
                {([1, 2, 3, 4, 5, 6] as const).map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => onRollDie(face)}
                    className={`w-6 h-6 rounded font-extrabold text-xs ${
                      face === die
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {face}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onApplyStartTriggers}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-lg active:scale-95"
            >
              Apply Triggers &amp; Enter Card Play <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {/* Player & Relic Triggers */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-3 py-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 mb-1">
                Your Relics &amp; Start-of-Turn Effects
              </div>
              {playerTriggers.length === 0 ? (
                <p className="text-xs text-slate-400">No player relics or powers trigger on Die {die}.</p>
              ) : (
                <ul className="space-y-1">
                  {playerTriggers.map((t, i) => (
                    <li key={i} className="text-xs text-amber-100 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Monster Intents for this Die Roll */}
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 px-3 py-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-300 mb-1">
                Monster Intents Locked for Round {state.round}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {monsterIntents.map((m) => (
                  <span
                    key={m.id}
                    className={`text-xs px-2 py-1 rounded-lg border ${
                      m.isDieDriven
                        ? 'bg-rose-500/20 text-rose-100 border-rose-400/50 font-semibold'
                        : 'bg-slate-900/80 text-slate-300 border-slate-700'
                    }`}
                  >
                    {m.isDieDriven ? `🎲 ` : ''}
                    <strong>{m.name}:</strong> {m.label}
                    {m.pendingMode ? ` (→ ${m.pendingMode} mode!)` : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 3: PLAY CARDS & ACTIONS
  // =========================================================================
  if (state.phase === 'PLAYER_PLAY') {
    return (
      <ActionDock
        players={state.players}
        activePlayer={activePlayer}
        selectedEnemy={selectedEnemy}
        selectedRow={selectedRow}
        onSelectPlayer={onSelectPlayer}
        onSelectRow={onSelectRow}
        onPlayCard={onPlayCard}
        onQuickAttack={onQuickAttack}
        onQuickBlock={onQuickBlock}
        onQuickEnemyToken={onQuickEnemyToken}
        onQuickPlayerToken={onQuickPlayerToken}
        onTogglePower={onTogglePower}
        onOpenEndTurn={onEnterEndOfTurn}
      />
    );
  }

  // =========================================================================
  // STEP 4: END OF TURN RESOLVE (Poison, Burn, Metallicize, Orichalcum)
  // =========================================================================
  if (state.phase === 'END_OF_TURN') {
    const eotItems = previewEndOfTurn(state, FULL_CATALOG);
    const hasTempStr = state.players.some((p) => p.tempStrengthLoss > 0);

    return (
      <div className="shrink-0 border-t border-emerald-500/40 bg-slate-950/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
        <div className="max-w-6xl mx-auto space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Flame className="w-4 h-4" /> Step 4 of 5 • End of Player Turn Resolve (BEFORE Monsters Attack)
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Poison deals HP loss now (enemies killed by Poison won&apos;t attack!). Discard remaining hand &amp; Exhaust Ethereal cards on the table.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackToPlay}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Play Cards
              </button>
              <button
                type="button"
                onClick={onResolveEndOfTurn}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-lg active:scale-95"
              >
                Resolve End of Turn → Step 5: Monsters <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
            <div className="md:col-span-8 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-3 py-2">
              {eotItems.length === 0 && !hasTempStr ? (
                <p className="text-xs text-slate-300">
                  No Poison, Burn, or End-of-Turn triggers active — ready to proceed to Monster Attacks.
                </p>
              ) : (
                <ul className="space-y-1">
                  {eotItems.map((item, idx) => (
                    <li key={idx} className="text-xs text-emerald-100 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item.summary}</span>
                    </li>
                  ))}
                  {state.players
                    .filter((p) => p.tempStrengthLoss > 0)
                    .map((p) => (
                      <li key={p.id} className="text-xs text-amber-200 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          {p.name} loses {p.tempStrengthLoss} temporary Strength (Flex)
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            {/* Quick Burns-in-Hand Check right before End of Turn resolves */}
            <div className="md:col-span-4 rounded-xl border border-orange-500/30 bg-orange-950/20 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-orange-300">Burns in hand?</span>
              <div className="flex items-center gap-2">
                {state.players.map((p) => (
                  <div key={p.id} className="flex items-center gap-1 text-xs">
                    <span className="text-slate-300">{p.name.slice(0, 4)}:</span>
                    <button
                      type="button"
                      onClick={() => onAdjustPlayerBurns(p.id, -1)}
                      className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold"
                    >
                      -
                    </button>
                    <span className="font-bold text-orange-200 tabular-nums w-3 text-center">
                      {p.burnsInHand}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdjustPlayerBurns(p.id, 1)}
                      className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold"
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 5: MONSTER ATTACK RESOLVE (One-by-one OR All Remaining)
  // =========================================================================
  if (state.phase === 'ENEMY_TURN') {
    const resolvedSet = new Set(state.resolvedEnemyIds ?? []);
    const allPreviews = previewEnemyTurn(state, FULL_CATALOG);
    const nextEnemy = getNextUnresolvedEnemy(state);
    const remainingCount = allPreviews.filter((p) => !resolvedSet.has(p.enemyId)).length;

    return (
      <div className="shrink-0 border-t border-rose-500/50 bg-slate-950/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
        <div className="max-w-6xl mx-auto space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                <Skull className="w-4 h-4" /> Step 5 of 5 • Monster Attack Resolve (Row 1 → Row 2 → Boss)
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Step through each monster one-by-one or resolve all remaining monsters to slide Cube tracks &amp; start Round {state.round + 1}.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {nextEnemy && (
                <button
                  type="button"
                  onClick={onResolveNextEnemy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-lg active:scale-95"
                >
                  Resolve {nextEnemy.name} <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onResolveAllEnemies}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-lg active:scale-95"
              >
                <FastForward className="w-4 h-4" />
                {remainingCount <= 1
                  ? `Finish & Start Round ${state.round + 1}`
                  : `Resolve All (${remainingCount}) → Round ${state.round + 1}`}
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {allPreviews.map((ep) => {
              const done = resolvedSet.has(ep.enemyId);
              const actingNow = nextEnemy?.instanceId === ep.enemyId;
              return (
                <div
                  key={ep.enemyId}
                  className={`shrink-0 min-w-56 rounded-xl border px-3 py-2 text-xs transition ${
                    actingNow
                      ? 'border-rose-400 bg-rose-950/50 ring-1 ring-rose-400/50'
                      : done
                        ? 'border-emerald-500/30 bg-emerald-950/20 opacity-60'
                        : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className={actingNow ? 'text-rose-200' : done ? 'text-emerald-300' : 'text-white'}>
                      {ep.enemyName}
                    </span>
                    {actingNow && (
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-rose-500 text-white font-black">
                        Next
                      </span>
                    )}
                    {done && (
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">
                        ✓ Done
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-0.5 text-[11px]">
                    {ep.details.map((d, i) => (
                      <div key={i} className={ep.skippedByModeShift ? 'text-emerald-300 font-semibold' : 'text-slate-300'}>
                        • {d}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Victory / Defeat footer (banner is already shown at top)
  return null;
}
