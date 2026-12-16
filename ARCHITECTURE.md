# Architecture

## Overview

```mermaid
flowchart LR
  subgraph Client["Browser at listas.leobottaro.com"]
    SPA["React 19 SPA<br/>PWA service worker"]
    SDK["Firebase JS SDK<br/>offline cache"]
    SPA --> SDK
  end

  subgraph Firebase["Firebase project (southamerica-east1)"]
    AUTH["Auth<br/>email + Google"]
    DB[("Firestore<br/>source of truth")]
    STORAGE[("Storage<br/>avatars, temp receipts")]
    FN["Cloud Functions gen2<br/>callables + sweeps"]
    FCM["FCM<br/>push tokens"]
    SDK --> AUTH
    SDK <--> DB
    SDK --> STORAGE
    SDK --> FN
    FN --> DB
    FN --> STORAGE
    FN --> FCM
  end

  OFF["Open Food, Beauty,<br/>Products and Pet Food Facts<br/>keyless"]
  BR["BarcodeReport<br/>user key"]
  GU["Go-UPC<br/>user key"]
  FN --> OFF
  FN --> BR
  FN --> GU
  FCM --> SPA
```

The web app is static and hosted on Cloudflare Pages at `listas.leobottaro.com`. Firebase provides the backend only. There is no server rendering.

## Hosting

- Firebase project `realtime-shopping-lists`, Firestore and Cloud Functions in **São Paulo (`southamerica-east1`)**.
- Cloudflare Pages project `realtime-shopping-lists`, production branch `main`, build command `npm run build`, output `dist`.
- Live at `https://listas.leobottaro.com` and `https://realtime-shopping-lists.pages.dev`. The custom domain is a proxied CNAME to the Pages project.
- Custom domain `listas.leobottaro.com` with automatic TLS.
- `public/_redirects` contains `/* /index.html 200` for client-side routing.
- PWA: manifest with id, categories, launch handler, shortcuts for New list, Archive and Settings, generated 64/192/512 icons plus a maskable icon, iOS startup images, safe-area insets, `autoUpdate` service worker with `skipWaiting`, install prompt and offline banner. Theme color is primary `#136290` in light mode and ink `#101719` in dark mode.
- A new worker only serves the next document request, so a page opened before a deploy keeps running the bundle it booted with. `src/lib/service-worker-update.ts` watches for a worker that takes over the page, and `applyUpdateOnNextNavigation` reloads on the first in-app navigation after that, provided the page had a worker when it loaded. The update lands on the user's next tap instead of a second manual refresh, and a first install never triggers a reload.
- The manifest is localized per request by a Cloudflare Pages advanced-mode worker (`public/_worker.js`, routed only for `/manifest.webmanifest`). It prefers the `?lang` query, then the `shopping-lists.locale` cookie, then `Accept-Language`. Installing shows `Shopping List` or `Lista de Compras`, with localized shortcuts. `_routes.json` keeps the worker off every other asset.
- `public/_headers` sets immutable caching for hashed assets and `no-cache` for `index.html`, `sw.js` and the manifest.
- Environment variables live in Cloudflare Pages project settings for production and in `.env.local` locally. No secrets are committed.
- Firebase Auth authorized domains must include `listas.leobottaro.com`, `localhost` and the Pages preview domain `*.pages.dev`.
- **Blaze billing is required** to provision Identity Platform (Auth) and Cloud Storage on a new project. Auth and Firestore stay inside the free quota afterwards. Until billing is enabled, local development uses the emulators only.
- CI runs quality and end-to-end checks on every push. Deploys are always manual: `npm run deploy:web` builds and uploads the Pages bundle, `npm run deploy:functions` updates Cloud Functions. The Pages project has no Git provider connected, so a push never publishes the app.
- Cloud Functions only accept browser calls from `https://listas.leobottaro.com` and `http://localhost:5173` (CORS allowlist in `functions/src/index.ts`).

## Frontend

- Vite 8, React 19, TypeScript strict, Tailwind CSS 4 with CSS variables for themes. The visual system is liquid glass: translucent surfaces with backdrop blur over an animated mesh, defined by the tokens in `src/styles/index.css`.
- Routes are code split. Public screens (login, invite landing) form the initial bundle. Everything heavy is loaded on demand:
  - barcode scanner (`barcode-detector` and the WASM reader) inside the scan action.
  - particles (`canvas-confetti`) after the first interaction, never on the login screen.
