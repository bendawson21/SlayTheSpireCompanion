import { Flame, FlaskConical, Heart, Minus, Plus, Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { FULL_CATALOG, POTIONS, RELICS } from '../../data/index.ts';
import { MAX_ENERGY, MAX_PLAYER_BLOCK, MAX_PLAYER_STRENGTH, MAX_SHIVS } from '../../engine/constants.ts';
import { calculateHitDamage } from '../../engine/math.ts';
import type { DieFace, EnemyInstance, PlayerState } from '../../engine/types.ts';
import { getCharacterArt } from '../art.ts';

interface PlayerCardProps {
  player: PlayerState;
  isSelected: boolean;
  canPlayActions: boolean;
  dieRoll: DieFace | null;
  selectedEnemy: EnemyInstance | null;
  onSelect: () => void;
  onAdjustStat: (
    stat: 'hp' | 'block' | 'energy' | 'strength' | 'weak' | 'vulnerable' | 'shivs' | 'burnsInHand',
    delta: number,
  ) => void;
  onUseShiv: () => void;
  onUsePotion: (slotIndex: number) => void;
}

export function PlayerCard({
  player,
  isSelected,
  canPlayActions,
  dieRoll,
  selectedEnemy,
  onSelect,
  onAdjustStat,
  onUseShiv,
  onUsePotion,
}: PlayerCardProps) {
  const isIronclad = player.character === 'ironclad';
  const accentBorder = isSelected
    ? isIronclad
      ? 'border-rose-500 ring-2 ring-rose-500/40'
      : 'border-emerald-500 ring-2 ring-emerald-500/40'
    : 'border-slate-700/80 hover:border-slate-500';
  const accentBg = isIronclad
    ? 'from-rose-950/60 via-slate-900/95 to-slate-900'
    : 'from-emerald-950/60 via-slate-900/95 to-slate-900';
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));

  const activePowers = Object.entries(player.powers).filter(([, v]) => (v ?? 0) > 0);

  // Preview Shiv damage against currently selected enemy
  const accuracyBonus = player.powers.accuracy ?? 0;
  const wristBladeBonus = player.relicIds.includes('wrist_blade') ? 1 : 0;
  const shivPreview = selectedEnemy
    ? calculateHitDamage({
        baseDamage: 1,
        hits: 1,
        attackerStrength: player.strength,
        extraPerHit: accuracyBonus + wristBladeBonus,
        attackerWeak: player.weak,
        targetVulnerable: selectedEnemy.vulnerable,
      }).finalPerHit
    : 1 + player.strength + accuracyBonus + wristBladeBonus;

  return (
    <div
      onClick={onSelect}
      className={`cursor-pointer rounded-2xl border bg-gradient-to-br p-3.5 transition-all select-none ${accentBorder} ${accentBg}`}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative shrink-0">
            {getCharacterArt(player.character) ? (
              <img
                src={getCharacterArt(player.character)}
                alt={player.name}
                className={`h-11 w-11 rounded-xl object-cover border-2 shadow ${
                  isIronclad ? 'border-rose-500/70' : 'border-emerald-500/70'
                }`}
              />
            ) : (
              <span
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl text-xs font-bold ${
                  isIronclad ? 'bg-rose-600/30 text-rose-300 border border-rose-500/40' : 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                R{player.row + 1}
              </span>
            )}
            <span
              className={`absolute -bottom-1 -right-1 rounded-md px-1 text-[9px] font-black border ${
                isIronclad
                  ? 'bg-rose-950 text-rose-200 border-rose-500/60'
                  : 'bg-emerald-950 text-emerald-200 border-emerald-500/60'
              }`}
            >
              R{player.row + 1}
            </span>
          </div>
          <div className="truncate">
            <div className="flex items-center gap-1.5">
              <h2 className="font-bold text-base tracking-tight text-white truncate">{player.name}</h2>
              {isSelected && (
                <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Active
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {isIronclad ? 'End of combat: Heal 1 HP' : 'Start of combat: Draw 2 cards'}
            </p>
          </div>
        </div>

        {/* Energy Orb */}
        <div
          className="flex items-center gap-1 bg-slate-950/80 border border-amber-500/40 rounded-xl px-2 py-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onAdjustStat('energy', -1)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 active:scale-95"
            aria-label="Decrease Energy"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center gap-1 px-1">
            <Zap className="w-4 h-4 text-amber-400 fill-amber-400/30" />
            <span className="font-extrabold text-amber-300 text-base tabular-nums">
              {player.energy}
            </span>
            <span className="text-[11px] text-slate-500">/{MAX_ENERGY}</span>
          </div>
          <button
            type="button"
            onClick={() => onAdjustStat('energy', 1)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 active:scale-95"
            aria-label="Increase Energy"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* HP & Block Row */}
      <div className="grid grid-cols-2 gap-2 mb-2.5" onClick={(e) => e.stopPropagation()}>
        {/* HP */}
        <div className="bg-slate-950/70 rounded-xl p-2 border border-slate-800">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-xs font-semibold text-rose-300">
              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" /> HP
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onAdjustStat('hp', -1)}
                className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 active:scale-95"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-bold text-sm tabular-nums min-w-[38px] text-center">
                {player.hp}/{player.maxHp}
              </span>
              <button
                type="button"
                onClick={() => onAdjustStat('hp', 1)}
                className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 active:scale-95"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        {/* Block */}
        <div className="bg-slate-950/70 rounded-xl p-2 border border-slate-800">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-xs font-semibold text-sky-300">
              <Shield className="w-3.5 h-3.5 fill-sky-500/30 text-sky-400" /> Block
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onAdjustStat('block', -1)}
                className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 active:scale-95"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-bold text-sm tabular-nums min-w-[38px] text-center text-sky-200">
                {player.block}
                <span className="text-[10px] text-slate-500">/{MAX_PLAYER_BLOCK}</span>
              </span>
              <button
                type="button"
                onClick={() => onAdjustStat('block', 1)}
                className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 active:scale-95"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 transition-all"
              style={{ width: `${Math.min(100, (player.block / MAX_PLAYER_BLOCK) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Status Token Counters */}
      <div className="flex flex-wrap items-center gap-1.5 mb-2" onClick={(e) => e.stopPropagation()}>
        <TokenPill
          label="STR"
          value={player.strength}
          max={MAX_PLAYER_STRENGTH}
          activeClass="bg-amber-500/20 text-amber-300 border-amber-500/40"
          onDec={() => onAdjustStat('strength', -1)}
          onInc={() => onAdjustStat('strength', 1)}
        />
        <TokenPill
          label="VULN"
          value={player.vulnerable}
          max={3}
          activeClass="bg-pink-500/20 text-pink-300 border-pink-500/40"
          onDec={() => onAdjustStat('vulnerable', -1)}
          onInc={() => onAdjustStat('vulnerable', 1)}
        />
        <TokenPill
          label="WEAK"
          value={player.weak}
          max={3}
          activeClass="bg-teal-500/20 text-teal-300 border-teal-500/40"
          onDec={() => onAdjustStat('weak', -1)}
          onInc={() => onAdjustStat('weak', 1)}
        />
        <TokenPill
          label="BURN"
          value={player.burnsInHand}
          activeClass="bg-orange-500/20 text-orange-300 border-orange-500/40"
          onDec={() => onAdjustStat('burnsInHand', -1)}
          onInc={() => onAdjustStat('burnsInHand', 1)}
          icon={<Flame className="w-3 h-3" />}
        />
      </div>

      {/* Silent Shiv Tray (or any player holding Shivs) */}
      {(player.character === 'silent' || player.shivs > 0) && (
        <div
          className="flex items-center justify-between gap-2 bg-emerald-950/50 border border-emerald-500/30 rounded-xl px-2.5 py-1.5 mb-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-emerald-300">Shivs</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: MAX_SHIVS }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-2.5 rounded-full border ${
                    i < player.shivs
                      ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_6px_rgba(52,211,153,0.7)]'
                      : 'bg-slate-800 border-slate-600'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => onAdjustStat('shivs', 1)}
              className="ml-1 w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-emerald-300 text-xs"
              title="Add 1 Shiv"
            >
              +
            </button>
          </div>
          <button
            type="button"
            disabled={!canPlayActions || player.shivs <= 0 || !selectedEnemy}
            onClick={onUseShiv}
            className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 px-2.5 py-1 text-xs font-bold text-white transition active:scale-95"
          >
            <Sword className="w-3.5 h-3.5" />
            Throw ({shivPreview}⚔)
          </button>
        </div>
      )}

      {/* Active Powers, Copy Charges, Relics, Potions */}
      {(activePowers.length > 0 ||
        player.copyNextAttack > 0 ||
        player.copyNextSkill > 0 ||
        player.relicIds.length > 0 ||
        player.potionIds.length > 0) && (
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/80" onClick={(e) => e.stopPropagation()}>
          {player.copyNextAttack > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/40">
              <Sparkles className="w-3 h-3" /> Copy Attack ×{player.copyNextAttack}
            </span>
          )}
          {player.copyNextSkill > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-500/40">
              <Sparkles className="w-3 h-3" /> Copy Skill ×{player.copyNextSkill}
            </span>
          )}
          {activePowers.map(([powerId, stacks]) => (
            <span
              key={powerId}
              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-500/30"
            >
              {powerId.replace(/_/g, ' ')} {stacks && stacks > 1 ? `×${stacks}` : ''}
            </span>
          ))}
          {player.relicIds.map((id) => {
            const relic = RELICS[id] ?? FULL_CATALOG.relics[id];
            if (!relic) return null;
            const dieTriggered = Boolean(dieRoll && relic.trigger === 'die' && relic.dieFaces?.includes(dieRoll));
            return (
              <span
                key={id}
                title={relic.text}
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border transition ${
                  dieTriggered
                    ? 'bg-amber-400/25 text-amber-200 border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.45)] animate-pulse'
                    : 'bg-slate-800/90 text-slate-300 border-slate-700'
                }`}
              >
                {relic.trigger === 'die' ? `🎲${relic.dieFaces?.join(',')} ` : ''}
                {relic.name}
              </span>
            );
          })}
          {player.potionIds.map((potId, idx) => {
            const pot = POTIONS[potId];
            if (!pot) return null;
            return (
              <button
                key={`${potId}_${idx}`}
                type="button"
                disabled={!canPlayActions}
                onClick={() => onUsePotion(idx)}
                title={`${pot.name}: ${pot.text} (tap to use during Play Cards step)`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/25 hover:bg-violet-500/40 disabled:opacity-45 text-violet-200 border border-violet-400/50 active:scale-95"
              >
                <FlaskConical className="w-3 h-3" />
                {pot.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface TokenPillProps {
  label: string;
  value: number;
  max?: number;
  activeClass: string;
  onDec: () => void;
  onInc: () => void;
  icon?: React.ReactNode;
}

function TokenPill({ label, value, max, activeClass, onDec, onInc, icon }: TokenPillProps) {
  const isActive = value > 0;
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-semibold ${
        isActive ? activeClass : 'bg-slate-900/70 text-slate-500 border-slate-800'
      }`}
    >
      <button
        type="button"
        onClick={onDec}
        className="w-4 h-4 rounded hover:bg-black/30 flex items-center justify-center"
        aria-label={`Decrease ${label}`}
      >
        -
      </button>
      <span className="inline-flex items-center gap-0.5 tabular-nums">
        {icon}
        {label} {value}
        {max !== undefined && value >= max ? '!' : ''}
      </span>
      <button
        type="button"
        onClick={onInc}
        className="w-4 h-4 rounded hover:bg-black/30 flex items-center justify-center"
        aria-label={`Increase ${label}`}
      >
        +
      </button>
    </div>
  );
}
