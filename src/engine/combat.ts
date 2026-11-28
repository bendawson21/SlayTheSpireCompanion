/**
 * Core Turn Sequence State Machine & Combat Resolver
 * Implements Slay the Spire: The Board Game (Rules v2.27) strictly.
 */

import {
  BASE_TURN_ENERGY,
  CHARACTER_BASE_MAX_HP,
  MAX_GLOBAL_POISON,
} from './constants.ts';
import {
  advanceCubeSlot,
  applyBlockableDamage,
  applyDirectHpLoss,
  calculateHitDamage,
  clampEnemyBlock,
  clampPlayerBlock,
  clampPlayerEnergy,
  clampPlayerStrength,
  clampVulnerable,
  clampWeak,
  computeAddablePoison,
  computeShivGain,
} from './math.ts';
import type {
  ActivePowerId,
  CardDefinition,
  CharacterId,
  CombatState,
  DeckCardEntry,
  DieFace,
  EnemyActionSpec,
  EnemyDefinition,
  EnemyInstance,
  EnemyLocation,
  PlayCardOptions,
  PlayerEffect,
  PlayerState,
  PotionDefinition,
  RelicDefinition,
} from './types.ts';

export interface EngineCatalog {
  cards: Record<string, CardDefinition>;
  enemies: Record<string, EnemyDefinition>;
  relics: Record<string, RelicDefinition>;
  potions?: Record<string, PotionDefinition>;
}

// ============================================================================
// Setup & Mid-Combat Drop-In
// ============================================================================

export interface PlayerSetupInput {
  id: string;
  name: string;
  character: CharacterId;
  row: number;
  hp?: number;
  maxHp?: number;
  relicIds?: string[];
  potionIds?: string[];
  deck?: DeckCardEntry[];
  // Optional mid-combat drop-in fields:
  block?: number;
  energy?: number;
  strength?: number;
  weak?: number;
  vulnerable?: number;
  shivs?: number;
  powers?: Partial<Record<ActivePowerId, number>>;
  burnsInHand?: number;
}

export interface EnemySpawnInput {
  instanceId?: string;
  defId: string;
  location: EnemyLocation;
  positionInRow?: number;
  // Optional mid-combat drop-in fields:
  hp?: number;
  block?: number;
  strength?: number;
  weak?: number;
  vulnerable?: number;
  poison?: number;
  cubeIndex?: number;
  activeModeId?: string;
  curlUpTriggered?: boolean;
  enragedActive?: boolean;
  corpseExplosion?: boolean;
}

export interface CreateCombatInput {
  act?: 1 | 2 | 3;
  players: PlayerSetupInput[];
  enemies: EnemySpawnInput[];
  catalog: EngineCatalog;
  /** Mid-combat drop-in overrides */
  startingRound?: number;
  startingPhase?: CombatState['phase'];
  initialDieRoll?: DieFace | null;
  spawnStartSummons?: boolean;
}

function resolveEnemyStartingHp(def: EnemyDefinition, playerCount: number): number {
  if (typeof def.hp === 'number') {
    return def.hp;
  }
  const idx = Math.max(0, Math.min(3, playerCount - 1));
  return def.hp[idx]!;
}

function createEnemyInstanceFromDef(
  def: EnemyDefinition,
  playerCount: number,
  spawn: EnemySpawnInput,
  fallbackId: string,
): EnemyInstance {
  const maxHp = resolveEnemyStartingHp(def, playerCount);
  const activeModeId =
    spawn.activeModeId ?? (def.behavior.kind === 'modes' ? def.behavior.initialModeId : undefined);

  const initialAbilities = [...(def.initialAbilities ?? [])];
  if (def.behavior.kind === 'modes' && activeModeId) {
    const mode = def.behavior.modes[activeModeId];
    if (mode?.abilities) {
      for (const ab of mode.abilities) {
        if (!initialAbilities.includes(ab)) initialAbilities.push(ab);
      }
    }
  }
  if (spawn.enragedActive && !initialAbilities.includes('enraged')) {
    initialAbilities.push('enraged');
  }

  return {
    instanceId: spawn.instanceId ?? fallbackId,
    defId: def.id,
    name: def.name,
    tier: def.tier,
    location: spawn.location,
    positionInRow: spawn.positionInRow ?? 0,
    hp: spawn.hp !== undefined ? Math.max(0, Math.min(maxHp, spawn.hp)) : maxHp,
    maxHp,
    block: clampEnemyBlock(spawn.block ?? 0),
    strength: Math.max(0, spawn.strength ?? 0),
    weak: clampWeak(spawn.weak ?? 0),
    vulnerable: clampVulnerable(spawn.vulnerable ?? 0),
    poison: Math.max(0, spawn.poison ?? 0),
    cubeIndex: spawn.cubeIndex ?? 0,
    activeModeId,
    activeAbilities: initialAbilities,
    curlUpBlock: def.curlUpBlock ?? 0,
    curlUpTriggered: spawn.curlUpTriggered ?? false,
    thornsDamage: def.thornsDamage ?? 0,
    actsLast: def.actsLast ?? false,
    corpseExplosion: spawn.corpseExplosion ?? false,
    dead: (spawn.hp ?? maxHp) <= 0,
  };
}

/**
 * Creates a fresh combat OR a Mid-Combat Drop-In state at any round/phase with custom HP/tokens/cube positions.
 */
export function createCombat(input: CreateCombatInput): CombatState {
  const playerCount = input.players.length;
  const players: PlayerState[] = input.players.map((p) => {
    const maxHp = p.maxHp ?? CHARACTER_BASE_MAX_HP[p.character];
    return {
      id: p.id,
      name: p.name,
      character: p.character,
      row: p.row,
      hp: p.hp !== undefined ? Math.max(0, Math.min(maxHp, p.hp)) : maxHp,
      maxHp,
      block: clampPlayerBlock(p.block ?? 0),
      energy: clampPlayerEnergy(p.energy ?? BASE_TURN_ENERGY),
      strength: clampPlayerStrength(p.strength ?? 0),
      tempStrengthLoss: 0,
      weak: clampWeak(p.weak ?? 0),
      vulnerable: clampVulnerable(p.vulnerable ?? 0),
      shivs: Math.max(0, Math.min(5, p.shivs ?? 0)),
      powers: { ...(p.powers ?? {}) },
      copyNextAttack: 0,
      copyNextSkill: 0,
      relicIds: [...(p.relicIds ?? [])],
      usedRelicIds: [],
      potionIds: [...(p.potionIds ?? [])].slice(0, 3),
      deck: (p.deck ?? []).map((d) => ({ ...d })),
      burnsInHand: Math.max(0, p.burnsInHand ?? 0),
    };
  });

  const enemies: EnemyInstance[] = [];
  let seq = 1;
  const spawnStartSummons = input.spawnStartSummons ?? true;

  for (const spawn of input.enemies) {
    const def = input.catalog.enemies[spawn.defId];
    if (!def) {
      throw new Error(`Unknown enemy definition: ${spawn.defId}`);
    }
    const inst = createEnemyInstanceFromDef(def, playerCount, spawn, `enemy_${seq++}`);
    enemies.push(inst);

    if (spawnStartSummons && def.summonsAtStart && def.summonsAtStart.length > 0) {
      let summonPos = (spawn.positionInRow ?? 0) + 1;
      for (const summonDefId of def.summonsAtStart) {
        const summonDef = input.catalog.enemies[summonDefId];
        if (!summonDef) continue;
        enemies.push(
          createEnemyInstanceFromDef(
            summonDef,
            playerCount,
            {
              defId: summonDefId,
              location: spawn.location === 'boss' ? 0 : spawn.location,
              positionInRow: summonPos++,
            },
            `enemy_${seq++}`,
          ),
        );
      }
    }
  }

  const state: CombatState = {
    act: input.act ?? 1,
    round: input.startingRound ?? 1,
    phase: input.startingPhase ?? 'AWAIT_DIE_ROLL',
    dieRoll: input.initialDieRoll ?? null,
    players,
    enemies,
    log: [],
    nextLogId: 1,
    activeStatusMode: null,
  };

  appendLog(
    state,
    input.startingRound && input.startingRound > 1
      ? `Mid-combat drop-in at Round ${state.round} (${state.phase}).`
      : `Combat started (Round 1). Roll the die to begin!`,
  );

  return state;
}

// ============================================================================
// Logging & Helpers
// ============================================================================

function cloneState(state: CombatState): CombatState {
  return structuredClone(state);
}

function appendLog(state: CombatState, message: string): void {
  state.log.push({
    id: state.nextLogId++,
    round: state.round,
    phase: state.phase,
    message,
  });
}

function findPlayer(state: CombatState, playerId: string): PlayerState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new Error(`Unknown player: ${playerId}`);
  return player;
}

