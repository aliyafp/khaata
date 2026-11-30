import { emptyState, makeDemo, type State } from "./domain";
const KEY = "khaata.local.v1";
export function loadState(): State {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as State;
      if (
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.transactions) &&
        parsed.settings
      )
        return parsed;
    } catch {
      throw new Error("Saved Khaata records could not be read.");
    }
    throw new Error("Saved Khaata records are incomplete.");
  }
  return makeDemo();
}
export function saveState(state: State) {
  localStorage.setItem(KEY, JSON.stringify(state));
}
export function resetState() {
  localStorage.removeItem(KEY);
  return emptyState;
}
