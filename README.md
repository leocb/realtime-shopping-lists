# Shopping Lists

Realtime collaborative shopping lists PWA. Built with React and Firebase, hosted on Cloudflare Pages at [realtime-shopping-lists.pages.dev](https://realtime-shopping-lists.pages.dev), with the custom domain [listas.leobottaro.com](https://listas.leobottaro.com).

Two people can shop the same list at the same time, scan a barcode to add a product, mark items as bought, and price a shopping session from its São Paulo NFCe receipt.

## Features

- Sign in with Google or a WebAuthn passkey. No passwords and no email login.
- Profile with display name and photo.
- Multiple lists, sorted by your own last use, each with its own isles and icon.
- A list can hold many stores, identified by their CNPJ when the receipt prints one. Store names are editable in list settings, archived stores are hidden without deleting history.
- Optional sharing through invite links valid for 7 days, multi use, revocable. Every member has the same privileges; there are no owner or member titles.
- Realtime collaboration: items, quantities and purchases update live for every member.
- Places (supermarkets, stores) with isles you order by drag and drop. A place is required, so isle order is shared by every list using it.
- Any emoji as an isle icon, with a curated picker and full keyboard emoji input.
- Item quantity with units (ml, L, g, kg, unit, pack, dozen).
- Fuzzy suggestions from products previously added or bought in that list, including data captured from barcode scans.
- Buy button with buyer attribution. Purchases move to the History section, grouped per day and per one-hour session.
- Barcode scanning with Open Food, Open Beauty, Open Products and Open Pet Food Facts queried in parallel first, then optional BarcodeReport and Go-UPC fallbacks (own keys) when they miss. The camera has a torch and tap to focus where supported, with continuous autofocus otherwise. Product details include Nutri-Score, NOVA, allergens, ingredients and nutrition.
- Session pricing: scan a Brazil SP NFCe QR code and read it through the self-hosted NFCe API without AI, or add purchases with a guided manual wizard when NFCe is off, then get an editable expense report per session. Receipt names are learned per store, repeated receipt rows are grouped with summed quantity and total, saved reports reopen in the same review screen, and expenses start with a month selector, a monthly spend chart, a per-isle donut and expandable session isle rows before the price history.
- Known items: the list catalog with every store association, barcode refresh, barcode dissociation and delete-from-suggestions, without touching existing items or reports.
- Grouped push notifications when you are away or inactive for 10 minutes, with per-list unsubscribe.
- Light and dark themes, English (US) and Brazilian Portuguese.
- Installable PWA with offline reads and writes.
- Full account deletion, including shared-list cleanup and snapshot copies for members.
- Every destructive action is confirmed. Every user action is acknowledged with animation. `prefers-reduced-motion` is respected.

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, React Router, i18next, Firebase (Auth, Firestore, Storage, Cloud Functions, FCM), Cloudflare Pages. Tests with Vitest, Testing Library, Playwright and the Firebase Emulator Suite.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full picture.

## Documentation

- [AGENTS.md](AGENTS.md): rules for agents and contributors.
- [ARCHITECTURE.md](ARCHITECTURE.md): runtime architecture, hosting, background jobs.
- [DATA_MODEL.md](DATA_MODEL.md): Firestore collections, access rules, deletion cascades.
- [UX.md](UX.md): screens, flows, copy tone, animation rules.
- [I18N.md](I18N.md): locales, keys, formatting and string rules.
- [PLAN.md](PLAN.md): milestones and acceptance criteria.
- [nfce_processing](https://github.com/leocb/nfce_processing): self-hosted São Paulo NFCe API used by the QR pricing flow.

## Quick start

Requirements: Node 22 or newer, Java 21 for the Firebase Emulator Suite, Firebase CLI 15.

```bash
npm install
cp .env.example .env.local
npm run dev
```

The app runs against the Firebase Emulator Suite by default in development, using the committed demo values in `.env.development` (project `demo-listas`). See `.env.example` for the variable names.

Production values are never committed. Put them in a local ignored `.env.production.local` for a production build, or in the Cloudflare Pages environment for builds there. `npm run check:secrets` fails if any environment file or credential is tracked.

Firebase project `realtime-shopping-lists` lives in São Paulo (`southamerica-east1`). Blaze billing is still required once, in the Firebase console, to provision Auth and Cloud Storage.

Passkey sign in uses the `passkeyAuth` callable. Its runtime service account needs `roles/iam.serviceAccountTokenCreator` on itself, and the `iamcredentials.googleapis.com` API must be enabled, otherwise `createCustomToken` fails with `iam.serviceAccounts.signBlob` denied. Defaults in code are RP ID `leobottaro.com` and origin `https://listas.leobottaro.com`; see `functions/.env.example`.

```bash
npm run emulators   # Firebase Auth, Firestore, Storage and UI on :4000
npm run dev          # Vite on :5173
npm run test         # Vitest
npm run test:e2e     # Playwright against the emulators
npm run lint
npm run typecheck
npm run build
```

## Deploy

The web app is live on Cloudflare Pages at `https://realtime-shopping-lists.pages.dev`, with the custom domain `listas.leobottaro.com` attached. Firebase serves the backend only.

Deployments are always manual. The Pages project has no Git provider connected, so pushing to `main` only runs CI and does not publish the app.

```bash
npm run deploy:web        # build and upload dist to Cloudflare Pages
npm run deploy:functions  # deploy Cloud Functions to Firebase
```

Wrangler uses the browser login from `npx wrangler login` unless `CLOUDFLARE_API_TOKEN` is set. The underlying commands are:

```bash
npm run build
npx wrangler pages deploy dist --project-name realtime-shopping-lists --branch main
firebase deploy --only functions --project realtime-shopping-lists
```

One-time DNS record for the custom domain (Cloudflare zone `leobottaro.com`):

| Type  | Name     | Target                              | Proxy   |
| ----- | -------- | ----------------------------------- | ------- |
| CNAME | `listas` | `realtime-shopping-lists.pages.dev` | Proxied |

Remaining console steps: enable the Google provider and click Get Started in Firebase Storage. Deployment steps are also summarized in ARCHITECTURE.md.

## License

MIT. See [LICENSE](LICENSE).
