/**
 * Pure combat math and token-limit rules for Slay the Spire: The Board Game (Rules v2.27).
 */

import {
  MAX_ENERGY,
  MAX_GLOBAL_POISON,
  MAX_PLAYER_BLOCK,
  MAX_PLAYER_STRENGTH,
  MAX_SHIVS,
  MAX_VULNERABLE,
  MAX_WEAK,
} from './constants.ts';
import type { CubeActionSlot, EnemyInstance } from './types.ts';

export interface HitCalculationInput {
  baseDamage: number;
  hits: number;
  attackerStrength: number;
  strengthMultiplier?: number;
  extraPerHit?: number;
  attackerWeak: number;
  targetVulnerable: number;
}

export interface HitCalculationResult {
  hits: number;
  baseDamage: number;
  modifiedPerHit: number;
  finalPerHit: number;
  totalDamage: number;
  weakAndVulnerableCancelled: boolean;
  weakApplied: boolean;
  vulnerableApplied: boolean;
  consumeAttackerWeak: boolean;
  consumeTargetVulnerable: boolean;
}

/**
 * Exact Board Game Hit (sword icon) formula (Rules v2.27, pp. 14 & 24):
 * 1. Add flat bonuses like Strength BEFORE doubling.
 * 2. If attacker is Weak AND target is Vulnerable, they cancel each other out completely;
 *    both lose 1 token after the attack.
 * 3. If Weak only: each Hit deals -1 damage (min 0), attacker loses 1 Weak after attack.
 * 4. If Vulnerable only: each Hit deals 2x damage, target loses 1 Vulnerable after attack.
 */
export function calculateHitDamage(input: HitCalculationInput): HitCalculationResult {
  const hits = Math.max(0, input.hits);
  const strengthMult = input.strengthMultiplier ?? 1;
  const extra = input.extraPerHit ?? 0;
  const modifiedPerHit = input.baseDamage + input.attackerStrength * strengthMult + extra;

  if (hits === 0) {
    return {
      hits: 0,
      baseDamage: input.baseDamage,
      modifiedPerHit,
      finalPerHit: 0,
      totalDamage: 0,
      weakAndVulnerableCancelled: false,
      weakApplied: false,
      vulnerableApplied: false,
      consumeAttackerWeak: false,
      consumeTargetVulnerable: false,
    };
  }

  const hasWeak = input.attackerWeak > 0;
  const hasVuln = input.targetVulnerable > 0;

  let finalPerHit: number;
  let weakAndVulnerableCancelled = false;
  let weakApplied = false;
  let vulnerableApplied = false;

  if (hasWeak && hasVuln) {
    weakAndVulnerableCancelled = true;
    finalPerHit = Math.max(0, modifiedPerHit);
  } else if (hasWeak) {
    weakApplied = true;
    finalPerHit = Math.max(0, modifiedPerHit - 1);
  } else if (hasVuln) {
    vulnerableApplied = true;
    finalPerHit = Math.max(0, modifiedPerHit * 2);
  } else {
    finalPerHit = Math.max(0, modifiedPerHit);
  }

  return {
    hits,
    baseDamage: input.baseDamage,
    modifiedPerHit,
    finalPerHit,
    totalDamage: finalPerHit * hits,
    weakAndVulnerableCancelled,
    weakApplied,
    vulnerableApplied,
    consumeAttackerWeak: hasWeak,
    consumeTargetVulnerable: hasVuln,
  };
}

export interface DamageResolution {
  newBlock: number;
  newHp: number;
  blockedAmount: number;
  hpLost: number;
  killed: boolean;
}

/**
 * Resolves blockable damage (from Hits or non-Hit "damage" effects) against Block then HP.
 */
