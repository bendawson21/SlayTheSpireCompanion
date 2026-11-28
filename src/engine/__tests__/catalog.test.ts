import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ACT1_ENCOUNTER_PRESETS,
  ACT1_ENEMIES,
  FULL_CATALOG,
  IRONCLAD_CARDS,
  POTIONS,
  RELICS,
  SILENT_CARDS,
  createIroncladStarterDeck,
  createSilentStarterDeck,
} from '../../data/index.ts';
import {
  createCombat,
  playCard,
  resolveEndOfPlayerTurn,
  resolveEnemyTurn,
  resolveStartOfTurnTriggers,
  setDieRoll,
  usePotion,
} from '../combat.ts';

describe('Full Milestone 1 Catalog Integrity', () => {
  it('contains all 61 Ironclad cards, 64 Silent cards, 21 Potions, Act 1 Elites & Bosses', () => {
    assert.equal(Object.keys(IRONCLAD_CARDS).length, 61);
    assert.equal(Object.keys(SILENT_CARDS).length, 64);
    assert.equal(Object.keys(POTIONS).length, 21);
    assert.ok(Object.keys(RELICS).length >= 25);

    // All 3 Act 1 Elites & 3 Bosses present
    for (const id of ['gremlin_nob', 'lagavulin', 'sentries_elite', 'sentry_a', 'sentry_b', 'the_guardian', 'hexaghost', 'slime_boss']) {
      assert.ok(ACT1_ENEMIES[id], `Missing Act 1 enemy: ${id}`);
    }

    // All encounter presets reference valid enemy IDs
    for (const preset of ACT1_ENCOUNTER_PRESETS) {
      for (const spawn of preset.enemies) {
        assert.ok(ACT1_ENEMIES[spawn.defId], `Invalid enemy ${spawn.defId} in preset ${preset.id}`);
      }
    }

    // Starter decks have exact counts (Ironclad 10 cards, Silent 12 cards)
    const icCount = createIroncladStarterDeck().reduce((sum, e) => sum + e.count, 0);
    const siCount = createSilentStarterDeck().reduce((sum, e) => sum + e.count, 0);
    assert.equal(icCount, 10);
    assert.equal(siCount, 12);
  });

  it('Slime Boss splits ON DEATH into Acid Slime & Spike Slime so combat continues', () => {
    let state = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0 },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1 },
      ],
      enemies: [{ instanceId: 'slime_boss', defId: 'slime_boss', location: 'boss', hp: 2 }],
      catalog: FULL_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    state = playCard(state, 'p1', IRONCLAD_CARDS.bash!, { targetEnemyId: 'slime_boss' }, FULL_CATALOG);

    // Slime Boss is dead, BUT Acid Slime and Spike Slime spawned — combat must NOT be VICTORY yet!
    assert.equal(state.phase, 'PLAYER_PLAY');
    assert.equal(state.enemies.filter((e) => !e.dead).length, 2);
    assert.ok(state.enemies.some((e) => !e.dead && e.defId === 'acid_slime'));
    assert.ok(state.enemies.some((e) => !e.dead && e.defId === 'spike_slime'));
  });

  it('Flex grants temporary Strength that is removed at End of Player Turn', () => {
    let state = createCombat({
      players: [{ id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, strength: 1 }],
      enemies: [{ instanceId: 'e1', defId: 'cultist', location: 0 }],
      catalog: FULL_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    state = playCard(state, 'p1', IRONCLAD_CARDS.flex!, {}, FULL_CATALOG);
    assert.equal(state.players[0]!.strength, 2);
    assert.equal(state.players[0]!.tempStrengthLoss, 1);

    state = resolveEndOfPlayerTurn(state, FULL_CATALOG);
    assert.equal(state.players[0]!.strength, 1);
    assert.equal(state.players[0]!.tempStrengthLoss, 0);
  });

  it('Bane deals bonus damage if target has Poison, and Deflect gives +1 Block if Silent has a Shiv', () => {
    let state = createCombat({
      players: [{ id: 'p2', name: 'Silent', character: 'silent', row: 1, shivs: 1 }],
      enemies: [{ instanceId: 'e1', defId: 'jaw_worm', location: 1, hp: 8, poison: 1 }],
      catalog: FULL_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    state = playCard(state, 'p2', SILENT_CARDS.bane!, { targetEnemyId: 'e1' }, FULL_CATALOG);
    assert.equal(state.enemies[0]!.hp, 4); // 2 + 2 poison bonus = 4

    state = playCard(state, 'p2', SILENT_CARDS.deflect!, {}, FULL_CATALOG);
    assert.equal(state.players[0]!.block, 2); // 1 + 1 shiv bonus = 2
  });

  it('consumes Potions cleanly (Fire Potion, Skill Potion copying Defend, Ancient Potion)', () => {
    let state = createCombat({
      players: [
        {
          id: 'p1',
          name: 'Ironclad',
          character: 'ironclad',
          row: 0,
          weak: 2,
          vulnerable: 1,
          potionIds: ['fire_potion', 'skill_potion', 'ancient_potion'],
        },
      ],
      enemies: [{ instanceId: 'e1', defId: 'jaw_worm', location: 0, hp: 8 }],
      catalog: FULL_CATALOG,
      startingPhase: 'PLAYER_PLAY',
    });

    state = usePotion(state, 'p1', 0, POTIONS.fire_potion!, { targetEnemyId: 'e1' }, FULL_CATALOG);
    assert.equal(state.enemies[0]!.hp, 4); // 4 direct damage
    assert.equal(state.players[0]!.potionIds.length, 2);

    state = usePotion(state, 'p1', 0, POTIONS.skill_potion!, {}, FULL_CATALOG);
    state = playCard(state, 'p1', IRONCLAD_CARDS.ironclad_defend!, {}, FULL_CATALOG);
    assert.equal(state.players[0]!.block, 2); // Played twice via Skill Potion!

    state = usePotion(state, 'p1', 0, POTIONS.ancient_potion!, {}, FULL_CATALOG);
    assert.equal(state.players[0]!.weak, 0);
    assert.equal(state.players[0]!.vulnerable, 0);
    assert.equal(state.players[0]!.potionIds.length, 0);
  });

  it('respects Power first-trigger timing: Start-of-Turn powers wait until next round, End-of-Turn powers fire this round', () => {
    let state = createCombat({
      players: [
        { id: 'p1', name: 'Ironclad', character: 'ironclad', row: 0, energy: 6 },
        { id: 'p2', name: 'Silent', character: 'silent', row: 1, energy: 6 },
      ],
      enemies: [{ instanceId: 'e1', defId: 'cultist', location: 1, hp: 9 }],
      catalog: FULL_CATALOG,
      startingPhase: 'PLAYER_PLAY',
      initialDieRoll: 2,
    });

    // Play Demon Form (Start of Turn), Metallicize (End of Turn), and Noxious Fumes (Start of Turn) on Round 1
    state = playCard(state, 'p1', IRONCLAD_CARDS.demon_form!, {}, FULL_CATALOG);
    state = playCard(state, 'p1', IRONCLAD_CARDS.metallicize!, {}, FULL_CATALOG);
    state = playCard(state, 'p2', SILENT_CARDS.noxious_fumes!, {}, FULL_CATALOG);

    // Immediately after playing in Round 1 Step 3:
    assert.equal(state.players[0]!.strength, 0); // Demon Form does NOT trigger on turn played!
    assert.equal(state.players[0]!.block, 0);    // Metallicize waits for Step 4 End of Turn!
    assert.equal(state.enemies[0]!.poison, 0);   // Noxious Fumes does NOT trigger on turn played!

    // Round 1 Step 4 (End of Turn): Metallicize DOES trigger this turn (+1 Block)!
    state = resolveEndOfPlayerTurn(state, FULL_CATALOG);
    assert.equal(state.players[0]!.block, 1);
    assert.equal(state.enemies[0]!.poison, 0);

    // Enemy Turn -> Round 2 Step 1 -> Step 2 (Start of Turn): Demon Form & Noxious Fumes fire NOW!
    state = resolveEnemyTurn(state, FULL_CATALOG);
    state = setDieRoll(state, 4, FULL_CATALOG);
    state = resolveStartOfTurnTriggers(state, FULL_CATALOG);
    assert.equal(state.round, 2);
    assert.equal(state.players[0]!.strength, 1); // Demon Form fired at Round 2 Start!
    assert.equal(state.enemies[0]!.poison, 1);   // Noxious Fumes fired at Round 2 Start!
  });
});
