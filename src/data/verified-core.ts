/**
 * Verified Board Game Cards, Relics, and Act 1 Enemies directly cross-checked
 * against the official Contention Games Rulebook PDF (Rules v2.27).
 */

import type { EngineCatalog } from '../engine/combat.ts';
import type { CardDefinition, EnemyDefinition, RelicDefinition } from '../engine/types.ts';

export const VERIFIED_CARDS: Record<string, CardDefinition> = {
  // ---- Ironclad ----
  ironclad_strike: {
    id: 'ironclad_strike',
    name: 'Strike',
    character: 'ironclad',
    rarity: 'starter',
    cardType: 'attack',
    base: { cost: 1, text: '1 Hit.', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'single_enemy' }] },
    upgraded: { cost: 1, text: '2 Hit.', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'single_enemy' }] },
  },
  ironclad_defend: {
    id: 'ironclad_defend',
    name: 'Defend',
    character: 'ironclad',
    rarity: 'starter',
    cardType: 'skill',
    base: { cost: 1, text: '1 Block.', effects: [{ type: 'gain_block', amount: 1 }] },
    upgraded: { cost: 1, text: '2 Block.', effects: [{ type: 'gain_block', amount: 2 }] },
  },
  bash: {
    id: 'bash',
    name: 'Bash',
    character: 'ironclad',
    rarity: 'starter',
    cardType: 'attack',
    base: {
      cost: 2,
      text: '2 Hit. Apply 1 Vulnerable.',
      effects: [
        { type: 'hit', damage: 2, hits: 1, target: 'single_enemy' },
        { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'single_enemy' },
      ],
    },
    upgraded: {
      cost: 2,
      text: '3 Hit. Apply 1 Vulnerable.',
      effects: [
        { type: 'hit', damage: 3, hits: 1, target: 'single_enemy' },
        { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'single_enemy' },
      ],
    },
  },
  twin_strike: {
    id: 'twin_strike',
    name: 'Twin Strike',
    character: 'ironclad',
    rarity: 'common',
    cardType: 'attack',
    base: {
      cost: 1,
      text: '1 Hit, 1 Hit.',
      effects: [{ type: 'hit', damage: 1, hits: 2, target: 'single_enemy' }],
    },
    upgraded: {
      cost: 1,
      text: '1 Hit, 1 Hit, 1 Hit.',
      effects: [{ type: 'hit', damage: 1, hits: 3, target: 'single_enemy' }],
    },
  },
  heavy_blade: {
    id: 'heavy_blade',
    name: 'Heavy Blade',
    character: 'ironclad',
    rarity: 'common',
    cardType: 'attack',
    base: {
      cost: 2,
      text: '3 Hit. Each Strength adds +3 damage to this card (instead of +1).',
      effects: [{ type: 'hit', damage: 3, hits: 1, target: 'single_enemy', strengthMultiplier: 3 }],
    },
    upgraded: {
      cost: 2,
      text: '3 Hit. Each Strength adds +5 damage to this card (instead of +1).',
      effects: [{ type: 'hit', damage: 3, hits: 1, target: 'single_enemy', strengthMultiplier: 5 }],
    },
  },
  cleave: {
    id: 'cleave',
    name: 'Cleave',
    character: 'ironclad',
    rarity: 'common',
    cardType: 'attack',
    base: {
      cost: 1,
      text: 'AoE 2 Hit.',
      effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_aoe' }],
    },
    upgraded: {
      cost: 1,
      text: 'AoE 3 Hit.',
      effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_aoe' }],
    },
  },
  seeing_red: {
    id: 'seeing_red',
    name: 'Seeing Red',
    character: 'ironclad',
    rarity: 'common',
    cardType: 'skill',
    base: {
      cost: 1,
      text: 'Gain 2 Energy. Exhaust.',
      exhaust: true,
      effects: [{ type: 'gain_energy', amount: 2 }],
    },
    upgraded: {
      cost: 0,
      text: 'Gain 2 Energy. Exhaust.',
      exhaust: true,
      effects: [{ type: 'gain_energy', amount: 2 }],
    },
  },
  inflame: {
    id: 'inflame',
    name: 'Inflame',
    character: 'ironclad',
    rarity: 'uncommon',
    cardType: 'power',
    base: {
      cost: 2,
      text: 'When played, gain 1 Strength.',
      effects: [{ type: 'apply_status', status: 'strength', amount: 1, target: 'self' }],
    },
    upgraded: {
      cost: 1,
      text: 'When played, gain 1 Strength.',
      effects: [{ type: 'apply_status', status: 'strength', amount: 1, target: 'self' }],
    },
  },
  feel_no_pain: {
    id: 'feel_no_pain',
    name: 'Feel No Pain',
    character: 'ironclad',
    rarity: 'uncommon',
    cardType: 'power',
    base: {
      cost: 1,
      text: 'Whenever you Exhaust a card, gain 1 Block.',
      effects: [{ type: 'add_power', powerId: 'feel_no_pain', stacks: 1 }],
    },
    upgraded: {
      cost: 1,
      text: 'Whenever you Exhaust a card, gain 2 Block.',
      effects: [{ type: 'add_power', powerId: 'feel_no_pain', stacks: 2 }],
    },
  },
  double_tap: {
    id: 'double_tap',
    name: 'Double Tap',
    character: 'ironclad',
    rarity: 'rare',
    cardType: 'skill',
    base: {
      cost: 1,
      text: 'This turn, your next Attack is played twice.',
      effects: [{ type: 'grant_copy_next', cardType: 'attack', charges: 1 }],
    },
  },
  whirlwind: {
    id: 'whirlwind',
    name: 'Whirlwind',
    character: 'ironclad',
    rarity: 'uncommon',
    cardType: 'attack',
    base: {
      cost: 'X',
      text: 'AoE 1 Hit X times.',
      effects: [{ type: 'hit', damage: 1, hitsEqualsX: true, target: 'row_aoe' }],
    },
  },

  // ---- Silent ----
  silent_strike: {
    id: 'silent_strike',
    name: 'Strike',
    character: 'silent',
    rarity: 'starter',
    cardType: 'attack',
    base: { cost: 1, text: '1 Hit.', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'single_enemy' }] },
    upgraded: { cost: 1, text: '2 Hit.', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'single_enemy' }] },
  },
  silent_defend: {
    id: 'silent_defend',
    name: 'Defend',
    character: 'silent',
    rarity: 'starter',
    cardType: 'skill',
    base: { cost: 1, text: '1 Block.', effects: [{ type: 'gain_block', amount: 1 }] },
    upgraded: { cost: 1, text: '2 Block.', effects: [{ type: 'gain_block', amount: 2 }] },
  },
  neutralize: {
    id: 'neutralize',
    name: 'Neutralize',
    character: 'silent',
    rarity: 'starter',
    cardType: 'attack',
    base: {
      cost: 0,
      text: '1 Hit. Apply 1 Weak.',
      effects: [
        { type: 'hit', damage: 1, hits: 1, target: 'single_enemy' },
        { type: 'apply_status', status: 'weak', amount: 1, target: 'single_enemy' },
      ],
    },
    upgraded: {
      cost: 0,
      text: '2 Hit. Apply 1 Weak.',
      effects: [
        { type: 'hit', damage: 2, hits: 1, target: 'single_enemy' },
        { type: 'apply_status', status: 'weak', amount: 1, target: 'single_enemy' },
      ],
    },
  },
  survivor: {
    id: 'survivor',
    name: 'Survivor',
    character: 'silent',
    rarity: 'starter',
    cardType: 'skill',
    base: {
      cost: 1,
      text: '2 Block. Discard 1 card.',
      effects: [
        { type: 'gain_block', amount: 2 },
        { type: 'discard_reminder', count: 1 },
      ],
    },
    upgraded: {
      cost: 1,
      text: '3 Block. Discard 1 card.',
      effects: [
        { type: 'gain_block', amount: 3 },
        { type: 'discard_reminder', count: 1 },
      ],
    },
  },
  die_die_die: {
    id: 'die_die_die',
    name: 'Die Die Die',
    character: 'silent',
    rarity: 'rare',
    cardType: 'attack',
    base: {
      cost: 1,
      text: 'AoE 3 Hit. Exhaust.',
      exhaust: true,
      effects: [{ type: 'hit', damage: 3, hits: 1, target: 'row_aoe' }],
    },
  },
  deadly_poison: {
    id: 'deadly_poison',
    name: 'Deadly Poison',
    character: 'silent',
    rarity: 'common',
    cardType: 'skill',
    base: {
      cost: 1,
      text: 'Apply 1 Poison.',
      effects: [{ type: 'apply_status', status: 'poison', amount: 1, target: 'single_enemy' }],
    },
    upgraded: {
      cost: 1,
      text: 'Apply 2 Poison.',
      effects: [{ type: 'apply_status', status: 'poison', amount: 2, target: 'single_enemy' }],
    },
  },
  blade_dance: {
    id: 'blade_dance',
    name: 'Blade Dance',
    character: 'silent',
    rarity: 'common',
    cardType: 'skill',
    base: {
      cost: 1,
      text: 'Gain 2 Shivs.',
      effects: [{ type: 'gain_shiv', amount: 2 }],
    },
    upgraded: {
      cost: 1,
      text: 'Gain 3 Shivs.',
      effects: [{ type: 'gain_shiv', amount: 3 }],
    },
  },
  catalyst: {
    id: 'catalyst',
    name: 'Catalyst',
    character: 'silent',
    rarity: 'uncommon',
    cardType: 'skill',
    base: {
      cost: 1,
      text: 'Double an enemy’s Poison. Exhaust.',
      exhaust: true,
      effects: [{ type: 'multiply_poison', factor: 2, target: 'single_enemy' }],
    },
    upgraded: {
      cost: 1,
      text: 'Triple an enemy’s Poison. Exhaust.',
      exhaust: true,
      effects: [{ type: 'multiply_poison', factor: 3, target: 'single_enemy' }],
    },
  },
};

