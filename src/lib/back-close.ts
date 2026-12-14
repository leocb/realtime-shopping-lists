export const SHEET_STATE_KEY = 'shoppingListSheet';

type HistoryState = Record<string, unknown>;

function readState(state: unknown): HistoryState {
  return typeof state === 'object' && state !== null ? (state as HistoryState) : {};
}

export function pushSheetEntry(): void {
  window.history.pushState({ ...readState(window.history.state), [SHEET_STATE_KEY]: true }, '');
}

export function isSheetEntry(state: unknown): boolean {
  return readState(state)[SHEET_STATE_KEY] === true;
}

export function popSheetEntry(): void {
  if (isSheetEntry(window.history.state)) window.history.back();
}
