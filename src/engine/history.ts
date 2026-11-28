/**
 * Immutable Undo/Redo history wrapper for CombatState.
 * Essential for tabletop play where players frequently rewind mistakes or re-order plays.
 */

export interface HistoryEntry<T> {
  label: string;
  state: T;
  timestamp: number;
}

export interface HistoryState<T> {
  past: HistoryEntry<T>[];
  present: HistoryEntry<T>;
  future: HistoryEntry<T>[];
  maxDepth: number;
}

export function createHistory<T>(initialState: T, label = 'Combat started', maxDepth = 100): HistoryState<T> {
  return {
    past: [],
    present: { label, state: structuredClone(initialState), timestamp: Date.now() },
    future: [],
    maxDepth,
  };
}

export function pushHistory<T>(history: HistoryState<T>, nextState: T, label: string): HistoryState<T> {
  const past = [...history.past, history.present];
  const trimmedPast = past.length > history.maxDepth ? past.slice(past.length - history.maxDepth) : past;
  return {
    ...history,
    past: trimmedPast,
    present: { label, state: structuredClone(nextState), timestamp: Date.now() },
    future: [],
  };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1]!;
  return {
    ...history,
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0]!;
  return {
    ...history,
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}
