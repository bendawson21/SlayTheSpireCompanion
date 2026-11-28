/**
 * Core domain types for Slay the Spire: The Board Game Rules Engine (Rules v2.27).
 * Framework-agnostic and purely serializable for localStorage + Undo/Redo.
 */

export type CharacterId = 'ironclad' | 'silent' | 'defect' | 'watcher';

export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

export type CombatPhase =
  | 'AWAIT_DIE_ROLL'
  | 'START_OF_TURN_TRIGGERS'
  | 'PLAYER_PLAY'
  | 'END_OF_TURN'
  | 'ENEMY_TURN'
  | 'VICTORY'
  | 'DEFEAT';

export type CardType = 'attack' | 'skill' | 'power' | 'status' | 'curse';
export type CardRarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'colorless' | 'status' | 'curse';

export type EnemyLocation = number | 'boss';

export type PlayerTargetScope =
  | 'single_enemy'
  | 'row_aoe'      // All enemies in one chosen row AND always includes the Boss
  | 'all_enemies'  // All enemies in EVERY row AND always includes the Boss
  | 'self'
  | 'any_player'
  | 'all_players';

export type EnemyTargetScope =
  | 'row_player'   // The player in this enemy's row
  | 'all_players'  // AoE symbol on enemy action
  | 'self_enemy'   // Enemy Block and Strength always go to the enemy
  | 'all_enemies'; // e.g. Boss buffing all enemies

export type StatusTokenType = 'vulnerable' | 'weak' | 'poison' | 'strength';

export type DeckStatusCard = 'daze' | 'slimed' | 'burn';

// ============================================================================
// Composable Effect Primitives
// ============================================================================

export type VerificationStatus = 'rulebook_pdf' | 'board_game_scaled';

export type PlayerEffect =
  | {
      type: 'hit';
      damage: number;
      hits?: number;
      target: 'single_enemy' | 'row_aoe' | 'all_enemies';
      strengthMultiplier?: number; // Default 1; e.g. Heavy Blade = 3
      extraPerHit?: number;
      hitsEqualsX?: boolean;       // e.g. Whirlwind, Skewer
      bonusDamageIfPoisoned?: number; // e.g. Bane
    }
  | {
      type: 'direct_damage';       // Non-hit "damage": ignores STR/Weak/Vuln, CAN be blocked
      damage: number;
      target: 'single_enemy' | 'row_aoe' | 'all_enemies' | 'self' | 'all_players';
    }
  | {
      type: 'lose_hp';             // "Lose X HP": bypasses Block
      amount: number;
      target: 'single_enemy' | 'self';
    }
  | {
      type: 'gain_block';
      amount: number;
      target?: 'self' | 'any_player' | 'all_players';
      amountEqualsX?: boolean;
      bonusIfHasShiv?: number;     // e.g. Deflect (+1 Block if you have a Shiv)
    }
  | {
      type: 'apply_status';
      status: StatusTokenType;
      amount: number;
      target: PlayerTargetScope;
      amountEqualsX?: boolean;
      temporaryUntilEndOfTurn?: boolean; // e.g. Flex, Flex Potion
    }
  | {
      type: 'gain_energy';
      amount: number;
    }
  | {
      type: 'gain_shiv';
      amount: number;
    }
  | {
      type: 'heal';
      amount: number;
      target?: 'self' | 'any_player' | 'all_players';
    }
  | {
      type: 'draw_reminder';       // Physical cards are drawn on table; logged as prompt
      count: number;
    }
  | {
      type: 'discard_reminder';
      count: number;
    }
  | {
      type: 'exhaust_card';        // Triggers Exhaust synergies (Feel No Pain, Dark Embrace, etc.)
      count: number;
    }
  | {
      type: 'double_block';        // Entrench
    }
  | {
      type: 'double_strength';     // Limit Break
    }
  | {
      type: 'multiply_poison';     // Catalyst (2x or 3x)
      factor: 2 | 3;
      target: 'single_enemy';
    }
  | {
      type: 'body_slam';           // Deal Hit damage equal to current Block
      target: 'single_enemy';
    }
  | {
      type: 'add_power';
      powerId: ActivePowerId;
      stacks?: number;
    }
  | {
      type: 'grant_copy_next';     // Double Tap (attack) / Burst (skill)
      cardType: 'attack' | 'skill';
      charges: number;
    }
  | {
      type: 'corpse_explosion';    // Mark enemy so on death it deals AoE damage
      target: 'single_enemy';
    }
  | {
      type: 'add_status_card';
      card: DeckStatusCard;
      count: number;
      target: 'self' | 'all_players';
    };

