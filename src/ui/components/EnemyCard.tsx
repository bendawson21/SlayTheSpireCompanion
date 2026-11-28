import { AlertTriangle, Crown, Heart, Minus, Plus, Shield, Skull, SlidersHorizontal, Sword } from 'lucide-react';
import { useState } from 'react';
import { FULL_CATALOG } from '../../data/index.ts';
import { getEnemyCurrentAction } from '../../engine/combat.ts';
import { calculateHitDamage } from '../../engine/math.ts';
import type { CubeActionSlot, DieFace, EnemyInstance, PlayerState } from '../../engine/types.ts';
import { getEnemyArt } from '../art.ts';

interface EnemyCardProps {
  enemy: EnemyInstance;
  isSelected: boolean;
  isActingNow?: boolean;
  hasActedThisTurn?: boolean;
  dieRoll: DieFace | null;
  rowPlayer: PlayerState | null;
  playerCount: number;
  onSelect: () => void;
  onAdjustStat: (
    stat: 'hp' | 'block' | 'strength' | 'weak' | 'vulnerable' | 'poison' | 'cubeIndex',
    delta: number,
  ) => void;
}

export function EnemyCard({
  enemy,
  isSelected,
  isActingNow = false,
  hasActedThisTurn = false,
  dieRoll,
  rowPlayer,
  playerCount,
  onSelect,
  onAdjustStat,
}: EnemyCardProps) {
  const [showControls, setShowControls] = useState(false);
  const def = FULL_CATALOG.enemies[enemy.defId];
  const currentAction = def ? getEnemyCurrentAction(enemy, def, dieRoll) : null;

  if (enemy.dead) {
    return (
      <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3 opacity-50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skull className="w-4 h-4 text-slate-500" />
          <span className="text-sm font-semibold line-through text-slate-500">{enemy.name}</span>
        </div>
        <button
          type="button"
          onClick={() => onAdjustStat('hp', 1)}
          className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
        >
          Revive
        </button>
      </div>
    );
  }

  const isBoss = enemy.location === 'boss';
  const hpPct = Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100));
  const poisonLethal = enemy.poison >= enemy.hp && enemy.poison > 0;

  // Determine cube slots for visual track
  let cubeSlots: CubeActionSlot[] | null = null;
  let activeModeName: string | null = null;
  if (def?.behavior.kind === 'cube') {
    cubeSlots = def.behavior.slots;
  } else if (def?.behavior.kind === 'modes') {
    const modeId = enemy.activeModeId ?? def.behavior.initialModeId;
    const mode = def.behavior.modes[modeId];
    cubeSlots = mode?.slots ?? null;
    activeModeName = mode?.name ?? null;
  }

  // Live intent damage calculation
  const isModeShiftSkipped =
    enemy.activeAbilities.includes('mode_shift') &&
    Boolean(currentAction?.id.includes('mode_shift')) &&
    enemy.block === 0;

  let calculatedIntentText = currentAction ? currentAction.label : 'Roll die for intent';
  if (isModeShiftSkipped) {
    calculatedIntentText = 'MODE SHIFT! Skips attack → Defensive Mode next round';
  } else if (currentAction) {
    const parts: string[] = [];
    for (const ef of currentAction.effects) {
      if (ef.type === 'hit') {
        const hits = ef.hits ?? 1;
        const targetVuln = ef.target === 'row_player' ? (rowPlayer?.vulnerable ?? 0) : 0;
        const calc = calculateHitDamage({
          baseDamage: ef.damage,
          hits,
          attackerStrength: enemy.strength,
          attackerWeak: enemy.weak,
          targetVulnerable: targetVuln,
        });
        const scope = ef.target === 'all_players' ? 'ALL ' : '';
        const hitsLabel = hits > 1 ? `${calc.finalPerHit}×${hits}` : `${calc.finalPerHit}`;
        parts.push(`${scope}${hitsLabel}⚔`);
      } else if (ef.type === 'gain_block') {
        parts.push(`+${ef.perPlayer ? ef.amount * playerCount : ef.amount}🛡`);
      } else if (ef.type === 'gain_strength') {
        parts.push(`+${ef.amount}💪`);
      } else if (ef.type === 'apply_status') {
        parts.push(`${ef.target === 'all_players' ? 'ALL ' : ''}${ef.amount} ${ef.status}`);
      } else if (ef.type === 'add_status_card') {
        parts.push(`${ef.target === 'all_players' ? 'ALL ' : ''}${ef.count} ${ef.card}`);
      } else if (ef.type === 'enable_ability') {
        parts.push(`Activates ${ef.abilityId}`);
      } else if (ef.type === 'noop') {
        parts.push(ef.label);
      }
    }
    if (parts.length > 0) calculatedIntentText = parts.join(' • ');
  }

  return (
    <div
      onClick={onSelect}
      className={`cursor-pointer rounded-2xl border p-3 transition-all select-none ${
        isActingNow
          ? 'border-rose-400 bg-rose-950/35 ring-2 ring-rose-500/60 shadow-[0_0_24px_rgba(244,63,94,0.3)]'
          : isSelected
            ? 'border-amber-400 bg-slate-900 ring-2 ring-amber-400/40 shadow-[0_0_20px_rgba(251,191,36,0.15)]'
            : isBoss
              ? 'border-purple-500/50 bg-gradient-to-b from-purple-950/50 to-slate-900 hover:border-purple-400'
              : 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500'
      } ${hasActedThisTurn ? 'opacity-70' : ''}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {getEnemyArt(enemy.defId) && (
            <img
              src={getEnemyArt(enemy.defId)}
              alt={enemy.name}
              className={`shrink-0 rounded-xl object-cover border shadow ${
                isBoss
                  ? 'h-14 w-14 border-purple-400/70'
                  : isActingNow
                    ? 'h-12 w-12 border-rose-400'
                    : 'h-11 w-11 border-slate-600/80'
              }`}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {isBoss && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
              <h3 className="font-bold text-sm text-white truncate">{enemy.name}</h3>
              {isActingNow && (
                <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-500 text-white animate-pulse">
                  Acting Now
                </span>
              )}
              {hasActedThisTurn && !isActingNow && (
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600/25 text-emerald-300 border border-emerald-500/40">
                  ✓ Acted
                </span>
              )}
              {isSelected && !isActingNow && (
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
                  Target
                </span>
              )}
              {activeModeName && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/40">
                  {activeModeName}
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowControls((s) => !s);
          }}
          className={`p-1 rounded-lg border text-xs transition ${
            showControls
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
          }`}
          title="Manual stat overrides"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Intent Banner */}
      <div
        className={`rounded-lg px-2.5 py-1.5 mb-2 text-xs font-semibold flex items-center gap-1.5 border ${
          isModeShiftSkipped
            ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
            : currentAction
              ? 'bg-rose-950/50 border-rose-500/35 text-rose-200'
              : 'bg-slate-950/70 border-slate-800 text-slate-400'
        }`}
      >
        <Sword className="w-3.5 h-3.5 shrink-0 text-amber-400" />
        <span className="truncate">{calculatedIntentText}</span>
      </div>

      {/* HP Bar & Quick +/- */}
      <div className="mb-2" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between text-xs mb-1">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 font-bold text-rose-300 tabular-nums">
              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
              {enemy.hp}/{enemy.maxHp}
            </span>
            {enemy.block > 0 && (
              <span className="flex items-center gap-0.5 font-bold text-sky-300 bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 rounded-md tabular-nums">
                <Shield className="w-3 h-3" /> {enemy.block}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAdjustStat('hp', -1)}
              className="w-6 h-6 rounded bg-slate-800 hover:bg-rose-900/70 flex items-center justify-center text-slate-200 active:scale-95"
              title="-1 HP"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustStat('hp', 1)}
              className="w-6 h-6 rounded bg-slate-800 hover:bg-emerald-900/70 flex items-center justify-center text-slate-200 active:scale-95"
              title="+1 HP"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all ${
              poisonLethal ? 'bg-gradient-to-r from-emerald-500 to-lime-400' : 'bg-gradient-to-r from-red-600 to-rose-400'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      </div>

      {/* Active Status Badges */}
      <div className="flex flex-wrap gap-1 mb-1.5">
        {enemy.vulnerable > 0 && (
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300 border border-pink-500/40">
            💔 Vuln {enemy.vulnerable}
          </span>
        )}
        {enemy.weak > 0 && (
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/40">
            🍃 Weak {enemy.weak}
          </span>
        )}
        {enemy.poison > 0 && (
          <span
            className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${
              poisonLethal
                ? 'bg-lime-500/25 text-lime-200 border-lime-400'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            }`}
          >
            ☠ Poison {enemy.poison} {poisonLethal ? '• LETHAL' : ''}
          </span>
        )}
        {enemy.strength > 0 && (
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
            💪 STR +{enemy.strength}
          </span>
        )}
        {enemy.corpseExplosion && (
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-lime-900/50 text-lime-300 border border-lime-500/40">
            💥 Corpse Expl.
          </span>
        )}
      </div>

      {/* Special Abilities */}
      {(enemy.activeAbilities.length > 0 || enemy.actsLast) && (
        <div className="flex flex-wrap gap-1 mb-1.5">
          {enemy.activeAbilities.map((ab) => {
            if (ab === 'curl_up' && enemy.curlUpTriggered) return null;
            const warn = ab === 'enraged' || ab === 'sharp_hide';
            return (
              <span
                key={ab}
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  warn
                    ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700'
                }`}
              >
                {warn && <AlertTriangle className="w-2.5 h-2.5" />}
                {ab.replace(/_/g, ' ')}
              </span>
            );
          })}
          {enemy.actsLast && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
              acts last
            </span>
          )}
        </div>
      )}

      {/* Cube Track Indicator */}
      {cubeSlots && (
        <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-slate-800" onClick={(e) => e.stopPropagation()}>
          <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">Track:</span>
          {cubeSlots.map((slot, idx) => {
            const active = idx === enemy.cubeIndex;
            return (
              <button
                key={`${slot.action.id}_${idx}`}
                type="button"
                title={`Slot ${idx + 1} (${slot.color}): ${slot.action.label}`}
                onClick={() => onAdjustStat('cubeIndex', idx - enemy.cubeIndex)}
                className={`h-4 px-1.5 rounded text-[10px] font-bold border transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-200 scale-105'
                    : slot.color === 'gray'
                      ? 'bg-slate-700/70 text-slate-400 border-slate-600'
                      : 'bg-rose-950/70 text-rose-300 border-rose-700/60'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      )}

      {/* Expandable Manual Override Drawer */}
      {showControls && (
        <div
          className="mt-2 pt-2 border-t border-slate-800 grid grid-cols-3 gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {(
            [
              ['block', 'Block', enemy.block],
              ['vulnerable', 'Vuln', enemy.vulnerable],
              ['weak', 'Weak', enemy.weak],
              ['poison', 'Poison', enemy.poison],
              ['strength', 'STR', enemy.strength],
            ] as const
          ).map(([key, label, val]) => (
            <div
              key={key}
              className="flex items-center justify-between bg-slate-950/80 border border-slate-800 rounded-lg px-1.5 py-1 text-[11px]"
            >
              <span className="text-slate-400">{label}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onAdjustStat(key, -1)}
                  className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  -
                </button>
                <span className="tabular-nums font-bold w-4 text-center">{val}</span>
                <button
                  type="button"
                  onClick={() => onAdjustStat(key, 1)}
                  className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