export function applyBlockableDamage(
  currentBlock: number,
  currentHp: number,
  incomingDamage: number,
): DamageResolution {
  const dmg = Math.max(0, incomingDamage);
  const blockedAmount = Math.min(currentBlock, dmg);
  const unblocked = dmg - blockedAmount;
  const newBlock = currentBlock - blockedAmount;
  const newHp = Math.max(0, currentHp - unblocked);
  const hpLost = currentHp - newHp;

  return {
    newBlock,
    newHp,
    blockedAmount,
    hpLost,
    killed: newHp <= 0,
  };
}

/**
 * Resolves "Lose X HP" effects (e.g. Poison, Offering, Bloodletting).
 * Per Rules v2.27 p. 18 & 24: Block does NOT prevent "Lose X HP".
 */
export function applyDirectHpLoss(
  currentBlock: number,
  currentHp: number,
  hpLossAmount: number,
): DamageResolution {
  const loss = Math.max(0, hpLossAmount);
  const newHp = Math.max(0, currentHp - loss);
  const hpLost = currentHp - newHp;

  return {
    newBlock: currentBlock,
    newHp,
    blockedAmount: 0,
    hpLost,
    killed: newHp <= 0,
  };
}

export function clampPlayerEnergy(energy: number): number {
  return Math.max(0, Math.min(MAX_ENERGY, energy));
}

export function clampPlayerBlock(block: number): number {
  return Math.max(0, Math.min(MAX_PLAYER_BLOCK, block));
}

export function clampEnemyBlock(block: number): number {
  return Math.max(0, block);
}

export function clampPlayerStrength(strength: number): number {
  return Math.max(0, Math.min(MAX_PLAYER_STRENGTH, strength));
}

export function clampVulnerable(tokens: number): number {
  return Math.max(0, Math.min(MAX_VULNERABLE, tokens));
}

export function clampWeak(tokens: number): number {
  return Math.max(0, Math.min(MAX_WEAK, tokens));
}

/**
 * Returns total Poison tokens currently active across all living enemies.
 */
export function getTotalGlobalPoison(enemies: readonly EnemyInstance[]): number {
  let total = 0;
  for (const enemy of enemies) {
    if (!enemy.dead) {
      total += enemy.poison;
    }
  }
  return total;
}

/**
 * Computes how many Poison tokens can actually be added respecting the global pool cap of 30.
 */
export function computeAddablePoison(
  enemies: readonly EnemyInstance[],
  requestedAmount: number,
): number {
  if (requestedAmount <= 0) return 0;
  const currentTotal = getTotalGlobalPoison(enemies);
  const remainingPool = Math.max(0, MAX_GLOBAL_POISON - currentTotal);
  return Math.min(requestedAmount, remainingPool);
}

export interface ShivGainResult {
  newShivs: number;
  addedToPool: number;
  overflowCount: number; // Per Rules v2.27 p. 17: player may deal Shiv dmg immediately or skip
}

export function computeShivGain(currentShivs: number, requestedGain: number): ShivGainResult {
  if (requestedGain <= 0) {
    return { newShivs: currentShivs, addedToPool: 0, overflowCount: 0 };
  }
  const space = Math.max(0, MAX_SHIVS - currentShivs);
  const addedToPool = Math.min(requestedGain, space);
  const overflowCount = requestedGain - addedToPool;
  return {
    newShivs: currentShivs + addedToPool,
    addedToPool,
    overflowCount,
  };
}

/**
 * Advances an enemy's Cube Action track (Rules v2.27 p. 13):
 * - Slides down 1 slot.
 * - From bottom slot, wraps to the topmost RED slot (Gray slots are never repeated).
 */
export function advanceCubeSlot(slots: readonly CubeActionSlot[], currentIndex: number): number {
  if (slots.length === 0) return 0;
  const next = currentIndex + 1;
  if (next < slots.length) {
    return next;
  }
  const firstRedIndex = slots.findIndex((slot) => slot.color === 'red');
  if (firstRedIndex >= 0) {
    return firstRedIndex;
  }
  return slots.length - 1;
}
