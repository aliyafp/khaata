# Khaata

**Live demo:** https://khaata-retail-register.embarko.app

A voice-friendly shop register for small retailers. Without Supabase environment settings, the app opens in local demo mode and saves records in the current browser. With Supabase configured, it provides email sign-up/sign-in, shop onboarding and per-shop cloud sync.

## What works in the local demo

- Dashboard and reports derived from recorded product and transaction data.
- Product list, search, stock alerts, adjustments and purchase/sale flows.
- Integer-paise money storage, weighted-average purchase cost and sale-time cost capture.
- Sale stock checks and a single-write local transaction update.
- Sample dataset matching the supplied ₹25,750 purchase and ₹1,700 sale example. It is labelled and can be cleared from the banner or Settings.
- Type or speak shop questions with a review-before-save step for voice-prepared transactions. Browser speech recognition varies; dictation through Wispr Flow can also be used in a focused text field.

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

For a Docker build connected to Supabase, copy `.env.example` to `.env` (Compose reads `.env` for build arguments), fill the two browser-safe values, then run `docker compose up --build`. `.env` is ignored by Git.

## Connect Supabase

1. Create a Supabase project and run both SQL migrations in order from `supabase/migrations/` in the Supabase SQL Editor.
2. In Supabase Auth settings, enable email/password sign-in and add the app URLs to the allowed redirect URLs. For local development, add `http://localhost:5173/**`; add your hosted app URL (including `/reset-password`) for password resets.
3. Copy `.env.example` to `.env.local` and fill in the project URL and the browser-safe anon/publishable key from the Supabase project API settings.
4. Run `npm run dev`. With valid settings, Khaata opens the sign-in screen. Without them, it opens the local demo.

Never put a Supabase service-role key in frontend code or a public repository. Existing local browser records are not automatically copied into a new cloud shop.

## Voice and Wispr Flow

Khaata does not claim a native Wispr Flow integration. Wispr Flow is designed to dictate into the currently focused app field; the app keeps text-entry controls available for that workflow. The small microphone button uses the browser Web Speech API where supported and is a separate fallback. Browser recognition text is shown in the conversation before any transaction can be committed. The current local command interpreter understands only a limited English phrase set; language selection does not mean Hindi, Urdu or Kannada commands have been implemented.

Wispr Flow investigation: its official help describes desktop/mobile dictation workflows, while the official MCP connector is for accessing Flow content in compatible AI clients. No public in-app dictation SDK/API was verified for embedding Flow speech capture in Khaata. See [Wispr Flow setup](https://docs.wisprflow.ai/articles/3152211871-setup-guide) and [MCP connection guide](https://docs.wisprflow.ai/articles/9551372685-connect-an-mcp-client-to-wispr-flow-remote-mcp-server).

## Known limits

- Local browser storage is not a secure multi-user database; do not use it for real shop records across devices.
- Store data currently syncs as a revision-checked JSON snapshot under Supabase row-level security. The normalized product and transaction tables in the first migration are not yet used by the frontend, and inviting staff is not implemented.
- Local browser records are not automatically migrated to Supabase. The cloud flow starts with a blank shop.
- The initial screen loads a labelled sample store for quick evaluation. Clearing it starts a blank local store.
- Product detail edits and archive are supported. Returns link back to the sale, cap the returned quantity, and let the user choose whether to add the item back to sellable stock. Full transaction corrections, a dedicated variant matrix, supplier records and return references in Supabase remain unimplemented. Do not treat this build as production-ready bookkeeping.
- Sample opening inventory is demonstration data. When creating a real product, add stock through a recorded purchase.