function findEnemy(state: CombatState, enemyId: string): EnemyInstance {
  const enemy = state.enemies.find((e) => e.instanceId === enemyId);
  if (!enemy) throw new Error(`Unknown enemy: ${enemyId}`);
  return enemy;
}

function checkCombatEnd(state: CombatState): boolean {
  if (state.players.some((p) => p.hp <= 0)) {
    state.phase = 'DEFEAT';
    appendLog(state, 'A player reached 0 HP — Defeat!');
    return true;
  }
  if (state.enemies.length > 0 && state.enemies.every((e) => e.dead)) {
    state.phase = 'VICTORY';
    appendLog(state, 'All enemies defeated — Victory!');
    return true;
  }
  return false;
}

/**
 * Resolves which living enemies are affected by a player target scope:
 * - single_enemy: specific enemy
 * - row_aoe: ALL living enemies in `targetRow` AND ALWAYS includes any living Boss!
 * - all_enemies: ALL living enemies across all rows AND Boss.
 */
export function resolveEnemyTargets(
  state: CombatState,
  scope: 'single_enemy' | 'row_aoe' | 'all_enemies',
  targetEnemyId?: string,
  targetRow?: number,
): EnemyInstance[] {
  if (scope === 'all_enemies') {
    return state.enemies.filter((e) => !e.dead);
  }
  if (scope === 'row_aoe') {
    if (targetRow === undefined) {
      throw new Error('targetRow is required for row_aoe effects');
    }
    return state.enemies.filter(
      (e) => !e.dead && (e.location === targetRow || e.location === 'boss'),
    );
  }
  if (!targetEnemyId) {
    throw new Error('targetEnemyId is required for single_enemy effects');
  }
  const enemy = findEnemy(state, targetEnemyId);
  return enemy.dead ? [] : [enemy];
}

// ============================================================================
// Enemy Intent Inspection
// ============================================================================

export function getEnemyCurrentAction(
  enemy: EnemyInstance,
  def: EnemyDefinition,
  dieRoll: DieFace | null,
): EnemyActionSpec | null {
  if (enemy.dead) return null;

  switch (def.behavior.kind) {
    case 'single':
      return def.behavior.action;
    case 'die':
      return dieRoll ? def.behavior.byFace[dieRoll] : null;
    case 'cube':
      return def.behavior.slots[enemy.cubeIndex]?.action ?? null;
    case 'modes': {
      const modeId = enemy.activeModeId ?? def.behavior.initialModeId;
      const mode = def.behavior.modes[modeId];
      return mode?.slots[enemy.cubeIndex]?.action ?? null;
    }
  }
}

export interface DieTriggerSummary {
  playerId: string;
  playerName: string;
  relic: RelicDefinition;
}

/**
 * Lists all Die Relics triggered by a given die roll (huge help at the table!).
 */
export function getTriggeredDieRelics(
  state: CombatState,
  dieRoll: DieFace,
  catalog: EngineCatalog,
): DieTriggerSummary[] {
  const triggered: DieTriggerSummary[] = [];
  for (const player of state.players) {
    for (const relicId of player.relicIds) {
      const relic = catalog.relics[relicId];
      if (relic && relic.trigger === 'die' && relic.dieFaces?.includes(dieRoll)) {
        triggered.push({ playerId: player.id, playerName: player.name, relic });
      }
    }
  }
  return triggered;
}

// ============================================================================
// Turn Flow: Die Roll & Start-of-Turn Triggers
// ============================================================================

/**
 * Sets or updates the single 1d6 die roll for the round.
 * Can be called again (e.g. Gambling Chip reroll) while still in AWAIT_DIE_ROLL or START_OF_TURN_TRIGGERS.
 */
export function setDieRoll(
  state: CombatState,
  face: DieFace,
  catalog: EngineCatalog,
): CombatState {
  const next = cloneState(state);
  next.dieRoll = face;
  if (next.phase === 'AWAIT_DIE_ROLL') {
    next.phase = 'START_OF_TURN_TRIGGERS';
  }
  appendLog(next, `Rolled a ${face} for Round ${next.round}.`);

  const dieRelics = getTriggeredDieRelics(next, face, catalog);
  for (const item of dieRelics) {
    appendLog(next, `Die Relic ready (${item.playerName}): ${item.relic.name} — ${item.relic.text}`);
  }
  return next;
}

/**
 * Resolves Start-of-Turn, Start-of-Combat (Round 1), and matching Die Relic effects,
 * then enters the simultaneous PLAYER_PLAY phase.
 */
export function resolveStartOfTurnTriggers(
  state: CombatState,
  catalog: EngineCatalog,
  options: { targetEnemyId?: string; targetRow?: number } = {},
): CombatState {
  const next = cloneState(state);
  if (next.dieRoll === null) {
    throw new Error('Die must be rolled before resolving start-of-turn triggers');
  }

  // Apply scheduled Boss mode transitions ("at start of next round")
  for (const enemy of next.enemies) {
    if (!enemy.dead && enemy.pendingModeId) {
      const def = catalog.enemies[enemy.defId];
      if (def?.behavior.kind === 'modes' && def.behavior.modes[enemy.pendingModeId]) {
        const newMode = def.behavior.modes[enemy.pendingModeId]!;
        enemy.activeModeId = newMode.id;
        enemy.cubeIndex = 0; // Rules v2.27 p. 15: move cube to first action of new mode
        enemy.pendingModeId = undefined;
        // Refresh mode-specific abilities
        const baseAbilities = [...(def.initialAbilities ?? [])];
        enemy.activeAbilities = [...baseAbilities, ...(newMode.abilities ?? [])];
        appendLog(next, `${enemy.name} enters ${newMode.name} (cube reset to slot 1).`);
      }
    }
  }

  const defaultEnemyId =
    options.targetEnemyId ?? next.enemies.find((e) => !e.dead)?.instanceId;

  for (const player of next.players) {
    // Character starting abilities on Round 1
    if (next.round === 1 && player.character === 'silent') {
      appendLog(next, `${player.name} (Ring of the Snake): Start of combat — Draw 2 extra cards.`);
    }

    // Relics: start_of_combat (Round 1), start_of_turn, die
    for (const relicId of player.relicIds) {
      const relic = catalog.relics[relicId];
      if (!relic) continue;
      const shouldFire =
        (relic.trigger === 'start_of_combat' && next.round === 1) ||
        relic.trigger === 'start_of_turn' ||
        (relic.trigger === 'die' && relic.dieFaces?.includes(next.dieRoll));

      if (shouldFire) {
        if (relic.id === 'pen_nib' && defaultEnemyId) {
          applyPlayerEffect(
            next,
            player,
            { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'single_enemy' },
            { targetEnemyId: defaultEnemyId },
            relic.name,
            catalog,
          );
        } else if (relic.id === 'red_mask' && defaultEnemyId) {
          applyPlayerEffect(
            next,
            player,
            { type: 'apply_status', status: 'weak', amount: 1, target: 'single_enemy' },
            { targetEnemyId: defaultEnemyId },
            relic.name,
            catalog,
          );
        } else if (relic.effects && relic.effects.length > 0) {
          for (const effect of relic.effects) {
            applyPlayerEffect(
              next,
              player,
              effect,
              {
                targetEnemyId: defaultEnemyId,
                targetRow: options.targetRow ?? player.row,
                targetPlayerId: player.id,
              },
              `${relic.name}`,
              catalog,
            );
          }
        } else {
          appendLog(next, `${player.name} triggers ${relic.name}: ${relic.text}`);
        }
      }
    }

    // Start-of-turn Powers (only trigger on Start of Turn — so playing them in Step 3 takes effect starting NEXT round!)
    if (player.powers.demon_form) {
      const gain = player.powers.demon_form;
      const prev = player.strength;
      player.strength = clampPlayerStrength(player.strength + gain);
      appendLog(next, `${player.name} (Demon Form): +${player.strength - prev} Strength (now ${player.strength}).`);
    }
    if (player.powers.berserk) {
      const prev = player.energy;
      player.energy = clampPlayerEnergy(player.energy + player.powers.berserk);
      appendLog(next, `${player.name} (Berserk): +${player.energy - prev} Energy (now ${player.energy}).`);
    }
    if (player.powers.infinite_blades) {
      const res = computeShivGain(player.shivs, player.powers.infinite_blades);
      player.shivs = res.newShivs;
      appendLog(
        next,
        `${player.name} (Infinite Blades): +${res.addedToPool} Shiv (now ${player.shivs})` +
          (res.overflowCount > 0 ? ` [${res.overflowCount} overflow: attack immediately or skip]` : '') +
          '.',
      );
    }
    if (player.powers.noxious_fumes) {
      const targets = resolveEnemyTargets(next, 'row_aoe', undefined, player.row);
      for (const enemy of targets) {
        const added = computeAddablePoison(next.enemies, player.powers.noxious_fumes);
        enemy.poison += added;
      }
      if (targets.length > 0) {
        appendLog(next, `${player.name} (Noxious Fumes): Applied ${player.powers.noxious_fumes} Poison to row ${player.row + 1}.`);
      }
    }
    if (player.powers.tools_of_trade) {
      appendLog(next, `${player.name} (Tools of the Trade): Draw ${player.powers.tools_of_trade}, then Discard ${player.powers.tools_of_trade}.`);
    }
  }

  next.phase = 'PLAYER_PLAY';
  checkCombatEnd(next);
  return next;
}

