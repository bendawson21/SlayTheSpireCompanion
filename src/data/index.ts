import type { EngineCatalog } from '../engine/combat.ts';
import { ACT1_ENEMIES, ACT1_ENCOUNTER_PRESETS } from './enemies-act1.ts';
import { IRONCLAD_CARDS, createIroncladStarterDeck } from './ironclad.ts';
import { POTIONS, RELICS } from './relics-potions.ts';
import { SILENT_CARDS, createSilentStarterDeck } from './silent.ts';

export const FULL_CATALOG: EngineCatalog = {
  cards: {
    ...IRONCLAD_CARDS,
    ...SILENT_CARDS,
  },
  enemies: ACT1_ENEMIES,
  relics: RELICS,
  potions: POTIONS,
};

export {
  ACT1_ENEMIES,
  ACT1_ENCOUNTER_PRESETS,
  IRONCLAD_CARDS,
  SILENT_CARDS,
  RELICS,
  POTIONS,
  createIroncladStarterDeck,
  createSilentStarterDeck,
};
