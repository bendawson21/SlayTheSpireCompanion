/**
 * Official Slay the Spire: The Board Game constants (Rules v2.27).
 * Strictly board game values — never video game values.
 */

export const RULES_VERSION = '2.27';

export const BASE_TURN_ENERGY = 3;
export const MAX_ENERGY = 6;
export const BASE_DRAW_COUNT = 5;

export const MAX_PLAYER_BLOCK = 20;
export const MAX_PLAYER_STRENGTH = 8;
export const MAX_VULNERABLE = 3;
export const MAX_WEAK = 3;
export const MAX_GLOBAL_POISON = 30;
export const MAX_SHIVS = 5;
export const MAX_POTIONS = 3;

export const CHARACTER_BASE_MAX_HP = {
  ironclad: 10,
  silent: 9,
  defect: 9,
  watcher: 9,
} as const;
