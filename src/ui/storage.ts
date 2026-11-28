import type { HistoryState } from '../engine/history.ts';
import type { CombatState } from '../engine/types.ts';

const STORAGE_KEY = 'sts_bg_companion_state_v2';

export function loadSavedHistoryOrNull(): HistoryState<CombatState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HistoryState<CombatState>;
    if (!parsed?.present?.state?.players || !Array.isArray(parsed.present.state.enemies)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveHistory(history: HistoryState<CombatState>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore quota errors
  }
}
