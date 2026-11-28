/**
 * Complete Act 1 Enemy Catalog for Slay the Spire: The Board Game.
 * Includes 1st Encounters, Regular Encounters, Summons, all 3 Elites, all 3 Bosses,
 * and 1-tap 2-player Encounter Presets.
 */

import type { EnemySpawnInput } from '../engine/combat.ts';
import type { EnemyDefinition } from '../engine/types.ts';

export const ACT1_ENEMIES: Record<string, EnemyDefinition> = {
  // ==========================================================================
  // 1st Encounters & Regular Encounters
  // ==========================================================================
  jaw_worm: {
    id: 'jaw_worm',
    name: 'Jaw Worm',
    act: 1,
    tier: 'first_encounter',
    hp: 8,
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'thrash', label: '2⚔, 1🛡', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'gain_block', amount: 1 }] },
        2: { id: 'thrash', label: '2⚔, 1🛡', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'gain_block', amount: 1 }] },
        3: { id: 'chomp', label: '4⚔', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'row_player' }] },
        4: { id: 'chomp', label: '4⚔', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'row_player' }] },
        5: { id: 'bellow', label: '2🛡, +1💪', effects: [{ type: 'gain_block', amount: 2 }, { type: 'gain_strength', amount: 1, target: 'self_enemy' }] },
        6: { id: 'bellow', label: '2🛡, +1💪', effects: [{ type: 'gain_block', amount: 2 }, { type: 'gain_strength', amount: 1, target: 'self_enemy' }] },
      },
    },
  },
  cultist: {
    id: 'cultist',
    name: 'Cultist',
    act: 1,
    tier: 'first_encounter',
    hp: 9,
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'single',
      action: {
        id: 'incantation_hit',
        label: '1⚔, +1💪',
        effects: [
          { type: 'hit', damage: 1, hits: 1, target: 'row_player' },
          { type: 'gain_strength', amount: 1, target: 'self_enemy' },
        ],
      },
    },
  },
  fungi_beast: {
    id: 'fungi_beast',
    name: 'Fungi Beast',
    act: 1,
    tier: 'encounter',
    hp: 6,
    initialAbilities: ['spore_cloud'],
    verification: 'rulebook_pdf',
    notes: 'Spore Cloud: On death, apply 1 Vulnerable.',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'bite', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        2: { id: 'bite', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        3: { id: 'bite_grow', label: '1⚔, +1💪', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'gain_strength', amount: 1, target: 'self_enemy' }] },
        4: { id: 'bite_grow', label: '1⚔, +1💪', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'gain_strength', amount: 1, target: 'self_enemy' }] },
        5: { id: 'grow', label: '+2💪', effects: [{ type: 'gain_strength', amount: 2, target: 'self_enemy' }] },
        6: { id: 'grow', label: '+2💪', effects: [{ type: 'gain_strength', amount: 2, target: 'self_enemy' }] },
      },
    },
  },
  red_louse: {
    id: 'red_louse',
    name: 'Red Louse',
    act: 1,
    tier: 'first_encounter',
    hp: 3,
    initialAbilities: ['curl_up'],
    curlUpBlock: 2,
    verification: 'rulebook_pdf',
    notes: 'Curl Up: First time takes damage, gets 2 Block.',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'bite', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        2: { id: 'bite', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        3: { id: 'grow', label: '+1💪', effects: [{ type: 'gain_strength', amount: 1, target: 'self_enemy' }] },
        4: { id: 'grow', label: '+1💪', effects: [{ type: 'gain_strength', amount: 1, target: 'self_enemy' }] },
        5: { id: 'bite2', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        6: { id: 'bite2', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
      },
    },
  },
  green_louse: {
    id: 'green_louse',
    name: 'Green Louse',
    act: 1,
    tier: 'summon',
    hp: 3,
    initialAbilities: ['curl_up'],
    curlUpBlock: 2,
    verification: 'rulebook_pdf',
    notes: 'Curl Up: First time takes damage, gets 2 Block.',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'bite1', label: '1⚔', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        2: { id: 'bite1', label: '1⚔', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        3: { id: 'spit_web', label: '1 Weak', effects: [{ type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        4: { id: 'spit_web', label: '1 Weak', effects: [{ type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        5: { id: 'bite2', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        6: { id: 'bite2', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
      },
    },
  },
  small_slime: {
    id: 'small_slime',
    name: 'Small Slime',
    act: 1,
    tier: 'encounter',
    hp: 3,
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'single',
      action: { id: 'tackle', label: '1⚔', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
    },
  },
  acid_slime: {
    id: 'acid_slime',
    name: 'Acid Slime',
    act: 1,
    tier: 'summon',
    hp: 4,
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'tackle', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        2: { id: 'tackle', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        3: { id: 'corrosive', label: '1 Slimed', effects: [{ type: 'add_status_card', card: 'slimed', count: 1, target: 'row_player' }] },
        4: { id: 'corrosive', label: '1 Slimed', effects: [{ type: 'add_status_card', card: 'slimed', count: 1, target: 'row_player' }] },
        5: { id: 'tackle_weak', label: '2⚔, 1 Weak', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        6: { id: 'tackle_weak', label: '2⚔, 1 Weak', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
      },
    },
  },
  spike_slime: {
    id: 'spike_slime',
    name: 'Spike Slime',
    act: 1,
    tier: 'summon',
    hp: 5,
    actsLast: true,
    verification: 'rulebook_pdf',
    notes: 'Acts last.',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'tackle1', label: '1⚔', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        2: { id: 'tackle1', label: '1⚔', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        3: { id: 'lick', label: '1⚔, 1 Vulnerable', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'row_player' }] },
        4: { id: 'lick', label: '1⚔, 1 Vulnerable', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'row_player' }] },
        5: { id: 'tackle2', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        6: { id: 'tackle2', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
      },
    },
  },
  large_slime: {
    id: 'large_slime',
    name: 'Large Slime',
    act: 1,
    tier: 'encounter',
    hp: 12,
    verification: 'board_game_scaled',
    summonsOnDeath: ['acid_slime', 'spike_slime'],
    notes: '12 HP (2 cubes). Splits on death into Acid Slime + Spike Slime.',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'corrosive', label: '2⚔, 1 Slimed', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'add_status_card', card: 'slimed', count: 1, target: 'row_player' }] },
        2: { id: 'corrosive', label: '2⚔, 1 Slimed', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'add_status_card', card: 'slimed', count: 1, target: 'row_player' }] },
        3: { id: 'tackle', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        4: { id: 'tackle', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        5: { id: 'lick', label: '1 Weak, 1 Slimed', effects: [{ type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }, { type: 'add_status_card', card: 'slimed', count: 1, target: 'row_player' }] },
        6: { id: 'lick', label: '1 Weak, 1 Slimed', effects: [{ type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }, { type: 'add_status_card', card: 'slimed', count: 1, target: 'row_player' }] },
      },
    },
  },
  looter: {
    id: 'looter',
    name: 'Looter',
    act: 1,
    tier: 'encounter',
    hp: 9,
    verification: 'board_game_scaled',
    behavior: {
      kind: 'cube',
      slots: [
        { color: 'gray', action: { id: 'mug1', label: '2⚔ (Steals 1 Gold)', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] } },
        { color: 'gray', action: { id: 'mug2', label: '2⚔, 2🛡', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'gain_block', amount: 2 }] } },
        { color: 'red', action: { id: 'escape', label: 'Escapes combat!', effects: [{ type: 'noop', label: 'Looter escapes combat (mark dead if escaped)' }] } },
      ],
    },
  },
  blue_slaver: {
    id: 'blue_slaver',
    name: 'Blue Slaver',
    act: 1,
    tier: 'encounter',
    hp: 10,
    verification: 'board_game_scaled',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'stab', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        2: { id: 'stab', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        3: { id: 'rake', label: '2⚔, 1 Weak', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        4: { id: 'rake', label: '2⚔, 1 Weak', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        5: { id: 'stab2', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        6: { id: 'stab2', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
      },
    },
  },
  red_slaver: {
    id: 'red_slaver',
    name: 'Red Slaver',
    act: 1,
    tier: 'encounter',
    hp: 10,
    verification: 'board_game_scaled',
    behavior: {
      kind: 'cube',
      slots: [
        { color: 'gray', action: { id: 'stab', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] } },
        { color: 'red', action: { id: 'scrape', label: '2⚔, 1 Vulnerable', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'row_player' }] } },
        { color: 'red', action: { id: 'entangle', label: '2⚔, 1 Daze', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }, { type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] } },
      ],
    },
  },
  mad_gremlin: {
    id: 'mad_gremlin',
    name: 'Mad Gremlin',
    act: 1,
    tier: 'summon',
    hp: 4,
    verification: 'board_game_scaled',
    behavior: { kind: 'single', action: { id: 'scratch', label: '1⚔, +1💪', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'gain_strength', amount: 1, target: 'self_enemy' }] } },
  },
  sneaky_gremlin: {
    id: 'sneaky_gremlin',
    name: 'Sneaky Gremlin',
    act: 1,
    tier: 'summon',
    hp: 3,
    verification: 'board_game_scaled',
    behavior: { kind: 'single', action: { id: 'puncture', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] } },
  },
  fat_gremlin: {
    id: 'fat_gremlin',
    name: 'Fat Gremlin',
    act: 1,
    tier: 'summon',
    hp: 4,
    verification: 'board_game_scaled',
    behavior: { kind: 'single', action: { id: 'smash', label: '1⚔, 1 Weak', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] } },
  },
  shield_gremlin: {
    id: 'shield_gremlin',
    name: 'Shield Gremlin',
    act: 1,
    tier: 'summon',
    hp: 4,
    verification: 'board_game_scaled',
    behavior: { kind: 'single', action: { id: 'protect', label: '1⚔, 2🛡', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }, { type: 'gain_block', amount: 2 }] } },
  },

  // ==========================================================================
  // Act 1 Elites (All 3 — verified directly from Rules v2.27 PDF pp. 10-15!)
  // ==========================================================================
  gremlin_nob: {
    id: 'gremlin_nob',
    name: 'Gremlin Nob',
    act: 1,
    tier: 'elite',
    hp: [14, 28, 42, 56],
    verification: 'rulebook_pdf',
    notes: 'Enraged starts Turn 2: After you play a Skill, take 1 damage (blockable).',
    behavior: {
      kind: 'cube',
      slots: [
        { color: 'gray', action: { id: 'bellow', label: 'Gains Enraged for rest of combat', effects: [{ type: 'enable_ability', abilityId: 'enraged' }] } },
        { color: 'red', action: { id: 'rush', label: 'AoE 3⚔ (all players)', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'all_players' }] } },
      ],
    },
  },
  lagavulin: {
    id: 'lagavulin',
    name: 'Lagavulin',
    act: 1,
    tier: 'elite',
    hp: [22, 44, 66, 88],
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'cube',
      slots: [
        { color: 'gray', action: { id: 'sleep', label: 'Zzz... zzz...', effects: [{ type: 'noop', label: 'Zzz... zzz...' }] } },
        { color: 'red', action: { id: 'attack_1', label: 'AoE 4⚔ (all players)', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'all_players' }] } },
        { color: 'red', action: { id: 'attack_2', label: 'AoE 4⚔ (all players)', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'all_players' }] } },
        { color: 'red', action: { id: 'siphon', label: 'AoE 2 Weak (all players)', effects: [{ type: 'apply_status', status: 'weak', amount: 2, target: 'all_players' }] } },
      ],
    },
  },
  sentries_elite: {
    id: 'sentries_elite',
    name: 'Sentries',
    act: 1,
    tier: 'elite',
    hp: 7,
    verification: 'rulebook_pdf',
    notes: 'Summons Sentry A/B until 3 enemies per player.',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'beam', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        2: { id: 'beam', label: '2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        3: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        4: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        5: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        6: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
      },
    },
  },
  sentry_a: {
    id: 'sentry_a',
    name: 'Sentry A',
    act: 1,
    tier: 'summon',
    hp: 7,
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        2: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        3: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        4: { id: 'beam', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        5: { id: 'beam', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        6: { id: 'beam', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
      },
    },
  },
  sentry_b: {
    id: 'sentry_b',
    name: 'Sentry B',
    act: 1,
    tier: 'summon',
    hp: 8,
    verification: 'rulebook_pdf',
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'beam', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        2: { id: 'beam', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        3: { id: 'beam', label: '3⚔', effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_player' }] },
        4: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        5: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
        6: { id: 'daze', label: '1 Daze', effects: [{ type: 'add_status_card', card: 'daze', count: 1, target: 'row_player' }] },
      },
    },
  },

  // ==========================================================================
  // Act 1 Bosses (All 3!)
  // ==========================================================================
  the_guardian: {
    id: 'the_guardian',
    name: 'The Guardian',
    act: 1,
    tier: 'boss',
    hp: [40, 80, 120, 160],
    verification: 'rulebook_pdf',
    notes: 'Mode Shift: If starts turn with 0 Block on Mode Shift slot, skips 6⚔ and enters Defensive Mode next round.',
    behavior: {
      kind: 'modes',
      initialModeId: 'attack',
      modes: {
        attack: {
          id: 'attack',
          name: 'Attack Mode',
          abilities: ['mode_shift'],
          slots: [
            {
              color: 'red',
              action: {
                id: 'charging_up',
                label: 'AoE 2⚔, 5🛡 per player',
                effects: [
                  { type: 'hit', damage: 2, hits: 1, target: 'all_players' },
                  { type: 'gain_block', amount: 5, perPlayer: true },
                ],
              },
            },
            {
              color: 'red',
              action: {
                id: 'mode_shift_fierce_bash',
                label: 'Mode Shift: AoE 6⚔',
                effects: [{ type: 'hit', damage: 6, hits: 1, target: 'all_players' }],
              },
            },
          ],
        },
        defensive: {
          id: 'defensive',
          name: 'Defensive Mode',
          abilities: ['sharp_hide'],
          slots: [
            {
              color: 'red',
              action: { id: 'roll_attack', label: 'AoE 2⚔', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'all_players' }] },
            },
            {
              color: 'red',
              action: {
                id: 'twin_slam',
                label: 'AoE 4⚔, Enters Attack Mode next round',
                effects: [
                  { type: 'hit', damage: 4, hits: 1, target: 'all_players' },
                  { type: 'switch_mode', modeId: 'attack', atStartOfNextRound: true },
                ],
              },
            },
          ],
        },
      },
    },
  },
  hexaghost: {
    id: 'hexaghost',
    name: 'Hexaghost',
    act: 1,
    tier: 'boss',
    hp: [36, 72, 108, 144],
    verification: 'board_game_scaled',
    notes: 'All Status cards are Burn this combat. Check physical card for exact cube slot values.',
    behavior: {
      kind: 'cube',
      slots: [
        { color: 'gray', action: { id: 'activate', label: 'Activate (1 Burn each)', effects: [{ type: 'add_status_card', card: 'burn', count: 1, target: 'all_players' }] } },
        { color: 'red', action: { id: 'divider', label: 'AoE 1⚔ × 4 (Divider)', effects: [{ type: 'hit', damage: 1, hits: 4, target: 'all_players' }] } },
        { color: 'red', action: { id: 'sear', label: 'AoE 2⚔, 1 Burn', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'all_players' }, { type: 'add_status_card', card: 'burn', count: 1, target: 'all_players' }] } },
        { color: 'red', action: { id: 'tackle', label: 'AoE 2⚔ 2⚔', effects: [{ type: 'hit', damage: 2, hits: 2, target: 'all_players' }] } },
        { color: 'red', action: { id: 'inflame', label: '+1💪, 2 Burn each', effects: [{ type: 'gain_strength', amount: 1, target: 'self_enemy' }, { type: 'add_status_card', card: 'burn', count: 2, target: 'all_players' }] } },
        { color: 'red', action: { id: 'inferno', label: 'AoE 1⚔ × 6, 2 Burn', effects: [{ type: 'hit', damage: 1, hits: 6, target: 'all_players' }, { type: 'add_status_card', card: 'burn', count: 2, target: 'all_players' }] } },
      ],
    },
  },
  slime_boss: {
    id: 'slime_boss',
    name: 'Slime Boss',
    act: 1,
    tier: 'boss',
    hp: [24, 48, 72, 96],
    verification: 'board_game_scaled',
    summonsOnDeath: ['acid_slime', 'spike_slime'],
    notes: 'Board Game Split: On death, summons Acid Slime + Spike Slime into the rows!',
    behavior: {
      kind: 'cube',
      slots: [
        { color: 'red', action: { id: 'goop_spray', label: 'AoE 2 Slimed', effects: [{ type: 'add_status_card', card: 'slimed', count: 2, target: 'all_players' }] } },
        { color: 'red', action: { id: 'preparing', label: 'Preparing...', effects: [{ type: 'noop', label: 'Preparing huge Slam!' }] } },
        { color: 'red', action: { id: 'slam', label: 'AoE 6⚔', effects: [{ type: 'hit', damage: 6, hits: 1, target: 'all_players' }] } },
      ],
    },
  },
};