// ============================================================================
// Player Effect & Card Execution
// ============================================================================

function handleEnemyOnDamageTriggers(
  state: CombatState,
  enemy: EnemyInstance,
  damageTaken: number,
): void {
  if (damageTaken > 0 && !enemy.dead && enemy.activeAbilities.includes('curl_up') && !enemy.curlUpTriggered) {
    enemy.curlUpTriggered = true;
    enemy.block = clampEnemyBlock(enemy.block + enemy.curlUpBlock);
    appendLog(state, `${enemy.name} triggers Curl Up: gains ${enemy.curlUpBlock} Block (now ${enemy.block}).`);
  }
}

function handleEnemyDeathTriggers(
  state: CombatState,
  enemy: EnemyInstance,
  killerPlayer: PlayerState | null,
  catalog?: EngineCatalog,
): void {
  enemy.dead = true;
  // Rules v2.27 p. 13: Dead enemies lose their tokens
  enemy.block = 0;
  enemy.weak = 0;
  enemy.vulnerable = 0;
  enemy.poison = 0;
  enemy.strength = 0;
  appendLog(state, `${enemy.name} is defeated!`);

  // Board Game on-death summons (e.g. Slime Boss & Large Slime Split on death!)
  const def = catalog?.enemies[enemy.defId];
  if (def?.summonsOnDeath && def.summonsOnDeath.length > 0 && catalog) {
    def.summonsOnDeath.forEach((summonDefId, idx) => {
      const summonDef = catalog.enemies[summonDefId];
      if (!summonDef) return;
      const targetRow =
        enemy.location === 'boss'
          ? idx % Math.max(1, state.players.length)
          : enemy.location;
      const maxPos = state.enemies
        .filter((e) => e.location === targetRow)
        .reduce((m, e) => Math.max(m, e.positionInRow), -1);
      const id = `split_${state.round}_${state.enemies.length + 1}`;
      state.enemies.push(
        createEnemyInstanceFromDef(
          summonDef,
          state.players.length,
          { defId: summonDefId, location: targetRow, positionInRow: maxPos + 1 },
          id,
        ),
      );
    });
    appendLog(
      state,
      `${enemy.name} triggers Split on death — summoned ${def.summonsOnDeath.map((id) => catalog.enemies[id]?.name ?? id).join(' & ')}!`,
    );
  }

  if (enemy.activeAbilities.includes('spore_cloud')) {
    const targetPlayer =
      killerPlayer ??
      state.players.find((p) => p.row === enemy.location) ??
      state.players[0];
    if (targetPlayer) {
      targetPlayer.vulnerable = clampVulnerable(targetPlayer.vulnerable + 1);
      appendLog(
        state,
        `${enemy.name} triggers Spore Cloud (On death): ${targetPlayer.name} gains 1 Vulnerable (now ${targetPlayer.vulnerable}).`,
      );
    }
  }

  if (enemy.corpseExplosion && enemy.location !== 'boss') {
    const rowEnemies = state.enemies.filter(
      (e) => !e.dead && (e.location === enemy.location || e.location === 'boss'),
    );
    appendLog(state, `Corpse Explosion triggers on ${enemy.name}'s death!`);
    for (const other of rowEnemies) {
      const res = applyBlockableDamage(other.block, other.hp, enemy.maxHp);
      other.block = res.newBlock;
      other.hp = res.newHp;
      appendLog(state, `Corpse Explosion deals ${enemy.maxHp} damage to ${other.name} (${other.hp}/${other.maxHp} HP).`);
      if (res.killed) {
        handleEnemyDeathTriggers(state, other, killerPlayer, catalog);
      }
    }
  }
}

