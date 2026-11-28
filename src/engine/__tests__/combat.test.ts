import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  adjustEnemyStat,
  adjustPlayerStat,
  createCombat,
  enterEndOfTurnPhase,
  getEnemyExecutionOrder,
  getNextUnresolvedEnemy,
  getTriggeredDieRelics,
  playCard,
  previewEndOfTurn,
  previewEnemyTurn,
  quickAttack,
  resolveEndOfCombat,
  resolveEndOfPlayerTurn,
  resolveEnemyTurn,
  resolveNextEnemyAction,
  resolveStartOfTurnTriggers,
  returnToPlayerPlay,
  setDieRoll,
  useShiv,
} from '../combat.ts';
import {
  advanceCubeSlot,
  applyBlockableDamage,
  applyDirectHpLoss,
  calculateHitDamage,
  computeShivGain,
} from '../math.ts';
import { canRedo, canUndo, createHistory, pushHistory, redoHistory, undoHistory } from '../history.ts';
import { VERIFIED_ACT1_ENEMIES, VERIFIED_CARDS, VERIFIED_CATALOG } from '../../data/verified-core.ts';

describe('Combat Math (Rules v2.27 strictly — no video-game rules)', () => {
  it('adds Strength BEFORE Vulnerable 2x doubling and applies to every hit in multi-hits', () => {
    // Rulebook p. 14 & p. 24: Twin Strike (1x2) with +2 Strength vs Vulnerable -> (1+2)*2 = 6 per hit = 12 total
    const calc = calculateHitDamage({
      baseDamage: 1,
      hits: 2,
      attackerStrength: 2,
      attackerWeak: 0,
      targetVulnerable: 1,
    });
    assert.equal(calc.modifiedPerHit, 3);
    assert.equal(calc.finalPerHit, 6);
    assert.equal(calc.totalDamage, 12);
    assert.equal(calc.vulnerableApplied, true);
    assert.equal(calc.consumeTargetVulnerable, true);
    assert.equal(calc.consumeAttackerWeak, false);
  });

  it('Heavy Blade multiplies Strength by 3 before Vulnerable doubling', () => {
    // Base 3 + (2 STR * 3) = 9, then 2x Vulnerable = 18
    const calc = calculateHitDamage({
      baseDamage: 3,
      hits: 1,
      attackerStrength: 2,
      strengthMultiplier: 3,
      attackerWeak: 0,
      targetVulnerable: 1,
    });
    assert.equal(calc.finalPerHit, 18);
  });

  it('Weak reduces EACH hit by -1 (floored at 0)', () => {
    const calc = calculateHitDamage({
      baseDamage: 1,
      hits: 3,
      attackerStrength: 0,
      attackerWeak: 2,
      targetVulnerable: 0,
    });
    assert.equal(calc.finalPerHit, 0);
    assert.equal(calc.totalDamage, 0);
    assert.equal(calc.weakApplied, true);
    assert.equal(calc.consumeAttackerWeak, true);
  });

  it('Weak vs Vulnerable CANCEL EACH OTHER OUT completely (no -1, no 2x) and consume 1 of each', () => {
    // Rulebook p. 24: Weak attacker vs Vulnerable target = unaffected by both
    const calc = calculateHitDamage({
      baseDamage: 2,
      hits: 2,
      attackerStrength: 1,
      attackerWeak: 1,
      targetVulnerable: 2,
    });
    assert.equal(calc.weakAndVulnerableCancelled, true);
    assert.equal(calc.finalPerHit, 3); // (2 + 1 STR), neither -1 nor *2
    assert.equal(calc.totalDamage, 6);
    assert.equal(calc.consumeAttackerWeak, true);
    assert.equal(calc.consumeTargetVulnerable, true);
  });

  it('distinguishes blockable damage from Lose X HP (which ignores Block)', () => {
    const blocked = applyBlockableDamage(3, 10, 5);
    assert.equal(blocked.newBlock, 0);
    assert.equal(blocked.newHp, 8);

    const hpLoss = applyDirectHpLoss(10, 10, 4);
    assert.equal(hpLoss.newBlock, 10); // Block untouched!
    assert.equal(hpLoss.newHp, 6);
  });

  it('tracks Shiv cap of 5 and reports overflow for immediate attack or skip', () => {
    const gain = computeShivGain(4, 3);
    assert.equal(gain.newShivs, 5);
    assert.equal(gain.addedToPool, 1);
    assert.equal(gain.overflowCount, 2);
  });

  it('wraps Enemy Cube Actions to topmost RED slot, skipping Gray one-time slots', () => {
    const lagavulinSlots =
      VERIFIED_ACT1_ENEMIES.lagavulin!.behavior.kind === 'cube'
        ? VERIFIED_ACT1_ENEMIES.lagavulin!.behavior.slots
        : [];
    assert.equal(advanceCubeSlot(lagavulinSlots, 0), 1); // Gray -> Red 1
    assert.equal(advanceCubeSlot(lagavulinSlots, 1), 2); // Red 1 -> Red 2
    assert.equal(advanceCubeSlot(lagavulinSlots, 2), 3); // Red 2 -> Red 3
    assert.equal(advanceCubeSlot(lagavulinSlots, 3), 1); // Red 3 wraps to Red 1 (skips Gray 0!)
  });
});