export type EnemyEffect =
  | {
      type: 'hit';
      damage: number;
      hits?: number;
      target: 'row_player' | 'all_players';
    }
  | {
      type: 'gain_block';
      amount: number;
      perPlayer?: boolean;         // e.g. Guardian "5 Block per player"
    }
  | {
      type: 'gain_strength';
      amount: number;
      target?: 'self_enemy' | 'all_enemies';
    }
  | {
      type: 'apply_status';
      status: 'vulnerable' | 'weak';
      amount: number;
      target: 'row_player' | 'all_players';
    }
  | {
      type: 'add_status_card';
      card: DeckStatusCard;
      count: number;
      target: 'row_player' | 'all_players';
    }
  | {
      type: 'enable_ability';
      abilityId: EnemySpecialAbilityId;
    }
  | {
      type: 'switch_mode';
      modeId: string;
      atStartOfNextRound?: boolean;
    }
  | {
      type: 'summon';
      enemyDefId: string;
      count?: number;
    }
  | {
      type: 'noop';
      label: string;               // e.g. "Zzz... zzz..."
    };

// ============================================================================
// Cards, Powers & Relics
// ============================================================================

export type ActivePowerId =
  | 'barricade'       // Don't lose Block at Start of Turn
  | 'metallicize'     // End of turn: Gain X Block
  | 'feel_no_pain'    // Whenever you Exhaust a card, gain X Block
  | 'dark_embrace'    // Whenever you Exhaust a card, draw 1 card
  | 'combust'         // End of turn: Lose 1 HP, deal X damage to a row
  | 'juggernaut'      // Whenever you gain Block, deal X damage
  | 'evolve'          // Whenever you draw a Status/Daze, draw X cards
  | 'fire_breathing'  // Whenever you draw a Status/Daze, deal X AoE damage
  | 'rupture'         // Whenever you lose HP from a card, gain X Strength
  | 'corruption'      // Skills cost 0 and Exhaust
  | 'demon_form'      // Start of turn: Gain X Strength
  | 'berserk'         // Start of turn: Gain X Energy
  | 'accuracy'        // Shivs deal +X damage
  | 'noxious_fumes'   // Start of turn: Apply X Poison to a row
  | 'infinite_blades' // Start of turn: Gain X Shiv
  | 'after_image'     // End of turn / per card played Block (per BG text)
  | 'a_thousand_cuts' // Whenever you play a card / end of turn damage
  | 'envenom'         // Whenever unblocked Hit damage is dealt, apply Poison
  | 'footwork'        // Extra Block per Block card/effect
  | 'tools_of_trade'  // Start of turn: Draw 1, Discard 1
  | 'well_laid_plans' // End of turn: Retain up to X cards
  | 'wraith_form'     // Damage prevention / intangible mechanics
  | 'blur_turn'       // Retain Block this round (cleared next turn)
  | 'rage_turn'       // Whenever you play an Attack this turn, gain X Block
  | 'flame_barrier_turn'; // When attacked this turn, deal X damage back

export interface CardSide {
  cost: number | 'X' | null;       // null = Unplayable
  text: string;
  effects: PlayerEffect[];
  exhaust?: boolean;
  ethereal?: boolean;
  innate?: boolean;
  retain?: boolean;
  unplayable?: boolean;
}

export interface CardDefinition {
  id: string;
  name: string;
  character: CharacterId | 'colorless' | 'status' | 'curse';
  rarity: CardRarity;
  cardType: CardType;
  base: CardSide;
  upgraded?: CardSide;
  verification?: VerificationStatus;
}

export interface DeckCardEntry {
  cardId: string;
  upgraded: boolean;
  count: number;
}

export type RelicTriggerType =
  | 'start_of_combat'
  | 'start_of_turn'
  | 'die'
  | 'end_of_turn'
  | 'end_of_combat'
  | 'once_per_combat'
  | 'once_per_room'
  | 'passive';

export interface RelicDefinition {
  id: string;
  name: string;
  isBossRelic?: boolean;
  trigger: RelicTriggerType;
  dieFaces?: DieFace[];
  text: string;
  effects?: PlayerEffect[];
  verification?: VerificationStatus;
}

export interface PotionDefinition {
  id: string;
  name: string;
  text: string;
  effects: PlayerEffect[];
  usableOutOfCombat?: boolean;
  verification?: VerificationStatus;
}

// ============================================================================
// Enemies
// ============================================================================

export type EnemySpecialAbilityId =
  | 'spore_cloud'     // Fungi Beast: On death, apply 1 Vulnerable to attacker / row player
  | 'curl_up'         // Red/Green Louse: First time it takes damage, gains Block
  | 'enraged'         // Gremlin Nob: After you play a Skill, you take 1 damage
  | 'mode_shift'      // The Guardian: If starts turn with no Block, skips attack & enters Defensive Mode next round
  | 'sharp_hide'      // The Guardian (Defensive Mode): After you play an Attack, take 1 damage
  | 'acts_last'       // Acts after other enemies in enemy turn
  | 'thorns';         // Deals damage when hit