export const VERIFIED_RELICS: Record<string, RelicDefinition> = {
  anchor: {
    id: 'anchor',
    name: 'Anchor',
    trigger: 'start_of_combat',
    text: 'Start of combat: Gain 2 Block.',
    effects: [{ type: 'gain_block', amount: 2 }],
  },
  happy_flower: {
    id: 'happy_flower',
    name: 'Happy Flower',
    trigger: 'die',
    dieFaces: [3, 4],
    text: 'On 3 or 4: Gain 1 Energy.',
    effects: [{ type: 'gain_energy', amount: 1 }],
  },
  ink_bottle: {
    id: 'ink_bottle',
    name: 'Ink Bottle',
    trigger: 'die',
    dieFaces: [5, 6],
    text: 'On 5 or 6: Draw a card.',
    effects: [{ type: 'draw_reminder', count: 1 }],
  },
  pen_nib: {
    id: 'pen_nib',
    name: 'Pen Nib',
    trigger: 'die',
    dieFaces: [5],
    text: 'On 5: Apply 1 Vulnerable.',
  },
  red_mask: {
    id: 'red_mask',
    name: 'Red Mask',
    trigger: 'die',
    dieFaces: [5, 6],
    text: 'On 5 or 6: Apply 1 Weak.',
  },
  gambling_chip: {
    id: 'gambling_chip',
    name: 'Gambling Chip',
    trigger: 'once_per_room',
    text: 'Once per room: Reroll the die.',
  },
  orichalcum: {
    id: 'orichalcum',
    name: 'Orichalcum',
    trigger: 'end_of_turn',
    text: 'End of turn: If you have no Block, gain 1 Block.',
  },
};

