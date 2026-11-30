# Khaata

**Live demo:** https://khaata-retail-register.embarko.app

A voice-first shop register for small Indian retailers. New shops start with an empty book so owners can enter their own stock, purchases and sales. Choose Kirana, Clothing, Footwear or General during setup to tailor categories and product details. Without Supabase settings, entries save in the current browser. With Supabase configured, Khaata provides email sign-up/sign-in, shop onboarding and per-shop cloud sync.

## What works in the local demo

- Dashboard and reports derived from recorded product and transaction data.
- Product list, search, stock alerts, adjustments and purchase/sale flows.
- Integer-paise money storage, weighted-average purchase cost and sale-time cost capture.
- Sale stock checks and a single-write local transaction update.
- Empty first-run workspace with no sample products or transactions; older sample data is cleared when the workspace opens.
- **Try sample data** in the top bar temporarily switches to business-type-specific demo records for a presentation. Edits in demo mode are temporary; turn it off to return to the saved shop records.
- Large voice recording control for continuous spoken lists, a reviewable book-page entry, item/category/quantity/price editing, and multi-item purchase or sale saving.
- English, Hindi and Kannada browser speech recognition choices. Browser availability and recognition quality vary. Item parsing is best with clear phrases such as “bought 2 rice at 50 each, 3 oil at 120 each”; ambiguous entries remain editable before saving.

## Run locally

1. Install Node.js 20.19+ or 22.12+ and npm.
2. Run `npm install`.
3. Run `npm run dev` and open the local URL Vite prints.
4. Run `npm run build` for a production build, or `npm test` for business-logic tests.

## Run with Docker

Docker and Docker Compose are required. From the project directory, run:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The Compose file builds the production app and serves it on port 3000. No `.env` file or secret keys are needed to start the local demo. To stop it, press `Ctrl+C` and run `docker compose down` in another terminal.

For a Docker build connected to Supabase, copy `.env.example` to `.env` (Compose reads `.env` for build arguments), fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, then run `docker compose up --build`. `.env` is ignored by Git.

## Connect Supabase

1. Create a Supabase project using an account you control.
2. In its SQL Editor, paste the whole [`supabase/setup.sql`](supabase/setup.sql) file and run it once. This is for a new, empty project. If migrations 001 and 002 were already run, run only migration 003 instead.
3. In Supabase Auth, enable email/password sign-in and add `http://localhost:5173/**` plus your hosted app URL to the allowed redirect URLs. Password reset uses the `/reset-password` route.
4. Copy `.env.example` to `.env.local`. From the Supabase Connect dialog, copy the Project URL to `VITE_SUPABASE_URL` and the **publishable key** to `VITE_SUPABASE_PUBLISHABLE_KEY`.
5. Run `npm run dev`. Khaata then signs in against Supabase and restores that user's saved shop snapshot on later visits.

Never use a Supabase secret/service-role key in this browser app or a public repository. The publishable key is meant for browser apps and must be paired with the included row-level security policies. Existing local browser records are not automatically copied into a new cloud shop.

## Voice and languages

The microphone uses the browser Web Speech API and records until the user taps to finish. The resulting words are parsed locally into editable ledger rows; the app does not send speech to an AI service. English, Hindi and Kannada can be selected for browser recognition. Automatic item splitting works best with clear quantity, item and unit-price phrases; always review the rows before confirming. Wispr Flow can also dictate into the focused text field; Khaata does not claim a native Wispr Flow integration.

Wispr Flow investigation: its official help describes desktop/mobile dictation workflows, while the official MCP connector is for accessing Flow content in compatible AI clients. No public in-app dictation SDK/API was verified for embedding Flow speech capture in Khaata. See [Wispr Flow setup](https://docs.wisprflow.ai/articles/3152211871-setup-guide) and [MCP connection guide](https://docs.wisprflow.ai/articles/9551372685-connect-an-mcp-client-to-wispr-flow-remote-mcp-server).

## Known limits

- Local browser storage is not a secure multi-user database; do not use it for real shop records across devices.
- Store data currently syncs as a revision-checked JSON snapshot under Supabase row-level security. The normalized product and transaction tables in the first migration are not yet used by the frontend, and inviting staff is not implemented.
- With Supabase configured, the signed-in user's shop records are restored from the shop's cloud snapshot on later visits. Without Supabase, records only persist in the same browser and device; local mode does not provide account login or cross-device sync.
- Shop type is selected during setup and can be changed in Settings. It tailors voice category suggestions and product size/pack fields; suggestions remain editable.
- Local browser records are not automatically migrated to Supabase. The cloud flow starts with a blank shop.
- Voice recognition, item splitting and category suggestions run in the browser and are heuristic. They are not a substitute for checking the written book entry.
- Product detail edits and archive are supported. Returns link back to the sale, cap the returned quantity, and let the user choose whether to add the item back to sellable stock. Full transaction corrections, a dedicated variant matrix, supplier records and return references in Supabase remain unimplemented. Do not treat this build as production-ready bookkeeping.
- Sample opening inventory is demonstration data. When creating a real product, add stock through a recorded purchase.
