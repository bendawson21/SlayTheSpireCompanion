import type { CharacterId } from '../engine/types.ts';

const ENEMY_ART_MAP: Record<string, string> = {
  jaw_worm: './art/jaw_worm.jpg',
  cultist: './art/cultist.jpg',
  fungi_beast: './art/fungi_beast.jpg',
  red_louse: './art/red_louse.jpg',
  green_louse: './art/green_louse.jpg',
  small_slime: './art/small_slime.svg',
  acid_slime: './art/acid_slime.svg',
  spike_slime: './art/spike_slime.svg',
  large_slime: './art/large_slime.svg',
  looter: './art/looter.svg',
  blue_slaver: './art/blue_slaver.svg',
  red_slaver: './art/red_slaver.svg',
  mad_gremlin: './art/gremlin.svg',
  sneaky_gremlin: './art/gremlin.svg',
  fat_gremlin: './art/gremlin.svg',
  shield_gremlin: './art/gremlin.svg',
  gremlin_nob: './art/gremlin_nob.jpg',
  lagavulin: './art/lagavulin.jpg',
  sentries_elite: './art/sentries.jpg',
  sentry_a: './art/sentries.jpg',
  sentry_b: './art/sentries.jpg',
  the_guardian: './art/the_guardian.jpg',
  hexaghost: './art/hexaghost.jpg',
  slime_boss: './art/slime_boss.jpg',
};

const CHARACTER_ART_MAP: Partial<Record<CharacterId, string>> = {
  ironclad: './art/ironclad.jpg',
  silent: './art/silent.jpg',
};

export function getCharacterArt(character: CharacterId): string | undefined {
  return CHARACTER_ART_MAP[character];
}

export function getEnemyArt(enemyDefId: string): string | undefined {
  return ENEMY_ART_MAP[enemyDefId];
}