export interface EnemyActionSpec {
  id: string;
  label: string;
  effects: EnemyEffect[];
}

export interface CubeActionSlot {
  color: 'gray' | 'red'; // Gray slots are one-time and not repeated when wrapping
  action: EnemyActionSpec;
}

export interface EnemyModeSpec {
  id: string;
  name: string;
  slots: CubeActionSlot[];
  abilities?: EnemySpecialAbilityId[];
}

export type EnemyBehaviorPattern =
  | {
      kind: 'single';
      action: EnemyActionSpec;
    }
  | {
      kind: 'die';
      byFace: Record<DieFace, EnemyActionSpec>;
    }
  | {
      kind: 'cube';
      slots: CubeActionSlot[];
    }
  | {
      kind: 'modes';
      initialModeId: string;
      modes: Record<string, EnemyModeSpec>;
    };

export interface EnemyDefinition {
  id: string;
  name: string;
  act: 1 | 2 | 3 | 4;
  tier: 'first_encounter' | 'encounter' | 'summon' | 'elite' | 'boss';
  /** Fixed HP (number) OR player-count scaled [1p, 2p, 3p, 4p] */
  hp: number | [number, number, number, number];
  behavior: EnemyBehaviorPattern;
  initialAbilities?: EnemySpecialAbilityId[];
  curlUpBlock?: number;
  thornsDamage?: number;
  summonsAtStart?: string[];
  /** Summons spawned on death (e.g. Board Game Slime Boss split on death!) */
  summonsOnDeath?: string[];
  actsLast?: boolean;
  notes?: string;
  verification?: VerificationStatus;
}

// ============================================================================
// Runtime Combat State
// ============================================================================

export interface PlayerState {
  id: string;
  name: string;
  character: CharacterId;
  row: number;
  hp: number;
  maxHp: number;
  block: number;
  energy: number;
  strength: number;
  /** Temporary Strength (Flex / Flex Potion) removed at End of Player Turn */
  tempStrengthLoss: number;
  weak: number;
  vulnerable: number;
  shivs: number;
  /** Active persistent/turn powers mapped by powerId -> stacks */
  powers: Partial<Record<ActivePowerId, number>>;
  /** Pending copy charges (e.g. Double Tap, Burst) */
  copyNextAttack: number;
  copyNextSkill: number;
  /** Relics owned by this player */
  relicIds: string[];
  /** Relics flipped face-down (used once per combat/room) */
  usedRelicIds: string[];
  /** Held single-use potions (max 3) */
  potionIds: string[];
  /** Player's current deck list for fast card-aware selection */
  deck: DeckCardEntry[];
  /** Status/Daze cards known to be in hand for End-of-Turn reminder/Burn math */
  burnsInHand: number;
}

export interface EnemyInstance {
  instanceId: string;
  defId: string;
  name: string;
  tier: EnemyDefinition['tier'];
  location: EnemyLocation; // Row index (0 = top, 1 = bottom, etc.) or 'boss'
  positionInRow: number;   // 0 = leftmost, summons to the right (1, 2, ...)
  hp: number;
  maxHp: number;
  block: number;
  strength: number;
  weak: number;
  vulnerable: number;
  poison: number;
  /** Active cube track slot index (for cube/modes enemies) */
  cubeIndex: number;
  /** Active mode id (for multi-mode bosses like The Guardian) */
  activeModeId?: string;
  /** Scheduled mode transition at start of next round */
  pendingModeId?: string;
  /** Active special abilities currently turned on */
  activeAbilities: EnemySpecialAbilityId[];
  curlUpBlock: number;
  curlUpTriggered: boolean;
  thornsDamage: number;
  actsLast: boolean;
  corpseExplosion: boolean;
  dead: boolean;
}

export interface CombatLogEntry {
  id: number;
  round: number;
  phase: CombatPhase;
  message: string;
}

export interface CombatState {
  act?: 1 | 2 | 3;
  round: number;
  phase: CombatPhase;
  dieRoll: DieFace | null;
  players: PlayerState[];
  enemies: EnemyInstance[];
  log: CombatLogEntry[];
  nextLogId: number;
  /** Tracks which status type (burn/slimed) is active for Status cards this combat */
  activeStatusMode: 'burn' | 'slimed' | null;
  /** Step-by-step Enemy Turn tracking */
  enemyTurnBlockCleared?: boolean;
  resolvedEnemyIds?: string[];
  modeShiftReadyIds?: string[];
}

export interface PlayCardOptions {
  upgraded?: boolean;
  targetEnemyId?: string;
  targetRow?: number;
  targetPlayerId?: string;
  xValue?: number;
  /** Override energy cost (e.g., Snecko, Madness, or free play) */
  overrideCost?: number;
  /** Skip energy deduction (useful for hybrid/manual sync) */
  ignoreEnergyCost?: boolean;
}