function applyPlayerEffect(
  state: CombatState,
  player: PlayerState,
  effect: PlayerEffect,
  options: PlayCardOptions,
  sourceLabel: string,
  catalog?: EngineCatalog,
): void {
  switch (effect.type) {
    case 'hit': {
      const hits = effect.hitsEqualsX ? (options.xValue ?? 0) : (effect.hits ?? 1);
      const targets = resolveEnemyTargets(
        state,
        effect.target,
        options.targetEnemyId,
        options.targetRow,
      );
      if (targets.length === 0 || hits <= 0) return;

      const initialWeak = player.weak;
      let consumedAttackerWeak = false;

      for (const enemy of targets) {
        const poisonBonus =
          effect.bonusDamageIfPoisoned && enemy.poison > 0 ? effect.bonusDamageIfPoisoned : 0;
        const calc = calculateHitDamage({
          baseDamage: effect.damage + poisonBonus,
          hits,
          attackerStrength: player.strength,
          strengthMultiplier: effect.strengthMultiplier ?? 1,
          extraPerHit: effect.extraPerHit ?? 0,
          attackerWeak: initialWeak,
          targetVulnerable: enemy.vulnerable,
        });

        const res = applyBlockableDamage(enemy.block, enemy.hp, calc.totalDamage);
        enemy.block = res.newBlock;
        enemy.hp = res.newHp;

        if (calc.consumeAttackerWeak) consumedAttackerWeak = true;
        if (calc.consumeTargetVulnerable) {
          enemy.vulnerable = clampVulnerable(enemy.vulnerable - 1);
        }

        const modNote = calc.weakAndVulnerableCancelled
          ? ' [Weak & Vuln cancelled]'
          : calc.vulnerableApplied
            ? ' [2× Vuln]'
            : calc.weakApplied
              ? ' [-1 Weak]'
              : '';
        appendLog(
          state,
          `${player.name} ${sourceLabel} → ${enemy.name}: ${calc.finalPerHit}×${calc.hits} = ${calc.totalDamage} dmg${modNote} ` +
            `(blocked ${res.blockedAmount}, -${res.hpLost} HP → ${enemy.hp}/${enemy.maxHp} HP).`,
        );

        // Envenom: whenever unblocked Hit damage is dealt, apply Poison
        if (res.hpLost > 0 && !res.killed && player.powers.envenom) {
          const added = computeAddablePoison(state.enemies, player.powers.envenom);
          if (added > 0) {
            enemy.poison += added;
            appendLog(state, `${player.name} (Envenom): +${added} Poison on ${enemy.name} (now ${enemy.poison}).`);
          }
        }

        // Enemy Thorns
        if (enemy.thornsDamage > 0) {
          const thornRes = applyBlockableDamage(player.block, player.hp, enemy.thornsDamage);
          player.block = thornRes.newBlock;
          player.hp = thornRes.newHp;
          appendLog(state, `${enemy.name} (Thorns): ${player.name} takes ${enemy.thornsDamage} damage (${player.hp}/${player.maxHp} HP).`);
        }

        if (res.killed) {
          handleEnemyDeathTriggers(state, enemy, player, catalog);
        } else {
          handleEnemyOnDamageTriggers(state, enemy, res.hpLost);
        }
      }

      if (consumedAttackerWeak) {
        player.weak = clampWeak(player.weak - 1);
      }
      break;
    }

    case 'body_slam': {
      applyPlayerEffect(
        state,
        player,
        { type: 'hit', damage: player.block, hits: 1, target: effect.target },
        options,
        sourceLabel,
        catalog,
      );
      break;
    }

    case 'direct_damage': {
      if (effect.target === 'self') {
        const res = applyBlockableDamage(player.block, player.hp, effect.damage);
        player.block = res.newBlock;
        player.hp = res.newHp;
        appendLog(state, `${player.name} (${sourceLabel}): takes ${effect.damage} damage (blocked ${res.blockedAmount}, HP ${player.hp}/${player.maxHp}).`);
      } else if (effect.target === 'all_players') {
        for (const p of state.players) {
          const res = applyBlockableDamage(p.block, p.hp, effect.damage);
          p.block = res.newBlock;
          p.hp = res.newHp;
          appendLog(state, `${sourceLabel} → ${p.name}: ${effect.damage} damage (HP ${p.hp}/${p.maxHp}).`);
        }
      } else {
        const targets = resolveEnemyTargets(state, effect.target, options.targetEnemyId, options.targetRow);
        for (const enemy of targets) {
          const res = applyBlockableDamage(enemy.block, enemy.hp, effect.damage);
          enemy.block = res.newBlock;
          enemy.hp = res.newHp;
          appendLog(state, `${sourceLabel} → ${enemy.name}: ${effect.damage} non-Hit damage (HP ${enemy.hp}/${enemy.maxHp}).`);
          if (res.killed) {
            handleEnemyDeathTriggers(state, enemy, player, catalog);
          } else {
            handleEnemyOnDamageTriggers(state, enemy, res.hpLost);
          }
        }
      }
      break;
    }

    case 'lose_hp': {
      if (effect.target === 'self') {
        const res = applyDirectHpLoss(player.block, player.hp, effect.amount);
        player.hp = res.newHp;
        appendLog(state, `${player.name} (${sourceLabel}): loses ${res.hpLost} HP (bypasses Block, HP ${player.hp}/${player.maxHp}).`);
        if (res.hpLost > 0 && player.powers.rupture) {
          const prev = player.strength;
          player.strength = clampPlayerStrength(player.strength + player.powers.rupture);
          appendLog(state, `${player.name} (Rupture): +${player.strength - prev} Strength (now ${player.strength}).`);
        }
      } else {
        const targets = resolveEnemyTargets(state, 'single_enemy', options.targetEnemyId);
        for (const enemy of targets) {
          const res = applyDirectHpLoss(enemy.block, enemy.hp, effect.amount);
          enemy.hp = res.newHp;
          appendLog(state, `${sourceLabel} → ${enemy.name}: loses ${res.hpLost} HP (HP ${enemy.hp}/${enemy.maxHp}).`);
          if (res.killed) handleEnemyDeathTriggers(state, enemy, player, catalog);
        }
      }
      break;
    }

    case 'gain_block': {
      const baseAmount = effect.amountEqualsX ? (options.xValue ?? 0) : effect.amount;
      const shivBonus = effect.bonusIfHasShiv && player.shivs > 0 ? effect.bonusIfHasShiv : 0;
      const footworkBonus = player.powers.footwork ?? 0;
      const totalGain = baseAmount + shivBonus > 0 ? baseAmount + shivBonus + footworkBonus : 0;
      const scope = effect.target ?? 'self';
      const recipients =
        scope === 'all_players'
          ? state.players
          : scope === 'any_player' && options.targetPlayerId
            ? [findPlayer(state, options.targetPlayerId)]
            : [player];

      for (const recipient of recipients) {
        const prev = recipient.block;
        recipient.block = clampPlayerBlock(recipient.block + totalGain);
        const gained = recipient.block - prev;
        appendLog(state, `${recipient.name} (${sourceLabel}): +${gained} Block (now ${recipient.block}).`);
      }
      break;
    }

    case 'apply_status': {
      const amount = effect.amountEqualsX ? (options.xValue ?? 0) : effect.amount;
      if (amount <= 0) return;

      if (effect.target === 'self' || effect.target === 'any_player' || effect.target === 'all_players') {
        const recipients =
          effect.target === 'all_players'
            ? state.players
            : effect.target === 'any_player' && options.targetPlayerId
              ? [findPlayer(state, options.targetPlayerId)]
              : [player];
        for (const recipient of recipients) {
          if (effect.status === 'strength') {
            const prev = recipient.strength;
            recipient.strength = clampPlayerStrength(recipient.strength + amount);
            const gained = recipient.strength - prev;
            if (effect.temporaryUntilEndOfTurn && gained > 0) {
              recipient.tempStrengthLoss += gained;
            }
            appendLog(
              state,
              `${recipient.name} (${sourceLabel}): +${gained} Strength (now ${recipient.strength})` +
                (effect.temporaryUntilEndOfTurn ? ' [temporary until end of turn]' : '') +
                '.',
            );
          } else if (effect.status === 'vulnerable') {
            recipient.vulnerable = clampVulnerable(recipient.vulnerable + amount);
            appendLog(state, `${recipient.name} (${sourceLabel}): +${amount} Vulnerable (now ${recipient.vulnerable}).`);
          } else if (effect.status === 'weak') {
            recipient.weak = clampWeak(recipient.weak + amount);
            appendLog(state, `${recipient.name} (${sourceLabel}): +${amount} Weak (now ${recipient.weak}).`);
          }
        }
      } else {
        const targets = resolveEnemyTargets(state, effect.target, options.targetEnemyId, options.targetRow);
        for (const enemy of targets) {
          if (effect.status === 'vulnerable') {
            enemy.vulnerable = clampVulnerable(enemy.vulnerable + amount);
            appendLog(state, `${sourceLabel} → ${enemy.name}: Vulnerable now ${enemy.vulnerable}.`);
          } else if (effect.status === 'weak') {
            enemy.weak = clampWeak(enemy.weak + amount);
            appendLog(state, `${sourceLabel} → ${enemy.name}: Weak now ${enemy.weak}.`);
          } else if (effect.status === 'poison') {
            const addable = computeAddablePoison(state.enemies, amount);
            enemy.poison += addable;
            appendLog(
              state,
              `${sourceLabel} → ${enemy.name}: +${addable} Poison (now ${enemy.poison})` +
                (addable < amount ? ` [hit global cap ${MAX_GLOBAL_POISON}]` : '') +
                '.',
            );
          } else if (effect.status === 'strength') {
            enemy.strength = Math.max(0, enemy.strength + amount);
            appendLog(state, `${sourceLabel} → ${enemy.name}: Strength now ${enemy.strength}.`);
          }
        }
      }
      break;
    }

    case 'gain_energy': {
      const prev = player.energy;
      player.energy = clampPlayerEnergy(player.energy + effect.amount);
      appendLog(state, `${player.name} (${sourceLabel}): +${player.energy - prev} Energy (now ${player.energy}).`);
      break;
    }

    case 'gain_shiv': {
      const res = computeShivGain(player.shivs, effect.amount);
      player.shivs = res.newShivs;
      appendLog(
        state,
        `${player.name} (${sourceLabel}): +${res.addedToPool} Shiv (now ${player.shivs})` +
          (res.overflowCount > 0 ? ` [${res.overflowCount} overflow: attack immediately or skip]` : '') +
          '.',
      );
      break;
    }

    case 'heal': {
      const scope = effect.target ?? 'self';
      const recipients =
        scope === 'all_players'
          ? state.players
          : scope === 'any_player' && options.targetPlayerId
            ? [findPlayer(state, options.targetPlayerId)]
            : [player];
      for (const r of recipients) {
        const prev = r.hp;
        r.hp = Math.min(r.maxHp, r.hp + effect.amount);
        appendLog(state, `${r.name} (${sourceLabel}): healed ${r.hp - prev} HP (now ${r.hp}/${r.maxHp}).`);
      }
      break;
    }

    case 'double_block': {
      const prev = player.block;
      player.block = clampPlayerBlock(player.block * 2);
      appendLog(state, `${player.name} (${sourceLabel}): Block doubled ${prev} → ${player.block}.`);
      break;
    }

    case 'double_strength': {
      const prev = player.strength;
      player.strength = clampPlayerStrength(player.strength * 2);
      appendLog(state, `${player.name} (${sourceLabel}): Strength doubled ${prev} → ${player.strength}.`);
      break;
    }

    case 'multiply_poison': {
      const targets = resolveEnemyTargets(state, 'single_enemy', options.targetEnemyId);
      for (const enemy of targets) {
        const extraNeeded = enemy.poison * (effect.factor - 1);
        const addable = computeAddablePoison(state.enemies, extraNeeded);
        enemy.poison += addable;
        appendLog(state, `${sourceLabel} → ${enemy.name}: Poison ×${effect.factor} → ${enemy.poison}.`);
      }
      break;
    }

    case 'exhaust_card': {
      appendLog(state, `${player.name} (${sourceLabel}): Exhaust ${effect.count} card(s).`);
      if (player.powers.feel_no_pain) {
        const gain = player.powers.feel_no_pain * effect.count;
        player.block = clampPlayerBlock(player.block + gain);
        appendLog(state, `${player.name} (Feel No Pain): +${gain} Block (now ${player.block}).`);
      }
      if (player.powers.dark_embrace) {
        appendLog(state, `${player.name} (Dark Embrace): Draw ${effect.count} card(s).`);
      }
      break;
    }

    case 'add_power': {
      const stacks = effect.stacks ?? 1;
      player.powers[effect.powerId] = (player.powers[effect.powerId] ?? 0) + stacks;
      appendLog(state, `${player.name} activates Power: ${sourceLabel} (${effect.powerId} = ${player.powers[effect.powerId]}).`);
      break;
    }

    case 'grant_copy_next': {
      if (effect.cardType === 'attack') {
        player.copyNextAttack += effect.charges;
      } else {
        player.copyNextSkill += effect.charges;
      }
      appendLog(state, `${player.name} (${sourceLabel}): Next ${effect.charges} ${effect.cardType}(s) will be played twice.`);
      break;
    }

    case 'corpse_explosion': {
      const targets = resolveEnemyTargets(state, 'single_enemy', options.targetEnemyId);
      for (const enemy of targets) {
        enemy.corpseExplosion = true;
        appendLog(state, `${sourceLabel} → ${enemy.name}: marked with Corpse Explosion (triggers once on death).`);
      }
      break;
    }

    case 'draw_reminder': {
      appendLog(state, `${player.name} (${sourceLabel}): Draw ${effect.count} card(s).`);
      break;
    }

    case 'discard_reminder': {
      appendLog(state, `${player.name} (${sourceLabel}): Discard ${effect.count} card(s).`);
      break;
    }

    case 'add_status_card': {
      const recipients = effect.target === 'all_players' ? state.players : [player];
      for (const r of recipients) {
        appendLog(state, `${r.name} (${sourceLabel}): add ${effect.count} ${effect.card} card(s).`);
      }
      break;
    }
  }
}