describe('Combat State Machine, Tokens & Targeting', () => {
  it('handles AoE + Weak + Mixed Vulnerable accurately (consumes 1 Weak total)', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, weak: 2 }],
      enemies: [
        { instanceId: 'e1', defId: 'cultist', location: 0, positionInRow: 0, vulnerable: 1 },
        { instanceId: 'e2', defId: 'fungi_beast', location: 0, positionInRow: 1, vulnerable: 0 },
        { instanceId: 'boss', defId: 'the_guardian', location: 'boss', positionInRow: 0, vulnerable: 1 },
      ],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    // Cleave = AoE 2 Hit on Row 0 -> affects e1 (row 0), e2 (row 0), AND boss!
    state = playCard(state, 'p1', VERIFIED_CARDS.cleave!, { targetRow: 0 });

    const p1 = state.players[0]!;
    const e1 = state.enemies.find((e) => e.instanceId === 'e1')!;
    const e2 = state.enemies.find((e) => e.instanceId === 'e2')!;
    const boss = state.enemies.find((e) => e.instanceId === 'boss')!;

    assert.equal(p1.weak, 1); // Only 1 Weak removed for entire AoE!
    assert.equal(e1.hp, 7); // 9 - 2 (Weak & Vuln cancelled!)
    assert.equal(e1.vulnerable, 0);
    assert.equal(e2.hp, 5); // 6 - (2 - 1 Weak) = 5
    assert.equal(boss.hp, 38); // 40 - 2 (Boss ALWAYS hit by row AoE; Weak & Vuln cancelled!)
    assert.equal(boss.vulnerable, 0);
  });

  it('enforces Poison rules: End of Player Turn, bypasses Block, never ticks down, global cap 30, lethal before Enemy Turn', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Silent', character: 'silent', row: 0 }],
      enemies: [
        { instanceId: 'e1', defId: 'cultist', location: 0, hp: 4, block: 5, poison: 4 },
        { instanceId: 'e2', defId: 'jaw_worm', location: 0, hp: 8, poison: 24 },
      ],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
      initialDieRoll: 3,
    });

    // Total global poison = 28 -> trying to add 5 only adds 2 (cap 30!)
    state = adjustEnemyStat(state, 'e2', 'poison', 5);
    assert.equal(state.enemies.find((e) => e.instanceId === 'e2')!.poison, 26);

    const preview = previewEndOfTurn(state, VERIFIED_CATALOG);
    assert.ok(preview.some((p) => p.summary.includes('LETHAL')));

    // Resolve End of Player Turn -> e1 dies through 5 Block, e2 dies too -> VICTORY before Enemy Turn!
    state = resolveEndOfPlayerTurn(state, VERIFIED_CATALOG);
    assert.equal(state.phase, 'VICTORY');
    assert.equal(state.players[0]!.hp, 9); // Took 0 enemy damage because Poison killed them first!
  });

  it('keeps Poison tokens on surviving enemies across rounds (does NOT tick down)', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Silent', character: 'silent', row: 0 }],
      enemies: [{ instanceId: 'e1', defId: 'cultist', location: 0, hp: 9, poison: 2 }],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
      initialDieRoll: 1,
    });

    state = resolveEndOfPlayerTurn(state, VERIFIED_CATALOG);
    const e1 = state.enemies[0]!;
    assert.equal(e1.hp, 7);
    assert.equal(e1.poison, 2); // Still 2!
  });

  it('treats each Shiv as a separate Attack (consumes Vulnerable/Weak per Shiv)', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Silent', character: 'silent', row: 0, strength: 1, shivs: 2 }],
      enemies: [{ instanceId: 'e1', defId: 'cultist', location: 0, hp: 9, vulnerable: 1 }],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    // Shiv 1: (1 + 1 STR) * 2 Vuln = 4 dmg -> HP 5, Vuln -> 0
    state = useShiv(state, 'p1', 'e1');
    assert.equal(state.enemies[0]!.hp, 5);
    assert.equal(state.enemies[0]!.vulnerable, 0);
    assert.equal(state.players[0]!.shivs, 1);

    // Shiv 2: (1 + 1 STR) = 2 dmg (no longer Vulnerable!) -> HP 3
    state = useShiv(state, 'p1', 'e1');
    assert.equal(state.enemies[0]!.hp, 3);
    assert.equal(state.players[0]!.shivs, 0);
  });

  it('enforces Token Caps: Energy max 6, Block max 20, Strength max 8, Vuln/Weak max 3', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0 }],
      enemies: [{ instanceId: 'e1', defId: 'cultist', location: 0 }],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    state = adjustPlayerStat(state, 'p1', 'energy', 20);
    state = adjustPlayerStat(state, 'p1', 'block', 50);
    state = adjustPlayerStat(state, 'p1', 'strength', 20);
    state = adjustPlayerStat(state, 'p1', 'vulnerable', 10);
    state = adjustPlayerStat(state, 'p1', 'weak', 10);

    const p1 = state.players[0]!;
    assert.equal(p1.energy, 6);
    assert.equal(p1.block, 20);
    assert.equal(p1.strength, 8);
    assert.equal(p1.vulnerable, 3);
    assert.equal(p1.weak, 3);
  });

  it('resolves Playing Copies FIRST (0 Energy, same X, separate Vulnerable)', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, energy: 3 }],
      enemies: [{ instanceId: 'e1', defId: 'cultist', location: 0, hp: 9 }],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    // Double Tap (1 Energy) -> Bash (2 Energy):
    // Copy plays FIRST: 2 dmg -> HP 7, applies 1 Vuln!
    // Original plays SECOND: 2 * 2 Vuln = 4 dmg -> HP 3, removes 1 Vuln, then applies 1 Vuln!
    state = playCard(state, 'p1', VERIFIED_CARDS.double_tap!);
    state = playCard(state, 'p1', VERIFIED_CARDS.bash!, { targetEnemyId: 'e1' });

    assert.equal(state.players[0]!.energy, 0);
    assert.equal(state.enemies[0]!.hp, 3);
    assert.equal(state.enemies[0]!.vulnerable, 1);
  });
});