export const VERIFIED_ACT1_ENEMIES: Record<string, EnemyDefinition> = {
  cultist: {
    id: 'cultist',
    name: 'Cultist',
    act: 1,
    tier: 'encounter',
    hp: 9,
    behavior: {
      kind: 'single',
      action: {
        id: 'incantation_hit',
        label: '1 Hit, +1 Strength',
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
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'bite', label: '2 Hit', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        2: { id: 'bite', label: '2 Hit', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        3: {
          id: 'bite_grow',
          label: '1 Hit, +1 Strength',
          effects: [
            { type: 'hit', damage: 1, hits: 1, target: 'row_player' },
            { type: 'gain_strength', amount: 1, target: 'self_enemy' },
          ],
        },
        4: {
          id: 'bite_grow',
          label: '1 Hit, +1 Strength',
          effects: [
            { type: 'hit', damage: 1, hits: 1, target: 'row_player' },
            { type: 'gain_strength', amount: 1, target: 'self_enemy' },
          ],
        },
        5: { id: 'grow', label: '+2 Strength', effects: [{ type: 'gain_strength', amount: 2, target: 'self_enemy' }] },
        6: { id: 'grow', label: '+2 Strength', effects: [{ type: 'gain_strength', amount: 2, target: 'self_enemy' }] },
      },
    },
  },
  jaw_worm: {
    id: 'jaw_worm',
    name: 'Jaw Worm',
    act: 1,
    tier: 'first_encounter',
    hp: 8,
    behavior: {
      kind: 'die',
      byFace: {
        1: {
          id: 'thrash',
          label: '2 Hit, 1 Block',
          effects: [
            { type: 'hit', damage: 2, hits: 1, target: 'row_player' },
            { type: 'gain_block', amount: 1 },
          ],
        },
        2: {
          id: 'thrash',
          label: '2 Hit, 1 Block',
          effects: [
            { type: 'hit', damage: 2, hits: 1, target: 'row_player' },
            { type: 'gain_block', amount: 1 },
          ],
        },
        3: { id: 'chomp', label: '4 Hit', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'row_player' }] },
        4: { id: 'chomp', label: '4 Hit', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'row_player' }] },
        5: {
          id: 'bellow',
          label: '2 Block, +1 Strength',
          effects: [
            { type: 'gain_block', amount: 2 },
            { type: 'gain_strength', amount: 1, target: 'self_enemy' },
          ],
        },
        6: {
          id: 'bellow',
          label: '2 Block, +1 Strength',
          effects: [
            { type: 'gain_block', amount: 2 },
            { type: 'gain_strength', amount: 1, target: 'self_enemy' },
          ],
        },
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
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'bite1', label: '1 Hit', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        2: { id: 'bite1', label: '1 Hit', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        3: { id: 'spit_web', label: 'Apply 1 Weak', effects: [{ type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        4: { id: 'spit_web', label: 'Apply 1 Weak', effects: [{ type: 'apply_status', status: 'weak', amount: 1, target: 'row_player' }] },
        5: { id: 'bite2', label: '2 Hit', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        6: { id: 'bite2', label: '2 Hit', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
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
    behavior: {
      kind: 'die',
      byFace: {
        1: { id: 'tackle1', label: '1 Hit', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        2: { id: 'tackle1', label: '1 Hit', effects: [{ type: 'hit', damage: 1, hits: 1, target: 'row_player' }] },
        3: {
          id: 'lick',
          label: '1 Hit, Apply 1 Vulnerable',
          effects: [
            { type: 'hit', damage: 1, hits: 1, target: 'row_player' },
            { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'row_player' },
          ],
        },
        4: {
          id: 'lick',
          label: '1 Hit, Apply 1 Vulnerable',
          effects: [
            { type: 'hit', damage: 1, hits: 1, target: 'row_player' },
            { type: 'apply_status', status: 'vulnerable', amount: 1, target: 'row_player' },
          ],
        },
        5: { id: 'tackle2', label: '2 Hit', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
        6: { id: 'tackle2', label: '2 Hit', effects: [{ type: 'hit', damage: 2, hits: 1, target: 'row_player' }] },
      },
    },
  },
  gremlin_nob: {
    id: 'gremlin_nob',
    name: 'Gremlin Nob',
    act: 1,
    tier: 'elite',
    hp: [14, 28, 42, 56],
    behavior: {
      kind: 'cube',
      slots: [
        {
          color: 'gray',
          action: {
            id: 'bellow',
            label: 'Gains Enraged for the rest of combat',
            effects: [{ type: 'enable_ability', abilityId: 'enraged' }],
          },
        },
        {
          color: 'red',
          action: {
            id: 'rush',
            label: 'AoE 3 Hit',
            effects: [{ type: 'hit', damage: 3, hits: 1, target: 'all_players' }],
          },
        },
      ],
    },
  },
  lagavulin: {
    id: 'lagavulin',
    name: 'Lagavulin',
    act: 1,
    tier: 'elite',
    hp: [22, 44, 66, 88],
    behavior: {
      kind: 'cube',
      slots: [
        {
          color: 'gray',
          action: { id: 'sleep', label: 'Zzz... zzz...', effects: [{ type: 'noop', label: 'Zzz... zzz...' }] },
        },
        {
          color: 'red',
          action: { id: 'attack_1', label: 'AoE 4 Hit', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'all_players' }] },
        },
        {
          color: 'red',
          action: { id: 'attack_2', label: 'AoE 4 Hit', effects: [{ type: 'hit', damage: 4, hits: 1, target: 'all_players' }] },
        },
        {
          color: 'red',
          action: {
            id: 'siphon_soul',
            label: 'AoE Apply 2 Weak',
            effects: [{ type: 'apply_status', status: 'weak', amount: 2, target: 'all_players' }],
          },
        },
      ],
    },
  },
  the_guardian: {
    id: 'the_guardian',
    name: 'The Guardian',
    act: 1,
    tier: 'boss',
    hp: [40, 80, 120, 160],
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
                label: 'AoE 2 Hit, 5 Block per player',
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
                label: 'Mode Shift: AoE 6 Hit',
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
              action: {
                id: 'roll_attack',
                label: 'AoE 2 Hit',
                effects: [{ type: 'hit', damage: 2, hits: 1, target: 'all_players' }],
              },
            },
            {
              color: 'red',
              action: {
                id: 'twin_slam',
                label: 'AoE 4 Hit, Enters Attack Mode at start of next round',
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
};

export const VERIFIED_CATALOG: EngineCatalog = {
  cards: VERIFIED_CARDS,
  enemies: VERIFIED_ACT1_ENEMIES,
  relics: VERIFIED_RELICS,
};