function firePostCardTriggers(
  state: CombatState,
  player: PlayerState,
  card: CardDefinition,
  exhaustedSelf: boolean,
): void {
  // Rules v2.27 p. 12: Triggered abilities resolve AFTER the card finishes resolving all of its text.
  if (card.cardType === 'skill') {
    for (const enemy of state.enemies) {
      if (!enemy.dead && enemy.activeAbilities.includes('enraged')) {
        const res = applyBlockableDamage(player.block, player.hp, 1);
        player.block = res.newBlock;
        player.hp = res.newHp;
        appendLog(state, `${enemy.name} (Enraged): ${player.name} takes 1 damage (blocked ${res.blockedAmount}, HP ${player.hp}/${player.maxHp}).`);
      }
    }
  }

  if (card.cardType === 'attack') {
    if (player.powers.rage_turn) {
      player.block = clampPlayerBlock(player.block + player.powers.rage_turn);
      appendLog(state, `${player.name} (Rage): +${player.powers.rage_turn} Block (now ${player.block}).`);
    }
    for (const enemy of state.enemies) {
      if (!enemy.dead && enemy.activeAbilities.includes('sharp_hide')) {
        const res = applyBlockableDamage(player.block, player.hp, 1);
        player.block = res.newBlock;
        player.hp = res.newHp;
        appendLog(state, `${enemy.name} (Sharp Hide): ${player.name} takes 1 damage (blocked ${res.blockedAmount}, HP ${player.hp}/${player.maxHp}).`);
      }
    }
  }

  if (exhaustedSelf) {
    if (player.powers.feel_no_pain) {
      player.block = clampPlayerBlock(player.block + player.powers.feel_no_pain);
      appendLog(state, `${player.name} (Feel No Pain): +${player.powers.feel_no_pain} Block (now ${player.block}).`);
    }
    if (player.powers.dark_embrace) {
      appendLog(state, `${player.name} (Dark Embrace): Draw 1 card.`);
    }
  }
}

/**
 * Plays a card from a player's deck (Card-Aware Mode).
 * Enforces Energy cost, X-cost, Playing Copies order (copy first, then original),
 * top-to-bottom effect resolution, and post-card triggers.
 */
export function playCard(
  state: CombatState,
  playerId: string,
  card: CardDefinition,
  options: PlayCardOptions = {},
  catalog?: EngineCatalog,
): CombatState {
  const next = cloneState(state);
  const player = findPlayer(next, playerId);
  const side = options.upgraded && card.upgraded ? card.upgraded : card.base;
  const displayName = options.upgraded && card.upgraded ? `${card.name}+` : card.name;

  if (side.unplayable || side.cost === null) {
    throw new Error(`${displayName} is Unplayable`);
  }

  // Compute Energy cost
  let energyCost = 0;
  if (options.overrideCost !== undefined) {
    energyCost = Math.max(0, options.overrideCost);
  } else if (card.cardType === 'skill' && player.powers.corruption) {
    energyCost = 0;
  } else if (side.cost === 'X') {
    energyCost = Math.max(0, options.xValue ?? player.energy);
  } else {
    energyCost = side.cost;
  }

  if (!options.ignoreEnergyCost) {
    if (player.energy < energyCost) {
      throw new Error(`Not enough Energy to play ${displayName} (need ${energyCost}, have ${player.energy})`);
    }
    player.energy = clampPlayerEnergy(player.energy - energyCost);
  }

  const effectiveOptions: PlayCardOptions = {
    ...options,
    xValue: side.cost === 'X' ? energyCost : options.xValue,
  };

  // Rules v2.27 p. 19: Playing Copies — a card can only be copied by ONE copy effect;
  // copies resolve FIRST (cost 0, same X), then original resolves.
  let playCopyFirst = false;
  if (card.cardType === 'attack' && player.copyNextAttack > 0) {
    player.copyNextAttack -= 1;
    playCopyFirst = true;
  } else if (card.cardType === 'skill' && player.copyNextSkill > 0) {
    player.copyNextSkill -= 1;
    playCopyFirst = true;
  }

  const exhaustsSelf = Boolean(side.exhaust || (card.cardType === 'skill' && player.powers.corruption));

  if (playCopyFirst) {
    appendLog(next, `${player.name} plays a COPY of ${displayName} first (0 Energy)!`);
    for (const effect of side.effects) {
      applyPlayerEffect(next, player, effect, effectiveOptions, `${displayName} (Copy)`, catalog);
    }
    firePostCardTriggers(next, player, card, exhaustsSelf);
    if (checkCombatEnd(next)) {
      return next;
    }
  }

  for (const effect of side.effects) {
    applyPlayerEffect(next, player, effect, effectiveOptions, displayName, catalog);
  }
  firePostCardTriggers(next, player, card, exhaustsSelf);
  checkCombatEnd(next);
  return next;
}

/**
 * Consumes a single-use potion from the player's potion belt (max 3).
 */
export function usePotion(
  state: CombatState,
  playerId: string,
  potionSlotIndex: number,
  potion: PotionDefinition,
  options: PlayCardOptions = {},
  catalog?: EngineCatalog,
): CombatState {
  const next = cloneState(state);
  const player = findPlayer(next, playerId);
  if (potionSlotIndex < 0 || potionSlotIndex >= player.potionIds.length) {
    throw new Error('Invalid potion slot index');
  }
  player.potionIds.splice(potionSlotIndex, 1);

  if (potion.id === 'ancient_potion') {
    player.weak = 0;
    player.vulnerable = 0;
    appendLog(next, `${player.name} drinks Ancient Potion: cleared Weak and Vulnerable.`);
  } else {
    for (const ef of potion.effects) {
      applyPlayerEffect(next, player, ef, options, potion.name, catalog);
    }
    if (potion.effects.length === 0) {
      appendLog(next, `${player.name} drinks ${potion.name}: ${potion.text}`);
    }
  }
  checkCombatEnd(next);
  return next;
}

/**
 * Uses 1 Shiv token (Rules v2.27 p. 17):
 * Each Shiv is a separate 1-Hit Attack affected independently by Strength, Accuracy, Weak, and Vulnerable.
 */
export function useShiv(
  state: CombatState,
  playerId: string,
  targetEnemyId: string,
  options: { isOverflowAttack?: boolean } = {},
  catalog?: EngineCatalog,
): CombatState {
  const next = cloneState(state);
  const player = findPlayer(next, playerId);

  if (!options.isOverflowAttack) {
    if (player.shivs <= 0) {
      throw new Error(`${player.name} has no Shiv tokens to use`);
    }
    player.shivs -= 1;
  }

  const accuracyBonus = player.powers.accuracy ?? 0;
  const wristBladeBonus = player.relicIds.includes('wrist_blade') ? 1 : 0;
  applyPlayerEffect(
    next,
    player,
    {
      type: 'hit',
      damage: 1,
      hits: 1,
      target: 'single_enemy',
      extraPerHit: accuracyBonus + wristBladeBonus,
    },
    { targetEnemyId },
    options.isOverflowAttack ? 'Shiv (Overflow)' : 'Shiv',
    catalog,
  );

  // Sharp Hide triggers on Attacks; Shiv counts as an Attack (Rules v2.27 p. 17)
  for (const enemy of next.enemies) {
    if (!enemy.dead && enemy.activeAbilities.includes('sharp_hide')) {
      const res = applyBlockableDamage(player.block, player.hp, 1);
      player.block = res.newBlock;
      player.hp = res.newHp;
      appendLog(next, `${enemy.name} (Sharp Hide): ${player.name} takes 1 damage from Shiv (HP ${player.hp}/${player.maxHp}).`);
    }
  }

  checkCombatEnd(next);
  return next;
}

// ============================================================================
// Hybrid Quick Actions & Direct Manual Overrides
// ============================================================================

export function quickAttack(
  state: CombatState,
  playerId: string,
  params: {
    baseDamage: number;
    hits?: number;
    target: 'single_enemy' | 'row_aoe' | 'all_enemies';
    targetEnemyId?: string;
    targetRow?: number;
    strengthMultiplier?: number;
  },
  catalog?: EngineCatalog,
): CombatState {
  const next = cloneState(state);
  const player = findPlayer(next, playerId);
  applyPlayerEffect(
    next,
    player,
    {
      type: 'hit',
      damage: params.baseDamage,
      hits: params.hits ?? 1,
      target: params.target,
      strengthMultiplier: params.strengthMultiplier ?? 1,
    },
    { targetEnemyId: params.targetEnemyId, targetRow: params.targetRow },
    'Quick Attack',
    catalog,
  );
  checkCombatEnd(next);
  return next;
}