describe('Enemy Order, Die Relics, Special Abilities & Boss Modes', () => {
  it('executes enemies highest row -> lowest row, left -> right, acts_last after normal, Boss ALWAYS last', () => {
    const state = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0 },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1 },
      ],
      enemies: [
        { instanceId: 'boss', defId: 'the_guardian', location: 'boss', positionInRow: 0 },
        { instanceId: 'r1_left', defId: 'cultist', location: 1, positionInRow: 0 },
        { instanceId: 'r0_last', defId: 'spike_slime', location: 0, positionInRow: 0 }, // actsLast = true!
        { instanceId: 'r0_right', defId: 'fungi_beast', location: 0, positionInRow: 1 },
      ],
      catalog: VERIFIED_CATALOG,
    });

    const order = getEnemyExecutionOrder(state.enemies).map((e) => e.instanceId);
    assert.deepEqual(order, ['r0_right', 'r1_left', 'r0_last', 'boss']);
  });

  it('triggers Die Relics & Start-of-Combat Relics on Die Roll', () => {
    let state = createCombat({
      players: [
        {
          id: 'p1',
          name: 'Ironclad',
          character: 'ironclad',
          row: 0,
          relicIds: ['anchor', 'happy_flower', 'ink_bottle'],
        },
      ],
      enemies: [{ instanceId: 'e1', defId: 'fungi_beast', location: 0 }],
      catalog: VERIFIED_CATALOG,
    });

    const triggered = getTriggeredDieRelics(state, 3, VERIFIED_CATALOG);
    assert.deepEqual(
      triggered.map((t) => t.relic.id),
      ['happy_flower'],
    );

    state = setDieRoll(state, 3, VERIFIED_CATALOG);
    state = resolveStartOfTurnTriggers(state, VERIFIED_CATALOG);
    assert.equal(state.phase, 'PLAYER_PLAY');
    assert.equal(state.players[0]!.block, 2); // Anchor
    assert.equal(state.players[0]!.energy, 4); // 3 base + 1 Happy Flower!
  });

  it('Gremlin Nob activates Enraged on Turn 1 Enemy Turn, then punishes Skills AFTER Skill resolves', () => {
    let state = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0 },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1 },
      ],
      enemies: [{ instanceId: 'nob', defId: 'gremlin_nob', location: 1 }],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
      initialDieRoll: 2,
    });

    // 2 players -> Gremlin Nob starts at 28 HP, NOT enraged yet on Turn 1!
    assert.equal(state.enemies[0]!.maxHp, 28);
    state = playCard(state, 'p1', VERIFIED_CARDS.ironclad_defend!);
    assert.equal(state.players[0]!.hp, 10);
    assert.equal(state.players[0]!.block, 1);

    // End Turn 1 -> Nob activates Enraged and advances cube to Red slot (AoE 3 Hit)
    state = resolveEndOfPlayerTurn(state, VERIFIED_CATALOG);
    state = resolveEnemyTurn(state, VERIFIED_CATALOG);
    assert.equal(state.round, 2);
    assert.ok(state.enemies[0]!.activeAbilities.includes('enraged'));
    assert.equal(state.enemies[0]!.cubeIndex, 1);

    // Round 2: Ironclad plays Defend (1 Block) -> Enraged fires AFTER Defend resolves, so Block absorbs the 1 dmg!
    state = setDieRoll(state, 4, VERIFIED_CATALOG);
    state = resolveStartOfTurnTriggers(state, VERIFIED_CATALOG);
    state = playCard(state, 'p1', VERIFIED_CARDS.ironclad_defend!);
    assert.equal(state.players[0]!.block, 0); // 1 Block absorbed the 1 Enraged damage!
    assert.equal(state.players[0]!.hp, 10);
  });

  it('The Guardian triggers Mode Shift when Block broken to 0, skips 6 Hit, and activates Sharp Hide next round', () => {
    let state = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0 },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1 },
      ],
      enemies: [
        {
          instanceId: 'guardian',
          defId: 'the_guardian',
          location: 'boss',
          cubeIndex: 1, // Mode Shift: AoE 6 Hit slot
          block: 2,
        },
      ],
      catalog: VERIFIED_CATALOG,
      startingRound: 2,
      startingPhase: 'PLAYER_PLAY',
      initialDieRoll: 1,
    });

    // 2 players -> Guardian has 80 HP
    assert.equal(state.enemies[0]!.maxHp, 80);

    // Break Guardian's 2 Block using Quick Attack (2 dmg)
    state = quickAttack(state, 'p1', { baseDamage: 2, target: 'single_enemy', targetEnemyId: 'guardian' });
    assert.equal(state.enemies[0]!.block, 0);

    const preview = previewEnemyTurn(state, VERIFIED_CATALOG);
    assert.equal(preview[0]!.skippedByModeShift, true);

    // Enemy Turn: Guardian skips 6 Hit and schedules Defensive Mode for Round 3!
    state = resolveEndOfPlayerTurn(state, VERIFIED_CATALOG);
    state = resolveEnemyTurn(state, VERIFIED_CATALOG);
    assert.equal(state.players[0]!.hp, 10);
    assert.equal(state.players[1]!.hp, 9);

    // Round 3 Start: Guardian enters Defensive Mode (cubeIndex=0, sharp_hide active)
    state = setDieRoll(state, 2, VERIFIED_CATALOG);
    state = resolveStartOfTurnTriggers(state, VERIFIED_CATALOG);
    assert.equal(state.enemies[0]!.activeModeId, 'defensive');
    assert.equal(state.enemies[0]!.cubeIndex, 0);
    assert.ok(state.enemies[0]!.activeAbilities.includes('sharp_hide'));

    // Playing an Attack triggers Sharp Hide (1 blockable damage)
    state = playCard(state, 'p1', VERIFIED_CARDS.ironclad_strike!, { targetEnemyId: 'guardian' });
    assert.equal(state.players[0]!.hp, 9);
  });

  it('Fungi Beast Spore Cloud & Green Louse Curl Up & Burn blocking & Burning Blood End of Combat', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, hp: 7, block: 1, burnsInHand: 1 }],
      enemies: [
        { instanceId: 'fungi', defId: 'fungi_beast', location: 0, hp: 2 },
        { instanceId: 'louse', defId: 'green_louse', location: 0, hp: 3 },
      ],
      catalog: VERIFIED_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    // Hit Green Louse for 1 -> triggers Curl Up (+2 Block) once!
    state = playCard(state, 'p1', VERIFIED_CARDS.ironclad_strike!, { targetEnemyId: 'louse' });
    assert.equal(state.enemies[1]!.hp, 2);
    assert.equal(state.enemies[1]!.block, 2);
    assert.equal(state.enemies[1]!.curlUpTriggered, true);

    // Kill Fungi Beast -> triggers Spore Cloud (Ironclad gets 1 Vulnerable)
    state = playCard(state, 'p1', VERIFIED_CARDS.bash!, { targetEnemyId: 'fungi' });
    assert.equal(state.enemies[0]!.dead, true);
    assert.equal(state.players[0]!.vulnerable, 1);

    // End of Player Turn: Burn (1 dmg) is absorbed by Ironclad's 1 Block!
    state = resolveEndOfPlayerTurn(state, VERIFIED_CATALOG);
    assert.equal(state.players[0]!.hp, 7);
    assert.equal(state.players[0]!.block, 0);

    // End of Combat: Ironclad Burning Blood heals 1 HP and clears combat tokens
    const afterCombat = resolveEndOfCombat(state);
    assert.equal(afterCombat.players[0]!.hp, 8);
    assert.equal(afterCombat.players[0]!.vulnerable, 0);
  });

  it('supports Mid-Combat Drop-In + Undo/Redo History cleanly', () => {
    const initial = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, hp: 6, strength: 3, block: 4 },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1, hp: 5, shivs: 3 },
      ],
      enemies: [
        { instanceId: 'laga', defId: 'lagavulin', location: 1, hp: 18, cubeIndex: 2, poison: 5, vulnerable: 1 },
      ],
      catalog: VERIFIED_CATALOG,
      startingRound: 3,
      startingPhase: 'PLAYER_PLAY',
      initialDieRoll: 5,
    });

    let hist = createHistory(initial, 'Mid-combat drop-in Round 3');
    assert.equal(canUndo(hist), false);

    const afterStrike = playCard(hist.present.state, 'p1', VERIFIED_CARDS.ironclad_strike!, {
      targetEnemyId: 'laga',
    });
    // (1 + 3 STR) * 2 Vuln = 8 dmg -> 18 - 8 = 10 HP
    assert.equal(afterStrike.enemies[0]!.hp, 10);

    hist = pushHistory(hist, afterStrike, 'Ironclad Strike vs Lagavulin');
    assert.equal(canUndo(hist), true);
    assert.equal(canRedo(hist), false);

    hist = undoHistory(hist);
    assert.equal(hist.present.state.enemies[0]!.hp, 18);
    assert.equal(hist.present.state.enemies[0]!.vulnerable, 1);
    assert.equal(canRedo(hist), true);

    hist = redoHistory(hist);
    assert.equal(hist.present.state.enemies[0]!.hp, 10);
  });

  it('steps sequentially through all 5 turn phases including one-by-one Monster Attack resolution', () => {
    let state = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, relicIds: ['happy_flower'] },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1 },
      ],
      enemies: [
        { instanceId: 'jaw', defId: 'jaw_worm', location: 0, positionInRow: 0 },
        { instanceId: 'cult', defId: 'cultist', location: 1, positionInRow: 0 },
      ],
      catalog: VERIFIED_CATALOG,
    });

    // Step 1: Roll Die -> transitions to Step 2 (START_OF_TURN_TRIGGERS)
    assert.equal(state.phase, 'AWAIT_DIE_ROLL');
    state = setDieRoll(state, 3, VERIFIED_CATALOG);
    assert.equal(state.phase, 'START_OF_TURN_TRIGGERS');
    assert.equal(state.players[0]!.energy, 3); // Not applied yet!

    // Step 2: Apply Triggers -> Happy Flower gives +1 Energy -> Step 3 (PLAYER_PLAY)
    state = resolveStartOfTurnTriggers(state, VERIFIED_CATALOG);
    assert.equal(state.phase, 'PLAYER_PLAY');
    assert.equal(state.players[0]!.energy, 4);

    // Step 3 -> Step 4 preview & back to Step 3
    state = enterEndOfTurnPhase(state);
    assert.equal(state.phase, 'END_OF_TURN');
    state = returnToPlayerPlay(state);
    assert.equal(state.phase, 'PLAYER_PLAY');

    // Step 4 resolve -> Step 5 (ENEMY_TURN)
    state = enterEndOfTurnPhase(state);
    state = resolveEndOfPlayerTurn(state, VERIFIED_CATALOG);
    assert.equal(state.phase, 'ENEMY_TURN');
    assert.equal(getNextUnresolvedEnemy(state)?.instanceId, 'jaw');

    // Step 5a: Resolve Jaw Worm ONLY (Row 1: 4 dmg to Ironclad -> 6/10 HP; Silent untouched!)
    state = resolveNextEnemyAction(state, VERIFIED_CATALOG);
    assert.equal(state.phase, 'ENEMY_TURN');
    assert.equal(state.players[0]!.hp, 6);
    assert.equal(state.players[1]!.hp, 9);
    assert.equal(getNextUnresolvedEnemy(state)?.instanceId, 'cult');

    // Step 5b: Resolve Cultist (Row 2: 1 dmg to Silent -> 8/9 HP, +1 STR) -> auto-starts Round 2!
    state = resolveNextEnemyAction(state, VERIFIED_CATALOG);
    assert.equal(state.round, 2);
    assert.equal(state.phase, 'AWAIT_DIE_ROLL');
    assert.equal(state.dieRoll, null);
    assert.equal(state.players[1]!.hp, 8);
    assert.equal(state.enemies[1]!.strength, 1);
  });
});
