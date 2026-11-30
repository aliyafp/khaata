import { emptyState, type State } from "./domain";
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
      ) {
        // Older demos shipped with sample records. Start clean so each shopkeeper
        // can try the ledger with their own information.
        if (parsed.sampleData) {
          localStorage.removeItem(KEY);
          return emptyState;
        }
        return parsed;
      }
    } catch {
      throw new Error("Saved Khaata records could not be read.");
    }
    throw new Error("Saved Khaata records are incomplete.");
  }
  return emptyState;
}
export function saveState(state: State) {
  localStorage.setItem(KEY, JSON.stringify(state));
}
export function resetState() {
  localStorage.removeItem(KEY);
  return emptyState;
}