export function quickBlock(state: CombatState, playerId: string, amount: number): CombatState {
  const next = cloneState(state);
  const player = findPlayer(next, playerId);
  applyPlayerEffect(next, player, { type: 'gain_block', amount }, {}, 'Quick Block');
  return next;
}

export function adjustPlayerStat(
  state: CombatState,
  playerId: string,
  stat: 'hp' | 'block' | 'energy' | 'strength' | 'weak' | 'vulnerable' | 'shivs' | 'burnsInHand',
  delta: number,
): CombatState {
  const next = cloneState(state);
  const p = findPlayer(next, playerId);
  switch (stat) {
    case 'hp':
      p.hp = Math.max(0, Math.min(p.maxHp, p.hp + delta));
      break;
    case 'block':
      p.block = clampPlayerBlock(p.block + delta);
      break;
    case 'energy':
      p.energy = clampPlayerEnergy(p.energy + delta);
      break;
    case 'strength':
      p.strength = clampPlayerStrength(p.strength + delta);
      break;
    case 'weak':
      p.weak = clampWeak(p.weak + delta);
      break;
    case 'vulnerable':
      p.vulnerable = clampVulnerable(p.vulnerable + delta);
      break;
    case 'shivs':
      p.shivs = Math.max(0, Math.min(5, p.shivs + delta));
      break;
    case 'burnsInHand':
      p.burnsInHand = Math.max(0, p.burnsInHand + delta);
      break;
  }
  appendLog(next, `Manual adjust: ${p.name} ${stat} ${delta >= 0 ? `+${delta}` : delta}.`);
  checkCombatEnd(next);
  return next;
}

export function adjustEnemyStat(
  state: CombatState,
  enemyId: string,
  stat: 'hp' | 'block' | 'strength' | 'weak' | 'vulnerable' | 'poison' | 'cubeIndex',
  delta: number,
): CombatState {
  const next = cloneState(state);
  const e = findEnemy(next, enemyId);
  switch (stat) {
    case 'hp': {
      e.hp = Math.max(0, Math.min(e.maxHp, e.hp + delta));
      if (e.hp === 0 && !e.dead) {
        handleEnemyDeathTriggers(next, e, null);
      } else if (e.hp > 0 && e.dead) {
        e.dead = false;
      }
      break;
    }
    case 'block':
      e.block = clampEnemyBlock(e.block + delta);
      break;
    case 'strength':
      e.strength = Math.max(0, e.strength + delta);
      break;
    case 'weak':
      e.weak = clampWeak(e.weak + delta);
      break;
    case 'vulnerable':
      e.vulnerable = clampVulnerable(e.vulnerable + delta);
      break;
    case 'poison': {
      if (delta > 0) {
        const addable = computeAddablePoison(next.enemies, delta);
        e.poison += addable;
      } else {
        e.poison = Math.max(0, e.poison + delta);
      }
      break;
    }
    case 'cubeIndex':
      e.cubeIndex = Math.max(0, e.cubeIndex + delta);
      break;
  }
  appendLog(next, `Manual adjust: ${e.name} ${stat} ${delta >= 0 ? `+${delta}` : delta}.`);
  checkCombatEnd(next);
  return next;
}

// ============================================================================
// End of Player Turn (Poison, Burn, Metallicize, End-of-Turn Relics)
// ============================================================================

export interface EndOfTurnPreviewItem {
  category: 'poison' | 'burn' | 'power' | 'relic';
  summary: string;
}

export function previewEndOfTurn(state: CombatState, catalog: EngineCatalog): EndOfTurnPreviewItem[] {
  const items: EndOfTurnPreviewItem[] = [];

  for (const enemy of state.enemies) {
    if (!enemy.dead && enemy.poison > 0) {
      const lethal = enemy.poison >= enemy.hp ? ' (LETHAL — dies before Enemy Turn!)' : '';
      items.push({
        category: 'poison',
        summary: `${enemy.name} loses ${enemy.poison} HP from Poison (ignores Block)${lethal}`,
      });
    }
  }

  for (const player of state.players) {
    if (player.powers.metallicize) {
      items.push({
        category: 'power',
        summary: `${player.name} (Metallicize): +${player.powers.metallicize} Block`,
      });
    }
    if (player.powers.combust) {
      items.push({
        category: 'power',
        summary: `${player.name} (Combust): Lose 1 HP, deal ${player.powers.combust} damage to Row ${player.row + 1}`,
      });
    }
    if (player.powers.well_laid_plans) {
      items.push({
        category: 'power',
        summary: `${player.name} (Well-Laid Plans): Retain up to ${player.powers.well_laid_plans} card(s)`,
      });
    }
    if (player.burnsInHand > 0) {
      items.push({
        category: 'burn',
        summary: `${player.name}: ${player.burnsInHand} Burn(s) in hand → take ${player.burnsInHand} damage (blockable)`,
      });
    }
    for (const relicId of player.relicIds) {
      const relic = catalog.relics[relicId];
      if (relic?.trigger === 'end_of_turn') {
        items.push({
          category: 'relic',
          summary: `${player.name} (${relic.name}): ${relic.text}`,
        });
      }
    }
  }

  return items;
}

/**
 * Transitions from PLAYER_PLAY into Step 4 (END_OF_TURN) preview state without applying effects yet.
 */
export function enterEndOfTurnPhase(state: CombatState): CombatState {
  const next = cloneState(state);
  next.phase = 'END_OF_TURN';
  return next;
}

/**
 * Steps back from END_OF_TURN into PLAYER_PLAY (in case a player forgot to play a card).
 */
export function returnToPlayerPlay(state: CombatState): CombatState {
  const next = cloneState(state);
  if (next.phase === 'END_OF_TURN') {
    next.phase = 'PLAYER_PLAY';
  }
  return next;
}

/**
 * Resolves End of Player Turn (Rules v2.27 p. 12 & 17):
 * - Poison deals HP loss to enemies (ignores Block, tokens stay until death).
 * - Metallicize / End-of-turn powers & relics trigger (e.g. Orichalcum if 0 Block).
 * - Burn cards in hand deal 1 blockable damage each.
 * - Clears per-turn buffs (Rage) and temporary Strength (Flex).
 * - Advances to ENEMY_TURN and clears leftover Enemy Block (preserving Mode Shift 0-Block snapshot).
 */
export function resolveEndOfPlayerTurn(state: CombatState, catalog: EngineCatalog): CombatState {
  const next = cloneState(state);
  next.phase = 'END_OF_TURN';

  // 1. Player beneficial End-of-Turn powers/relics first (players choose order; Block before Burn is optimal!)
  for (const player of next.players) {
    if (player.powers.metallicize) {
      player.block = clampPlayerBlock(player.block + player.powers.metallicize);
      appendLog(next, `${player.name} (Metallicize): +${player.powers.metallicize} Block (now ${player.block}).`);
    }

    for (const relicId of player.relicIds) {
      const relic = catalog.relics[relicId];
      if (relic?.trigger === 'end_of_turn') {
        if (relic.id === 'orichalcum') {
          if (player.block === 0) {
            player.block = clampPlayerBlock(player.block + 1);
            appendLog(next, `${player.name} (Orichalcum): 0 Block → +1 Block.`);
          }
        } else if (relic.effects) {
          for (const ef of relic.effects) {
            applyPlayerEffect(next, player, ef, { targetRow: player.row, targetPlayerId: player.id }, relic.name, catalog);
          }
        }
      }
    }

    // Combust: Lose 1 HP, deal X non-Hit damage to player's row
    if (player.powers.combust) {
      applyPlayerEffect(next, player, { type: 'lose_hp', amount: 1, target: 'self' }, {}, 'Combust', catalog);
      applyPlayerEffect(
        next,
        player,
        { type: 'direct_damage', damage: player.powers.combust, target: 'row_aoe' },
        { targetRow: player.row },
        'Combust',
        catalog,
      );
    }

    // Burn cards in hand: 1 blockable damage each
    if (player.burnsInHand > 0) {
      for (let i = 0; i < player.burnsInHand; i++) {
        const res = applyBlockableDamage(player.block, player.hp, 1);
        player.block = res.newBlock;
        player.hp = res.newHp;
      }
      appendLog(
        next,
        `${player.name} took ${player.burnsInHand} Burn damage (Block ${player.block}, HP ${player.hp}/${player.maxHp}).`,
      );
      player.burnsInHand = 0;
    }

    // Clear player-turn-only powers and temporary Strength (Flex / Flex Potion)
    delete player.powers.rage_turn;
    if (player.tempStrengthLoss > 0) {
      player.strength = clampPlayerStrength(player.strength - player.tempStrengthLoss);
      appendLog(next, `${player.name}: lost ${player.tempStrengthLoss} temporary Strength (now ${player.strength}).`);
      player.tempStrengthLoss = 0;
    }
  }

  // 2. Poison HP loss on all living enemies (bypasses Block, NEVER ticks down!)
  for (const enemy of next.enemies) {
    if (!enemy.dead && enemy.poison > 0) {
      const res = applyDirectHpLoss(enemy.block, enemy.hp, enemy.poison);
      enemy.hp = res.newHp;
      appendLog(
        next,
        `Poison → ${enemy.name}: loses ${res.hpLost} HP (${enemy.hp}/${enemy.maxHp} HP; ${enemy.poison} Poison remains).`,
      );
      if (res.killed) {
        handleEnemyDeathTriggers(next, enemy, null, catalog);
      }
    }
  }

  if (!checkCombatEnd(next)) {
    next.phase = 'ENEMY_TURN';
    next.enemyTurnBlockCleared = false;
    next.resolvedEnemyIds = [];
    next.modeShiftReadyIds = next.enemies.filter((e) => !e.dead && e.block === 0).map((e) => e.instanceId);
  }
  return next;
}