- Firestore is initialized with a persistent local cache and multi-tab support, which gives offline reads and queued writes. The UI shows an offline state and reconciles when the connection returns.
- Item suggestions use Fuse.js over the list catalog. Adding a product or editing an item updates the catalog with its last isle, quantity and usage count. Hiding a suggestion asks Keep or Hide; Hide deletes its catalog entry and aliases and suppresses the name until it is added again.
- Realtime subscriptions are per screen and detached on unmount. Lists home subscribes to membership metadata and hydrates each list and its active store names. The list screen subscribes to items, the per-list product catalog and the list memberships, so two devices see adds, purchases and buyer photos immediately.
- i18next loads both locale bundles lazily. Number and date formatting use `Intl` with the active locale. See I18N.md.
- The theme follows the system by default with a manual override stored in the user document and mirrored in `localStorage` for first paint.

## Authentication

- Google popup and **WebAuthn passkeys**. These are the only sign in methods; passwords and email login do not exist. Both share the same route guards and onboarding flow.
- Passkeys use `@simplewebauthn/server` inside the `passkeyAuth` callable. Registration creates a `passkey_<uuid>` account, verifies the attestation, stores the credential server-side and returns a Firebase custom token. Login verifies the assertion against the stored credential and counter, then returns a custom token.
- RP ID defaults to `leobottaro.com`, so one passkey works on `listas.leobottaro.com` and future subdomains. Localhost is allowed in development. Origins are `https://listas.leobottaro.com`, `http://localhost:5173` and `http://127.0.0.1:5173`.
- Credentials and challenges are server-only collections. They are deleted with the account. There is no email, password, recovery email, or verification mail.
- Both `listas.leobottaro.com` and `localhost` remain authorized Firebase domains for Google sign in.
- The Firebase Email/Password provider is disabled. Email link, password login and sign-up are rejected by Identity Platform with `OPERATION_NOT_ALLOWED`; there is no email route left in the app.

## Data access

- Reads and writes go directly to Firestore with security rules. Client role checks are cosmetic. Every list member has the same privileges; non-members cannot read list data.
- Destructive or multi-document operations go through Cloud Functions callables so they are atomic and clean up related documents:
  - `createList`, `duplicateList`, `clearList`, `deleteList`
  - `createInvite`, `revokeInvite`, `joinList`, `leaveList`, `removeMember`
  - `deleteAccount`
  - `saveExpenseReport`, `updateExpenseReport`
  - `migratePlaceModel`
- Functions use the Admin SDK. Every callable validates authentication and list membership before acting, and returns localized error codes, not text.

## Cloud Functions

Region `southamerica-east1`, Node 22, gen2.

| Function              | Type                    | Purpose                                                                                        |
| --------------------- | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `createList`          | callable                | Creates a list with its isles and the first membership.                                        |
| `duplicateList`       | callable                | Copies list settings, isles, active items, catalog, active stores and aliases into a new list. |
| `clearList`           | callable                | Deletes active items, keeps purchases and reports.                                             |
| `deleteList`          | callable                | Deletes list, memberships, items, catalog, reports, places, aliases and invites.               |
| `createInvite`        | callable                | Creates or rotates the 7 day invite token. Any member can.                                     |
| `getActiveInvite`     | callable                | Returns the current invite token and expiry. Any member can.                                   |
| `revokeInvite`        | callable                | Revokes the active token. Any member can.                                                      |
| `describeInvite`      | callable                | Returns only the list name and member count for a public invite link.                          |
| `joinList`            | callable                | Resolves a token, validates expiry, adds membership.                                           |
| `leaveList`           | callable                | Removes own membership. The last member deletes the whole list.                                |
| `removeMember`        | callable                | Creates a full snapshot copy for the removed member, then removes membership. Any member can.  |
| `deleteAccount`       | callable                | Full cascade described in DATA_MODEL.md.                                                       |
| `saveExpenseReport`   | callable                | Stores the reviewed NFCe report after the user confirms the lines.                             |
| `updateExpenseReport` | callable                | Rewrites a saved report's lines from the review screen, after a membership check.              |
| `migratePlaceModel`   | callable                | One-time migration from the old shared-place model to list-scoped places.                      |
| `sweepNotifications`  | scheduled, every minute | Flushes grouped push digests when the recipient is away or inactive.                           |
| `sweepInvites`        | scheduled, hourly       | Deletes expired invite documents.                                                              |
| `health`              | HTTP                    | Readiness probe used by Playwright and uptime checks.                                          |
| `passkeyAuth`         | callable                | WebAuthn registration/login options and verification, minting Firebase custom tokens.          |

