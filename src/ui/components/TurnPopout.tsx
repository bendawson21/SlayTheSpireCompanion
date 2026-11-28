import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  Eye,
  Flame,
  Sparkles,
} from 'lucide-react';
import { FULL_CATALOG } from '../../data/index.ts';
import {
  getEnemyCurrentAction,
  getEnemyExecutionOrder,
  getTriggeredDieRelics,
  previewEndOfTurn,
} from '../../engine/combat.ts';
import type { CombatState, DieFace, EnemyInstance } from '../../engine/types.ts';
import { getEnemyArt } from '../art.ts';

interface TurnPopoutProps {
  state: CombatState;
  selectedEnemy: EnemyInstance | null;
  onSelectEnemy: (enemyId: string) => void;
  onRollDie: (face: DieFace) => void;
  onRollRandomDie: () => void;
  onApplyStartTriggers: () => void;
  onAdjustPlayerBurns: (playerId: string, delta: number) => void;
  onBackToPlay: () => void;
  onResolveEndOfTurn: () => void;
  onPeekBoard: () => void;
}

export function TurnPopout({
  state,
  selectedEnemy,
  onSelectEnemy,
  onRollDie,
  onRollRandomDie,
  onApplyStartTriggers,
  onAdjustPlayerBurns,
  onBackToPlay,
  onResolveEndOfTurn,
  onPeekBoard,
}: TurnPopoutProps) {
  // =========================================================================
  // STEP 1 POPOUT: ROLL THE DIE
  // =========================================================================
  if (state.phase === 'AWAIT_DIE_ROLL') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4">
        <div className="w-full max-w-xl rounded-3xl border-2 border-amber-400/70 bg-slate-900 shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-amber-400 text-slate-950 font-black text-xs">
                1
              </span>
              <div>
                <h2 className="font-black text-base text-white">
                  Round {state.round} — Roll the Die
                </h2>
                <p className="text-[11px] text-amber-300/90 font-semibold">
                  Step 1 of 5 • Start of Player Turn
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onPeekBoard}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300"
            >
              <Eye className="w-3.5 h-3.5" /> Peek Board
            </button>
          </div>

          <div className="p-5 space-y-5">
            {/* Start-of-Turn Checklist Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 font-semibold text-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Energy reset to 3
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 font-semibold text-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Block reset to 0
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-500/40 px-3 py-1 font-semibold text-sky-200">
                🃏 Draw 5 cards on the table
              </span>
            </div>

            <div className="text-center space-y-3">
              <p className="text-xs text-slate-300">
                Tap the number you rolled on your physical die, or roll digitally:
              </p>

              {/* 6 Large Tactile Die Buttons */}
              <div className="grid grid-cols-6 gap-2.5 max-w-md mx-auto">
                {([1, 2, 3, 4, 5, 6] as const).map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => onRollDie(face)}
                    className="h-14 rounded-2xl border-2 border-slate-700 bg-slate-950 hover:border-amber-400 hover:bg-amber-500/20 text-2xl font-black text-white shadow-inner transition active:scale-95"
                  >
                    {face}
                  </button>
                ))}
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={onRollRandomDie}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-900/30 transition active:scale-95"
                >
                  <Dices className="w-5 h-5" /> Roll Random 1d6
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 2 POPOUT: DIE & START-OF-TURN EFFECTS
  // =========================================================================
  if (state.phase === 'START_OF_TURN_TRIGGERS') {
    const die = state.dieRoll!;
    const dieRelics = getTriggeredDieRelics(state, die, FULL_CATALOG);
    const livingEnemies = state.enemies.filter((e) => !e.dead);
    const hasTargetedDieRelic = dieRelics.some(
      (dr) => dr.relic.id === 'pen_nib' || dr.relic.id === 'red_mask',
    );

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
      if (p.powers.berserk) {
        playerTriggers.push(`${p.name} (Berserk): +${p.powers.berserk} Energy`);
      }
      if (p.powers.infinite_blades) {
        playerTriggers.push(`${p.name} (Infinite Blades): +${p.powers.infinite_blades} Shiv`);
      }
      if (p.powers.noxious_fumes) {
        playerTriggers.push(`${p.name} (Noxious Fumes): +${p.powers.noxious_fumes} Poison to Row ${p.row + 1}`);
      }
      if (p.powers.tools_of_trade) {
        playerTriggers.push(`${p.name} (Tools of the Trade): Draw ${p.powers.tools_of_trade}, Discard ${p.powers.tools_of_trade}`);
      }
    }
    for (const dr of dieRelics) {
      playerTriggers.push(`🎲 ${dr.playerName} (${dr.relic.name}): ${dr.relic.text}`);
    }

    const monsterIntents = getEnemyExecutionOrder(state.enemies).map((enemy) => {
      const def = FULL_CATALOG.enemies[enemy.defId];
      const action = def ? getEnemyCurrentAction(enemy, def, die) : null;
      return {
        id: enemy.instanceId,
        defId: enemy.defId,
        name: enemy.name,
        isDieDriven: def?.behavior.kind === 'die',
        label: action?.label ?? '—',
        pendingMode: enemy.pendingModeId,
      };
    });

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4">
        <div className="w-full max-w-2xl rounded-3xl border-2 border-amber-400/70 bg-slate-900 shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 font-black text-xl shadow">
                {die}
              </span>
              <div>
                <h2 className="font-black text-base text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Rolled a {die} — Apply Die &amp; Start Effects
                </h2>
                <p className="text-[11px] text-amber-300/90 font-semibold">
                  Step 2 of 5 • Any die-changing relic (e.g. Gambling Chip) must be used now
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onPeekBoard}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300"
            >
              <Eye className="w-3.5 h-3.5" /> Peek Board
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4">
            {/* Reroll / Override Die Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs">
              <span className="text-slate-400 font-semibold">Reroll or change die result:</span>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3, 4, 5, 6] as const).map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => onRollDie(face)}
                    className={`w-8 h-8 rounded-lg font-black text-xs transition ${
                      face === die
                        ? 'bg-amber-400 text-slate-950 scale-105'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {face}
                  </button>
                ))}
              </div>
            </div>

            {/* Player & Relic Triggers */}
            <div className="rounded-2xl border border-amber-500/35 bg-amber-950/20 p-3.5 space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                Your Relics &amp; Start-of-Turn Effects
              </div>
              {playerTriggers.length === 0 ? (
                <p className="text-xs text-slate-400">No player relics or powers trigger on Die {die}.</p>
              ) : (
                <ul className="space-y-1.5">
                  {playerTriggers.map((t, i) => (
                    <li key={i} className="text-xs sm:text-sm text-amber-100 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Target picker for targeted Die Relics (Pen Nib / Red Mask) */}
              {hasTargetedDieRelic && livingEnemies.length > 0 && (
                <div className="pt-2 border-t border-amber-500/20 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-amber-300 font-bold">Die Relic Target:</span>
                  {livingEnemies.map((e) => (
                    <button
                      key={e.instanceId}
                      type="button"
                      onClick={() => onSelectEnemy(e.instanceId)}
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        selectedEnemy?.instanceId === e.instanceId
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}
                    >
                      {e.name} ({e.hp} HP)
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Monster Intents */}
            <div className="rounded-2xl border border-rose-500/35 bg-rose-950/20 p-3.5 space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                Monster Intents Locked for Round {state.round}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {monsterIntents.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3 py-2 border text-xs flex items-center justify-between gap-2 ${
                      m.isDieDriven
                        ? 'bg-rose-500/20 text-rose-100 border-rose-400/50 font-semibold'
                        : 'bg-slate-950/70 text-slate-300 border-slate-800'
                    }`}
                  >
                    <span className="font-bold flex items-center gap-2">
                      {getEnemyArt(m.defId) && (
                        <img
                          src={getEnemyArt(m.defId)}
                          alt={m.name}
                          className="h-7 w-7 rounded-lg object-cover border border-slate-700 shrink-0"
                        />
                      )}
                      <span>
                        {m.isDieDriven ? '🎲 ' : ''}
                        {m.name}
                      </span>
                    </span>
                    <span className="text-right">
                      {m.label}
                      {m.pendingMode ? ` → ${m.pendingMode}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex justify-end">
            <button
              type="button"
              onClick={onApplyStartTriggers}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg active:scale-95"
            >
              Apply Triggers &amp; Enter Step 3: Play Cards <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 4 POPOUT: END OF PLAYER TURN RESOLVE
  // =========================================================================
  if (state.phase === 'END_OF_TURN') {
    const eotItems = previewEndOfTurn(state, FULL_CATALOG);
    const hasTempStr = state.players.some((p) => p.tempStrengthLoss > 0);

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4">
        <div className="w-full max-w-xl rounded-3xl border-2 border-emerald-400/70 bg-slate-900 shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col max-h-[90vh]">
          <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 font-black text-sm">
                4
              </span>
              <div>
                <h2 className="font-black text-base text-white flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-emerald-400" />
                  End of Player Turn Resolve
                </h2>
                <p className="text-[11px] text-emerald-300/90 font-semibold">
                  Step 4 of 5 • Resolves BEFORE Monsters Attack
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onPeekBoard}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300"
            >
              <Eye className="w-3.5 h-3.5" /> Peek Board
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4">
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                End-of-Turn Effects Queue
              </div>
              {eotItems.length === 0 && !hasTempStr ? (
                <p className="text-xs sm:text-sm text-slate-300">
                  No Poison, Burn, or End-of-Turn triggers active. Discard remaining hand &amp; Exhaust Ethereal cards on the table.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {eotItems.map((item, idx) => (
                    <li key={idx} className="text-xs sm:text-sm text-emerald-100 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item.summary}</span>
                    </li>
                  ))}
                  {state.players
                    .filter((p) => p.tempStrengthLoss > 0)
                    .map((p) => (
                      <li key={p.id} className="text-xs sm:text-sm text-amber-200 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          {p.name} loses {p.tempStrengthLoss} temporary Strength (Flex)
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            {/* Burns in Hand Check */}
            <div className="rounded-2xl border border-orange-500/35 bg-orange-950/20 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-orange-300">Any Burn cards left in hand?</div>
                <div className="text-[11px] text-slate-400">Each Burn deals 1 blockable damage at End of Turn</div>
              </div>
              <div className="flex items-center gap-3">
                {state.players.map((p) => (
                  <div key={p.id} className="flex items-center gap-1.5 text-xs bg-slate-950/70 border border-slate-800 rounded-xl px-2.5 py-1.5">
                    <span className="text-slate-300 font-semibold">{p.name}:</span>
                    <button
                      type="button"
                      onClick={() => onAdjustPlayerBurns(p.id, -1)}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold"
                    >
                      -
                    </button>
                    <span className="font-black text-orange-200 tabular-nums w-4 text-center">
                      {p.burnsInHand}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdjustPlayerBurns(p.id, 1)}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold"
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackToPlay}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Play Cards
            </button>
            <button
              type="button"
              onClick={onResolveEndOfTurn}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg active:scale-95"
            >
              Resolve End of Turn → Monster Attacks <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