// ============================================================================
// Enemy Turn (Remove Enemy Block -> Enemy Actions -> Move Cube Actions -> Next Round)
// ============================================================================

/**
 * Sorts living enemies into strict Rules v2.27 p. 13 execution order:
 * 1. Normal enemies (non-actsLast): highest row (0) -> lowest row, left-to-right.
 * 2. "acts last" enemies: same row/left-to-right order.
 * 3. Bosses: ALWAYS last.
 */
export function getEnemyExecutionOrder(enemies: readonly EnemyInstance[]): EnemyInstance[] {
  return enemies
    .filter((e) => !e.dead)
    .sort((a, b) => {
      const aIsBoss = a.location === 'boss' ? 1 : 0;
      const bIsBoss = b.location === 'boss' ? 1 : 0;
      if (aIsBoss !== bIsBoss) return aIsBoss - bIsBoss;

      const aLast = a.actsLast ? 1 : 0;
      const bLast = b.actsLast ? 1 : 0;
      if (aLast !== bLast) return aLast - bLast;

      const aRow = a.location === 'boss' ? 999 : a.location;
      const bRow = b.location === 'boss' ? 999 : b.location;
      if (aRow !== bRow) return aRow - bRow;

      return a.positionInRow - b.positionInRow;
    });
}

export interface EnemyActionPreview {
  enemyId: string;
  enemyName: string;
  actionLabel: string;
  skippedByModeShift?: boolean;
  details: string[];
}

export function previewEnemyTurn(state: CombatState, catalog: EngineCatalog): EnemyActionPreview[] {
  const ordered = getEnemyExecutionOrder(state.enemies);
  const previews: EnemyActionPreview[] = [];

  for (const enemy of ordered) {
    const def = catalog.enemies[enemy.defId];
    if (!def) continue;
    const action = getEnemyCurrentAction(enemy, def, state.dieRoll);
    if (!action) continue;

    // Guardian Mode Shift check: starts turn with no Block while on Mode Shift action
    const isModeShiftSkip =
      enemy.activeAbilities.includes('mode_shift') &&
      action.id.includes('mode_shift') &&
      enemy.block === 0;

    if (isModeShiftSkip) {
      previews.push({
        enemyId: enemy.instanceId,
        enemyName: enemy.name,
        actionLabel: action.label,
        skippedByModeShift: true,
        details: ['No Block remaining — skips attack and enters Defensive Mode at start of next round!'],
      });
      continue;
    }

    const details: string[] = [];
    for (const ef of action.effects) {
      if (ef.type === 'hit') {
        const hits = ef.hits ?? 1;
        const targets =
          ef.target === 'all_players'
            ? state.players
            : state.players.filter((p) => p.row === enemy.location);
        for (const p of targets) {
          const calc = calculateHitDamage({
            baseDamage: ef.damage,
            hits,
            attackerStrength: enemy.strength,
            attackerWeak: enemy.weak,
            targetVulnerable: p.vulnerable,
          });
          details.push(
            `Attacks ${p.name}: ${calc.finalPerHit}×${calc.hits} = ${calc.totalDamage} dmg` +
              (calc.weakAndVulnerableCancelled
                ? ' (Weak & Vuln cancel)'
                : calc.vulnerableApplied
                  ? ' (2× Vuln)'
                  : calc.weakApplied
                    ? ' (-1 Weak)'
                    : ''),
          );
        }
      } else if (ef.type === 'gain_block') {
        const amt = ef.perPlayer ? ef.amount * state.players.length : ef.amount;
        details.push(`Gains ${amt} Block`);
      } else if (ef.type === 'gain_strength') {
        details.push(`Gains +${ef.amount} Strength`);
      } else if (ef.type === 'apply_status') {
        details.push(`Applies ${ef.amount} ${ef.status} to ${ef.target === 'all_players' ? 'all players' : 'row player'}`);
      } else if (ef.type === 'add_status_card') {
        details.push(`Adds ${ef.count} ${ef.card} card(s) to ${ef.target === 'all_players' ? 'all players' : 'row player'}`);
      } else if (ef.type === 'enable_ability') {
        details.push(`Activates ${ef.abilityId}`);
      } else if (ef.type === 'noop') {
        details.push(ef.label);
      }
    }

    previews.push({
      enemyId: enemy.instanceId,
      enemyName: enemy.name,
      actionLabel: action.label,
      details,
    });
  }

  return previews;
}

function ensureEnemyBlockCleared(next: CombatState): Set<string> {
  if (!next.enemyTurnBlockCleared) {
    const zeroBlockIds =
      next.modeShiftReadyIds ??
      next.enemies.filter((e) => !e.dead && e.block === 0).map((e) => e.instanceId);
    next.modeShiftReadyIds = zeroBlockIds;

    let clearedAny = false;
    for (const enemy of next.enemies) {
      if (!enemy.dead && enemy.block > 0) {
        enemy.block = 0;
        clearedAny = true;
      }
    }
    next.enemyTurnBlockCleared = true;
    next.resolvedEnemyIds = next.resolvedEnemyIds ?? [];
    if (clearedAny) {
      appendLog(next, 'Enemy Turn: Removed leftover enemy Block.');
    }
  }
  return new Set(next.modeShiftReadyIds ?? []);
}