## Presence and notifications

```mermaid
sequenceDiagram
  autonumber
  participant A as Member A (active)
  participant DB as Firestore
  participant S as sweepNotifications
  participant F as FCM
  participant B as Member B (away)

  A->>DB: item added
  DB-->>B: realtime listener (if app open)
  A->>DB: append digest event for B
  B->>DB: presence away / heartbeat stops
  S->>DB: read open digests
  S->>DB: read presence
  Note over S: send when B is away<br/>or oldest event is 10 min old
  S->>F: one grouped push per list
  F-->>B: "Costco run: 4 changes"
  S->>DB: clear digest
```

- While the app is visible, the client writes `presence/{uid}` every 30 seconds with `state: "active"`. On `visibilitychange` to hidden it writes `state: "away"` immediately.
- Any write that affects other members appends an event to `digests/{uid}_{listId}` for every recipient except the actor, and increments a counter. Events contain only display data (actor name, item name, action) and are capped at 20.
- `sweepNotifications` runs every minute. For each digest it sends one push when either:
  - the recipient presence is `away` or has not been seen for 60 seconds, or
  - the oldest pending event is 10 minutes old.
- A digest is skipped when the recipient muted that list. After sending, the digest is cleared and the FCM tokens of all the recipient's devices receive one message with a deep link to the list.
- Push permission is requested only after a user tap. On the first eligible app open, an in-app prompt offers notifications and its Enable button asks the browser permission; declining points to Settings. On iOS the app must be installed to the home screen; if not installed the settings screen explains it instead of requesting permission. In-app updates remain realtime and never wait for the digest.
- The service worker lets Firebase Messaging display the notification payload once, with the app icon, badge and a per-list tag. Its click handler opens the list deep link before the SDK can swallow the navigation. Digest titles and actions are localized on the server from the user's mirrored `users/{uid}.locale`, including singular and plural titles. The active app locale is mirrored to the user document when it is missing, so server side notifications match the app language.
- FCM needs the VAPID public key in `VITE_VAPID_PUBLIC_KEY` and a Web Push certificate in the Firebase console. Without it Settings explains that push is not configured; everything else keeps working.
- FCM tokens are stored per device under `users/{uid}/devices`. Dead tokens are removed when FCM reports them invalid.

## Barcode and product lookup

- Scanner: `barcode-detector` ponyfill backed by `zxing-wasm`, loaded only inside the scan flow. Formats: EAN-13, EAN-8, UPC-A, UPC-E, ITF. Camera requires HTTPS and an explicit tap. Torch and tap-to-focus are enabled when the camera track exposes the capabilities; otherwise continuous autofocus stays on. Fallbacks: photo capture input and manual GTIN entry. The wasm reader is self-hosted at `/zxing_reader.wasm`, not fetched from a CDN. The document blocks two-finger pinch zoom and Safari gesture zoom.
- While a product lookup is in transit, a full screen lock shows "Looking for info..." and blocks input, from the add bar and from the item sheet.
- Providers behind one interface:
  - Open Food Facts, Open Beauty Facts, Open Products Facts and Open Pet Food Facts are queried in parallel first. All are keyless and locale aware (`lc=en-US` / `lc=pt-BR`) and return name, brand, image, Nutri-Score, NOVA, allergens, ingredients, size and nutrition. The most complete product wins. A tie keeps this order: Food, Beauty, Products, Pet Food.
  - BarcodeReport and Go-UPC are queried in parallel only when every open database misses. The most complete product wins, and a tie goes to Go-UPC. Each provider uses its own key stored in `userSecrets/{uid}` and is called only from the `lookupBarcode` Cloud Function. A provider without a saved key is skipped.
  - Completeness counts the filled fields the product sheet can show: brand, image, Nutri-Score, NOVA, allergens, ingredients, size and nutrition.
- A successful lookup stores a product snapshot on the item and in the per-list product catalog, so suggestions work offline and survive API failures. A later scan of a barcode already in that list's catalog reuses the stored snapshot instead of calling the providers.
- Known item details can refresh a barcode: it re-runs the lookup and replaces the catalog snapshot, keeping the canonical name and brand the user edited.
- No lookup ever blocks adding an item. Failures degrade to a name field.

## Receipt pricing pipeline

