import { emptyState, type State, type BusinessType } from "./domain";
import { supabase } from "./supabase";

export type CloudStore = { store_id: string; store_name: string; role: string };
export type LoadedStoreState = { state: State; revision: number };

function client() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export async function getMyStores(): Promise<CloudStore[]> {
  const { data, error } = await client().rpc("get_my_stores");
  if (error) throw error;
  return (data ?? []) as CloudStore[];
}

export async function createStore(name: string, businessType: BusinessType): Promise<string> {
  const { data, error } = await client().rpc("create_store_for_current_user", {
    p_name: name.trim(),
    p_business_type: businessType,
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Supabase did not return the new shop ID.");
  return data;
}

export async function loadStoreState(storeId: string): Promise<LoadedStoreState> {
  const { data, error } = await client().rpc("get_store_state", {
    p_store_id: storeId,
  });
  if (error) throw error;
  const row = (data ?? [])[0] as
    | { state?: unknown; revision?: number | string }
    | undefined;
  if (!row || !row.state || typeof row.state !== "object") {
    throw new Error("The shop data from Supabase could not be read.");
  }
  const remote = row.state as Partial<State>;
  if (
    !Array.isArray(remote.products) ||
    !Array.isArray(remote.transactions) ||
    !remote.settings
  ) {
    throw new Error("The saved shop data has an unsupported format.");
  }
  return {
    state: {
      ...emptyState,
      ...remote,
      products: remote.products,
      transactions: remote.transactions,
      settings: { ...emptyState.settings, ...remote.settings },
      sampleData: remote.sampleData === true,
    } as State,
    revision: Number(row.revision ?? 0),
  };
}

export async function saveStoreState(
  storeId: string,
  state: State,
  expectedRevision: number,
): Promise<number> {
  const { data, error } = await client().rpc("save_store_state", {
    p_store_id: storeId,
    p_state: state,
    p_expected_revision: expectedRevision,
  });
  if (error) throw error;
  const revision = Number(data);
  if (!Number.isFinite(revision)) throw new Error("Supabase did not confirm the save.");
  return revision;
}