function executeOneEnemyOnState(
  next: CombatState,
  enemy: EnemyInstance,
  catalog: EngineCatalog,
  hadNoBlockAtStart: Set<string>,
): void {
  if (enemy.dead) return;
  const def = catalog.enemies[enemy.defId];
  if (!def) return;
  const action = getEnemyCurrentAction(enemy, def, next.dieRoll);
  if (!action) return;

  // Mode Shift check (The Guardian, p. 15)
  if (
    enemy.activeAbilities.includes('mode_shift') &&
    action.id.includes('mode_shift') &&
    hadNoBlockAtStart.has(enemy.instanceId)
  ) {
    enemy.pendingModeId = 'defensive';
    appendLog(
      next,
      `${enemy.name} triggers Mode Shift (0 Block): skips ${action.label} and will enter Defensive Mode at start of next round!`,
    );
    return;
  }

  for (const ef of action.effects) {
    switch (ef.type) {
      case 'hit': {
        const hits = ef.hits ?? 1;
        const targets =
          ef.target === 'all_players'
            ? next.players
            : next.players.filter((p) => p.row === enemy.location);
        const initialWeak = enemy.weak;
        let consumedWeak = false;

        for (const player of targets) {
          const calc = calculateHitDamage({
            baseDamage: ef.damage,
            hits,
            attackerStrength: enemy.strength,
            attackerWeak: initialWeak,
            targetVulnerable: player.vulnerable,
          });
          const res = applyBlockableDamage(player.block, player.hp, calc.totalDamage);
          player.block = res.newBlock;
          player.hp = res.newHp;

          if (calc.consumeAttackerWeak) consumedWeak = true;
          if (calc.consumeTargetVulnerable) {
            player.vulnerable = clampVulnerable(player.vulnerable - 1);
          }

          appendLog(
            next,
            `${enemy.name} hits ${player.name}: ${calc.finalPerHit}×${calc.hits} = ${calc.totalDamage} dmg ` +
              `(blocked ${res.blockedAmount}, -${res.hpLost} HP → ${player.hp}/${player.maxHp} HP).`,
          );

          // Flame Barrier retaliation
          if (player.powers.flame_barrier_turn && !enemy.dead) {
            const fbDmg = player.powers.flame_barrier_turn;
            const fbRes = applyBlockableDamage(enemy.block, enemy.hp, fbDmg);
            enemy.block = fbRes.newBlock;
            enemy.hp = fbRes.newHp;
            appendLog(
              next,
              `${player.name} (Flame Barrier): deals ${fbDmg} damage to ${enemy.name} (${enemy.hp}/${enemy.maxHp} HP).`,
            );
            if (fbRes.killed) {
              handleEnemyDeathTriggers(next, enemy, player, catalog);
            }
          }
        }

        if (consumedWeak && !enemy.dead) {
          enemy.weak = clampWeak(enemy.weak - 1);
        }
        break;
      }

      case 'gain_block': {
        const amt = ef.perPlayer ? ef.amount * next.players.length : ef.amount;
        enemy.block = clampEnemyBlock(enemy.block + amt);
        appendLog(next, `${enemy.name} gains ${amt} Block (now ${enemy.block}).`);
        break;
      }

      case 'gain_strength': {
        const targets =
          ef.target === 'all_enemies' ? next.enemies.filter((e) => !e.dead) : [enemy];
        for (const t of targets) {
          t.strength += ef.amount;
          appendLog(next, `${t.name} gains +${ef.amount} Strength (now ${t.strength}).`);
        }
        break;
      }

      case 'apply_status': {
        const targets =
          ef.target === 'all_players'
            ? next.players
            : next.players.filter((p) => p.row === enemy.location);
        for (const p of targets) {
          if (ef.status === 'vulnerable') {
            p.vulnerable = clampVulnerable(p.vulnerable + ef.amount);
            appendLog(next, `${enemy.name} applies ${ef.amount} Vulnerable to ${p.name} (now ${p.vulnerable}).`);
          } else {
            p.weak = clampWeak(p.weak + ef.amount);
            appendLog(next, `${enemy.name} applies ${ef.amount} Weak to ${p.name} (now ${p.weak}).`);
          }
        }
        break;
      }

      case 'add_status_card': {
        if (ef.card === 'burn' || ef.card === 'slimed') {
          next.activeStatusMode = ef.card;
        }
        const targets =
          ef.target === 'all_players'
            ? next.players
            : next.players.filter((p) => p.row === enemy.location);
        for (const p of targets) {
          const dest = ef.card === 'daze' ? 'top of draw pile' : 'top of discard pile';
          appendLog(next, `${enemy.name} gives ${p.name} ${ef.count} ${ef.card} card(s) (${dest}).`);
        }
        break;
      }

      case 'enable_ability': {
        if (!enemy.activeAbilities.includes(ef.abilityId)) {
          enemy.activeAbilities.push(ef.abilityId);
        }
        appendLog(next, `${enemy.name} activates ${ef.abilityId}!`);
        break;
      }

      case 'switch_mode': {
        if (ef.atStartOfNextRound) {
          enemy.pendingModeId = ef.modeId;
          appendLog(next, `${enemy.name} will switch to ${ef.modeId} mode at start of next round.`);
        } else {
          enemy.activeModeId = ef.modeId;
          enemy.cubeIndex = 0;
          appendLog(next, `${enemy.name} switches to ${ef.modeId} mode.`);
        }
        break;
      }

      case 'summon': {
        const summonDef = catalog.enemies[ef.enemyDefId];
        if (summonDef) {
          const count = ef.count ?? 1;
          const row = enemy.location === 'boss' ? 0 : enemy.location;
          const maxPos = next.enemies
            .filter((e) => e.location === row)
            .reduce((m, e) => Math.max(m, e.positionInRow), -1);
          for (let i = 0; i < count; i++) {
            const id = `summon_${next.round}_${next.enemies.length + 1}`;
            next.enemies.push(
              createEnemyInstanceFromDef(
                summonDef,
                next.players.length,
                { defId: ef.enemyDefId, location: row, positionInRow: maxPos + 1 + i },
                id,
              ),
            );
          }
          appendLog(next, `${enemy.name} summons ${count}× ${summonDef.name}!`);
        }
        break;
      }

      case 'noop': {
        appendLog(next, `${enemy.name}: ${ef.label}`);
        break;
      }
    }
  }
}

function finalizeEnemyTurnAndStartNextRound(next: CombatState, catalog: EngineCatalog): void {
  // 3. Move Cube Actions (Rules v2.27 p. 13: slide down, wrap to topmost RED slot)
  for (const enemy of next.enemies) {
    if (enemy.dead) continue;
    const def = catalog.enemies[enemy.defId];
    if (!def) continue;
    if (def.behavior.kind === 'cube') {
      enemy.cubeIndex = advanceCubeSlot(def.behavior.slots, enemy.cubeIndex);
    } else if (def.behavior.kind === 'modes') {
      const modeId = enemy.activeModeId ?? def.behavior.initialModeId;
      const mode = def.behavior.modes[modeId];
      if (mode) {
        enemy.cubeIndex = advanceCubeSlot(mode.slots, enemy.cubeIndex);
      }
    }
  }

  // 4. Begin Next Combat Round (Start of Player Turn: Reset Energy=3, Block=0 unless retained)
  next.round += 1;
  next.dieRoll = null;
  next.phase = 'AWAIT_DIE_ROLL';
  next.enemyTurnBlockCleared = false;
  next.resolvedEnemyIds = [];
  next.modeShiftReadyIds = [];

  for (const player of next.players) {
    const keepsBlock = Boolean(player.powers.barricade || player.powers.blur_turn);
    if (!keepsBlock) {
      player.block = 0;
    }
    delete player.powers.blur_turn;
    delete player.powers.flame_barrier_turn;
    player.energy = BASE_TURN_ENERGY;
    player.copyNextAttack = 0;
    player.copyNextSkill = 0;
  }

  appendLog(next, `--- Round ${next.round} Start: Reset Energy to 3 & Block to 0, draw 5 cards, roll the die! ---`);
}

/**
 * Returns the next unresolved living enemy in strict Rules v2.27 execution order.
 */
export function getNextUnresolvedEnemy(state: CombatState): EnemyInstance | null {
  const resolved = new Set(state.resolvedEnemyIds ?? []);
  const ordered = getEnemyExecutionOrder(state.enemies);
  return ordered.find((e) => !resolved.has(e.instanceId)) ?? null;
}

/**
 * Resolves the NEXT single enemy in Rules v2.27 order (great for sequential tabletop stepping!).
 * Once the last enemy resolves, automatically advances Cube tracks & starts the next Round.
 */
export function resolveNextEnemyAction(state: CombatState, catalog: EngineCatalog): CombatState {
  const next = cloneState(state);
  next.phase = 'ENEMY_TURN';

  const hadNoBlock = ensureEnemyBlockCleared(next);
  const nextEnemy = getNextUnresolvedEnemy(next);

  if (!nextEnemy) {
    finalizeEnemyTurnAndStartNextRound(next, catalog);
    return next;
  }

  executeOneEnemyOnState(next, nextEnemy, catalog, hadNoBlock);
  next.resolvedEnemyIds = [...(next.resolvedEnemyIds ?? []), nextEnemy.instanceId];

  if (checkCombatEnd(next)) {
    return next;
  }

  // If no more unresolved enemies remain, finish Enemy Turn & start Next Round!
  if (!getNextUnresolvedEnemy(next)) {
    finalizeEnemyTurnAndStartNextRound(next, catalog);
  }
  return next;
}

/**
 * Resolves all remaining enemies in the Enemy Turn and prepares the next Player Turn.
 */
export function resolveEnemyTurn(state: CombatState, catalog: EngineCatalog): CombatState {
  const next = cloneState(state);
  next.phase = 'ENEMY_TURN';

  const hadNoBlock = ensureEnemyBlockCleared(next);
  const resolved = new Set(next.resolvedEnemyIds ?? []);
  const ordered = getEnemyExecutionOrder(next.enemies);

  for (const enemy of ordered) {
    if (enemy.dead || resolved.has(enemy.instanceId)) continue;
    executeOneEnemyOnState(next, enemy, catalog, hadNoBlock);
    next.resolvedEnemyIds = [...(next.resolvedEnemyIds ?? []), enemy.instanceId];

    if (checkCombatEnd(next)) {
      return next;
    }
  }

  finalizeEnemyTurnAndStartNextRound(next, catalog);
  return next;
}

/**
 * Applies End-of-Combat cleanup & character abilities (e.g., Ironclad Burning Blood: Heal 1 HP).
 */
export function resolveEndOfCombat(state: CombatState): CombatState {
  const next = cloneState(state);
  for (const player of next.players) {
    if (player.character === 'ironclad' && player.hp > 0) {
      const prev = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 1);
      if (player.hp > prev) {
        appendLog(next, `${player.name} (Burning Blood): healed 1 HP at end of combat (${player.hp}/${player.maxHp} HP).`);
      }
    }
    player.block = 0;
    player.energy = BASE_TURN_ENERGY;
    player.strength = 0;
    player.weak = 0;
    player.vulnerable = 0;
    player.shivs = 0;
    player.powers = {};
    player.copyNextAttack = 0;
    player.copyNextSkill = 0;
    player.usedRelicIds = [];
    player.burnsInHand = 0;
  }
  return next;
}
