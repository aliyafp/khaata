# Khaata architecture

## Current running mode

The browser app is a labelled local demo. `src/domain.ts` contains typed product and transaction models plus independent business calculations. `src/persist.ts` is the local persistence boundary. `src/App.tsx` supplies the UI and routes. `src/voice.ts` classifies a small set of English commands and returns navigation, query, draft or unknown results. Speech capture (`Web Speech API`) is isolated at the voice page; dictated/transcribed text goes through the same interpreter as typed text.

Persistent monetary fields are integer paise. Display formatting converts to INR. Product variants in this MVP are represented by one stock row per product; the relational schema separates `products` and `product_variants` for a future connected setup.

## Core transaction behavior

- A purchase updates quantity and weighted-average unit cost, and saves a purchase header and line in one state replacement.
- A sale checks stock, captures the current unit cost, reduces stock and saves its header and line together.
- Every manual quantity adjustment gets a transaction record and reason.
- Idempotency keys protect the service operation from repeated commits.
- The local browser write is not equivalent to a PostgreSQL transaction. Hosted data must use the included atomic RPC functions and RLS.

## Planned Supabase boundary

`supabase/migrations/202611300001_initial_schema.sql` defines store membership, products/variants, purchases/sales, item snapshots, stock movements, settings, indexes, RLS and atomic single-line purchase/sale functions. The UI is not yet wired to this backend. Before production, add authenticated store setup and member invitation, use service methods for reads and RPC writes, expose only the anon key, and test the SQL policies/functions against a real Supabase project.

## Voice and language

Wispr Flow currently fits as system-level dictation into the focused text control; no native embedding is claimed. Browser speech recognition is an optional separate path. Recognition language is configurable, but command matching is currently English-only. The interpreter does not execute financial changes; it produces a draft that is shown for explicit confirmation and then sent through the same transaction service as manual entry.
