# Khaata architecture

## Current running mode

Without Supabase configuration, the app starts with a local-device access screen and stores records in this browser. With `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`), `src/supabase.ts` creates a browser-safe client and `src/App.tsx` gates the workspace on the user's session. Email/password sign-up, sign-in, password reset and first-shop onboarding are implemented in `src/Auth.tsx` and the auth gate. Shop type is saved in `Settings.businessType`. `src/domain.ts` contains typed product and transaction models and calculations. `src/persist.ts` handles local mode; `src/cloud.ts` loads and saves authenticated shop snapshots.

Persistent monetary fields are integer paise. Display formatting converts to INR. Product variants in this MVP are represented by one stock row per product; the relational schema separates `products` and `product_variants` for a future connected setup.

## Core transaction behavior

- A purchase updates quantity and weighted-average unit cost, and saves a purchase header and line in one state replacement.
- A sale checks stock, captures the current unit cost, reduces stock and saves its header and line together.
- Every manual quantity adjustment gets a transaction record and reason.
- Idempotency keys protect the service operation from repeated commits.
- The local browser write is not equivalent to a PostgreSQL transaction. Hosted data must use the included atomic RPC functions and RLS.

## Supabase boundary

`202611300001_initial_schema.sql` establishes the normalized store/product/transaction model and its RLS policies. `202611300002_auth_and_store_state.sql` adds authenticated shop creation, a revisioned JSONB snapshot table, and RPCs for listing shops and reading/saving state. `202611300003_shop_type_onboarding.sql` stores the chosen shop type in the first cloud snapshot. Snapshot RPCs verify store membership; clients cannot write the snapshot table directly. The browser uses only the anon/publishable key; Supabase Auth supplies the user token.

The current UI persists a complete `State` JSON snapshot per shop, so multi-line changes stay together and optimistic revisions detect concurrent edits. Signing back into the same Supabase project loads that user's shop snapshot. The normalized tables and transaction RPCs are foundation for a later migration; the frontend does not write them yet. Staff invitations and importing existing local records are not implemented. Apply all migrations and configure Auth redirect URLs before using a real project.

## Voice and language

The voice page records a continuous browser speech session until the owner stops it. `src/ledger.ts` splits clear quantity-item-price phrases into multi-item purchase or sale rows and suggests categories from both item terms and the selected shop type. Kirana, clothing and footwear profiles use different category families; product forms relabel size as pack size or shoe/clothing size. Hindi and Kannada are available as browser recognition languages; automatic parsing remains heuristic and should be checked. Rows are rendered as an editable book page, then committed through the same transaction service as manual entries. Unknown purchase items can create a product record; unknown sale items must be added to stock first. Speech is handled by the browser and not sent to an AI service.