export interface EncounterPreset {
  id: string;
  label: string;
  category: '1st Encounter' | 'Act 1 Encounter' | 'Act 1 Elite' | 'Act 1 Boss';
  enemies: EnemySpawnInput[];
}

export const ACT1_ENCOUNTER_PRESETS: EncounterPreset[] = [
  {
    id: 'first_jaw_cultist',
    label: 'Jaw Worm (Row 1) + Cultist (Row 2)',
    category: '1st Encounter',
    enemies: [
      { defId: 'jaw_worm', location: 0, positionInRow: 0 },
      { defId: 'cultist', location: 1, positionInRow: 0 },
    ],
  },
  {
    id: 'first_louse_slime',
    label: 'Red Louse + Green Louse (Row 1) & Small Slime + Acid Slime (Row 2)',
    category: '1st Encounter',
    enemies: [
      { defId: 'red_louse', location: 0, positionInRow: 0 },
      { defId: 'green_louse', location: 0, positionInRow: 1 },
      { defId: 'small_slime', location: 1, positionInRow: 0 },
      { defId: 'acid_slime', location: 1, positionInRow: 1 },
    ],
  },
  {
    id: 'enc_fungi_pair',
    label: '2× Fungi Beasts (Row 1) + Cultist & Spike Slime (Row 2)',
    category: 'Act 1 Encounter',
    enemies: [
      { defId: 'fungi_beast', location: 0, positionInRow: 0 },
      { defId: 'fungi_beast', location: 0, positionInRow: 1 },
      { defId: 'cultist', location: 1, positionInRow: 0 },
      { defId: 'spike_slime', location: 1, positionInRow: 1 },
    ],
  },
  {
    id: 'enc_slavers_looter',
    label: 'Blue Slaver (Row 1) + Red Slaver (Row 2)',
    category: 'Act 1 Encounter',
    enemies: [
      { defId: 'blue_slaver', location: 0, positionInRow: 0 },
      { defId: 'red_slaver', location: 1, positionInRow: 0 },
    ],
  },
  {
    id: 'enc_large_slime_gremlins',
    label: 'Large Slime (Row 1) + Gremlin Gang (Row 2)',
    category: 'Act 1 Encounter',
    enemies: [
      { defId: 'large_slime', location: 0, positionInRow: 0 },
      { defId: 'mad_gremlin', location: 1, positionInRow: 0 },
      { defId: 'sneaky_gremlin', location: 1, positionInRow: 1 },
      { defId: 'fat_gremlin', location: 1, positionInRow: 2 },
    ],
  },
  {
    id: 'elite_gremlin_nob',
    label: 'Elite: Gremlin Nob (28 HP for 2p)',
    category: 'Act 1 Elite',
    enemies: [{ defId: 'gremlin_nob', location: 1, positionInRow: 0 }],
  },
  {
    id: 'elite_lagavulin',
    label: 'Elite: Lagavulin (44 HP for 2p)',
    category: 'Act 1 Elite',
    enemies: [{ defId: 'lagavulin', location: 1, positionInRow: 0 }],
  },
  {
    id: 'elite_sentries',
    label: 'Elite: Sentries (6 total across 2 rows)',
    category: 'Act 1 Elite',
    enemies: [
      { defId: 'sentry_a', location: 0, positionInRow: 0 },
      { defId: 'sentry_b', location: 0, positionInRow: 1 },
      { defId: 'sentry_a', location: 0, positionInRow: 2 },
      { defId: 'sentry_a', location: 1, positionInRow: 0 },
      { defId: 'sentry_b', location: 1, positionInRow: 1 },
      { defId: 'sentries_elite', location: 1, positionInRow: 2 },
    ],
  },
  {
    id: 'boss_guardian',
    label: 'Boss: The Guardian (80 HP for 2p)',
    category: 'Act 1 Boss',
    enemies: [{ defId: 'the_guardian', location: 'boss', positionInRow: 0 }],
  },
  {
    id: 'boss_hexaghost',
    label: 'Boss: Hexaghost (72 HP for 2p)',
    category: 'Act 1 Boss',
    enemies: [{ defId: 'hexaghost', location: 'boss', positionInRow: 0 }],
  },
  {
    id: 'boss_slime_boss',
    label: 'Boss: Slime Boss (48 HP + Splits on death)',
    category: 'Act 1 Boss',
    enemies: [{ defId: 'slime_boss', location: 'boss', positionInRow: 0 }],
  },
];