```mermaid
flowchart TD
  A["User opens Pricing<br/>NFCe enabled"] --> B["Scans the NFCe QR code"]
  B --> C["Client calls VITE_NFCE_API_URL/process-nfce"]
  C --> D["Resolve store by CNPJ<br/>or create/link a place"]
  D --> E["Client review<br/>group repeated rows, match purchases"]
  E --> F["User confirms"]
  F --> G[("reports/{reportId}<br/>place + isle snapshots")]
  G --> H["Expense report<br/>month + isles + price history"]
```

1. The user opens Pricing, picks an unpriced session (defaults to the latest unpriceable one hour group) and scans the NFCe QR code, or uses the manual wizard when NFCe is off. A session that already has a report is not offered; the user edits that report instead. When there is no unpriced session, Pricing opens in recording mode with no purchases to match. A purchase made after a report is saved starts a new session immediately.
2. The browser sends the scanned URL to `VITE_NFCE_API_URL/process-nfce`, the self-hosted FastAPI service. It returns JSON with `lancamento` and `itens`.
3. The client maps it into `ReceiptExtraction`, including `cnpj_emitente` and `emitente`. Repeated rows are grouped by normalized name and unit before matching.
4. The store is resolved by CNPJ. A known CNPJ reuses its list-scoped place. A new CNPJ creates a place with the receipt name, or links the CNPJ to an existing place with no CNPJ. An existing place is read-only in review; its name is edited in list settings.
5. The review shows the printed receipt name as read-only, a fuzzy search over known item name and brand below it, and an editable item name only when unmatched. Quantity uses the stepper with a unit picker, followed by price, brand and isle. Negative rows such as discounts stay on one read-only line.
6. On confirm, positive lines update the catalog and create a receipt name association per store. The report stores the store snapshot and the isle name/emoji snapshot, so later renames or archives never rewrite history.
7. Reports are visible to every list member. Each line shows the change from the previous purchase for that item and expands every recorded price.

### Brazil SP NFCe only

Pricing currently accepts Brazil SP NFCe receipts, or a guided manual wizard when the NFCe toggle is off. The Settings toggle chooses the method by region. Photo AI was removed entirely. The NFCe service is configured entirely by env vars (CORS origins, host, port, timeout, user agent) and must be deployed behind HTTPS. It is unauthenticated, so the reverse proxy should rate limit it.

### Old reports

Legacy AI reports stay readable with `source: 'ai'`. They have no store snapshot and can be linked to a place once when edited. New reports only use `nfce`.

## Secrets

| Secret                             | Where                                | Read by              |
| ---------------------------------- | ------------------------------------ | -------------------- |
| Firebase web config                | build env                            | browser              |
| BarcodeReport key                  | `userSecrets/{uid}.barcodeReportKey` | Cloud Functions only |
| Go-UPC key                         | `userSecrets/{uid}.goUpcKey`         | Cloud Functions only |
| VAPID public key                   | build env                            | browser              |
| VAPID private key, service account | Functions env                        | Cloud Functions only |

## Environments and CI

- `npm run dev` runs against the Firebase Emulator Suite. `.env.development` (committed, demo values only) points the app at the emulators with project `demo-listas`.
- `npm run emulators` builds the functions and starts Auth, Firestore, Storage, Functions and the Emulator UI.
- Production values live only in the Cloudflare Pages build environment or in a local ignored `.env.production.local`. They are never committed, and `npm run check:secrets` plus CI enforce that.
- `VITE_NFCE_API_URL` is a public build variable, not a secret. It must point to the HTTPS self-hosted NFCe service in the Cloudflare Pages environment. The API image is deployed separately from the web app.
- GitHub Actions runs `lint`, `typecheck`, `test`, `build` and Playwright against emulators on every push and pull request.
- No production credentials exist in CI. Cloudflare Pages builds production from `main`.

## Cost guardrails

- Firestore queries are indexed and bounded. The list screen loads items for one list. Product suggestions load at most 300 catalog entries per list.
- No polling loops. Presence is a 30 second heartbeat only while visible.
- Push digests avoid per-change notifications.
- Receipt photos are no longer part of the app. Profile avatars are resized client side to about 50 KB.
- NFCe pricing costs no AI tokens: the self-hosted service reads one public consultation page per scan. Only that service's egress must be allowed by the state site.
- Storage holds avatars only.

## Error handling

- Domain errors are typed codes (`invite_expired`, `not_member`, `quota_exceeded`, `key_missing`, `nfce_unreadable`). The UI maps them to localized strings.
- Unexpected errors go to a toast with a localized generic message and a retry action. They are logged without secrets.
- A React error boundary keeps the shell alive and offers a localized reload.
