# Khaata architecture

## Current running mode

Without Supabase configuration, the browser app is a labelled local demo. With `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, `src/supabase.ts` creates a browser-safe client and `src/App.tsx` gates the workspace on the user's session. Email/password sign-up, sign-in, password reset and first-shop onboarding are implemented in `src/Auth.tsx` and the auth gate. `src/domain.ts` contains typed product and transaction models and calculations. `src/persist.ts` handles local mode; `src/cloud.ts` loads and saves authenticated shop snapshots. `src/voice.ts` classifies a small set of English commands and returns navigation, query, draft or unknown results.

Persistent monetary fields are integer paise. Display formatting converts to INR. Product variants in this MVP are represented by one stock row per product; the relational schema separates `products` and `product_variants` for a future connected setup.

## Core transaction behavior

- A purchase updates quantity and weighted-average unit cost, and saves a purchase header and line in one state replacement.
- A sale checks stock, captures the current unit cost, reduces stock and saves its header and line together.
- Every manual quantity adjustment gets a transaction record and reason.
- Idempotency keys protect the service operation from repeated commits.
- The local browser write is not equivalent to a PostgreSQL transaction. Hosted data must use the included atomic RPC functions and RLS.

## Supabase boundary

`202611300001_initial_schema.sql` establishes the normalized store/product/transaction model and its RLS policies. `202611300002_auth_and_store_state.sql` adds authenticated shop creation, a revisioned JSONB snapshot table, and RPCs for listing shops and reading/saving state. Snapshot RPCs verify store membership; clients cannot write the snapshot table directly. The browser uses only the anon/publishable key; Supabase Auth supplies the user token.

The current UI persists a complete `State` JSON snapshot per shop, so multi-line changes stay together and optimistic revisions detect concurrent edits. The normalized tables and transaction RPCs are foundation for a later migration; the frontend does not write them yet. Staff invitations and importing existing local records are not implemented. Apply both migrations and configure Auth redirect URLs before using a real project.

## Voice and language

Wispr Flow currently fits as system-level dictation into the focused text control; no native embedding is claimed. Browser speech recognition is an optional separate path. Recognition language is configurable, but command matching is currently English-only. The interpreter does not execute financial changes; it produces a draft that is shown for explicit confirmation and then sent through the same transaction service as manual entry.
