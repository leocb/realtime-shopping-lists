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

  OFF["Open Food Facts<br/>keyless"]
  BR["BarcodeReport<br/>user key"]
  OR["OpenRouter<br/>deepseek-v4.1-flash-1017"]
  FN --> OFF
  FN --> BR
  FN --> OR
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
  - receipt AI client and photo pipeline inside the session pricing action.
  - particles (`canvas-confetti`) after the first interaction, never on the login screen.
- Firestore is initialized with a persistent local cache and multi-tab support, which gives offline reads and queued writes. The UI shows an offline state and reconciles when the connection returns.
- Item suggestions use Fuse.js over the list catalog. Buying a product or editing an item updates the catalog with its last isle, quantity and usage count.
- Realtime subscriptions are per screen and detached on unmount. Lists home subscribes to membership metadata and hydrates each list and place snapshot. The list screen subscribes to items and the per-list product catalog, so two devices see adds and purchases immediately.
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

- Reads and writes go directly to Firestore with security rules. Client role checks are cosmetic.
- Destructive or multi-document operations go through Cloud Functions callables so they are atomic and clean up related documents:
  - `createList`, `duplicateList`, `clearList`, `deleteList`
  - `createInvite`, `revokeInvite`, `joinList`, `leaveList`, `removeMember`
  - `deleteAccount`
  - `priceSession`
- Functions use the Admin SDK. Every callable validates authentication, membership and role before acting, and returns localized error codes, not text.

## Cloud Functions

Region `southamerica-east1`, Node 22, gen2.

| Function             | Type                    | Purpose                                                                                             |
| -------------------- | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `createList`         | callable                | Creates a list and its owner membership, validates the place.                                       |
| `duplicateList`      | callable                | Copies active items into a new private list owned by the caller, reuses the place.                  |
| `clearList`          | callable                | Deletes active items, keeps purchases and reports.                                                  |
| `deleteList`         | callable                | Deletes list, memberships, items, products, reports and invites. Offers place deletion when unused. |
| `deletePlace`        | callable                | Deletes an owned place only when no list references it.                                             |
| `createInvite`       | callable                | Creates or rotates the 7 day invite token.                                                          |
| `getActiveInvite`    | callable                | Returns the owner's current invite token and expiry.                                                |
| `revokeInvite`       | callable                | Revokes the active token.                                                                           |
| `joinList`           | callable                | Resolves a token, validates expiry, adds membership.                                                |
| `leaveList`          | callable                | Removes own membership. Owner cannot leave.                                                         |
| `removeMember`       | callable                | Creates a full snapshot copy for the removed member, then removes membership.                       |
| `deleteAccount`      | callable                | Full cascade described in DATA_MODEL.md.                                                            |
| `priceSession`       | callable                | Sends receipt photos to OpenRouter, validates the extraction and deletes photos.                    |
| `saveExpenseReport`  | callable                | Stores the reviewed report after the user confirms the lines.                                       |
| `sweepNotifications` | scheduled, every minute | Flushes grouped push digests when the recipient is away or inactive.                                |
| `sweepInvites`       | scheduled, hourly       | Deletes expired invite documents.                                                                   |
| `health`             | HTTP                    | Readiness probe used by Playwright and uptime checks.                                               |
| `passkeyAuth`        | callable                | WebAuthn registration/login options and verification, minting Firebase custom tokens.               |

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
- Push permission is requested only after a user tap. On iOS the app must be installed to the home screen; if not installed the settings screen explains it instead of requesting permission. In-app updates remain realtime and never wait for the digest.
- FCM needs the VAPID public key in `VITE_VAPID_PUBLIC_KEY` and a Web Push certificate in the Firebase console. Without it Settings explains that push is not configured; everything else keeps working.
- FCM tokens are stored per device under `users/{uid}/devices`. Dead tokens are removed when FCM reports them invalid.

## Barcode and product lookup

- Scanner: `barcode-detector` ponyfill backed by `zxing-wasm`, loaded only inside the scan flow. Formats: EAN-13, EAN-8, UPC-A, UPC-E, ITF. Camera requires HTTPS and an explicit tap. Torch and tap-to-focus are enabled when the camera track exposes the capabilities; otherwise continuous autofocus stays on. Fallbacks: photo capture input and manual GTIN entry. The wasm reader is self-hosted at `/zxing_reader.wasm`, not fetched from a CDN. The document blocks two-finger pinch zoom and Safari gesture zoom.
- While a product lookup is in transit, a full screen lock shows "Looking for info..." and blocks input, from the add bar and from the item sheet.
- Providers behind one interface, always in this order:
  - Open Food Facts first: keyless, locale aware (`lc=en-US` / `lc=pt-BR`), returns name, brand, image, Nutri-Score, NOVA, allergens, ingredients, nutrition.
  - BarcodeReport second: general merchandise fallback, only tried when Open Food Facts has no product. Uses the key stored in `userSecrets/{uid}` and is called only from the `lookupBarcode` Cloud Function. Without a saved key the lookup stops after Open Food Facts.
- A successful lookup stores a product snapshot on the item and in the per-list product catalog, so suggestions work offline and survive API failures.
- No lookup ever blocks adding an item. Failures degrade to a name field.

## Receipt pricing pipeline

```mermaid
flowchart TD
  A["User opens Pricing<br/>picks one-hour session"] --> B["Adds 1 to 8 photos"]
  B --> C["Client compresses to 1600px / JPEG 0.8"]
  C --> D["Upload to Storage<br/>receipts/{listId}/{uid}/{uuid}.jpg"]
  D --> E["Call priceSession"]
  E --> F["Function calls OpenRouter<br/>strict JSON schema"]
  F --> G{"Valid JSON?"}
  G -- no --> F2["Retry once"] --> G
  G -- yes --> H["Validate totals<br/>store report draft"]
  H --> I["Delete photos<br/>unless opted in"]
  I --> J["Client review screen<br/>match lines to purchases"]
  J --> K["User confirms"]
  K --> L[("reports/{reportId}")]
  L --> M["Expense report<br/>per isle + price history"]
```

1. The user opens Pricing, picks the session (defaults to the latest one hour group) and adds 1 to 8 photos.
2. The client compresses each photo to max 1600 px and JPEG quality 0.8, uploads to `receipts/{listId}/{uid}/{uuid}.jpg`, and calls `priceSession`.
3. The function builds a structured request to OpenRouter (`deepseek/deepseek-v4.1-flash-1017`, strict JSON schema) asking for receipt currency, total, tax, tip and line items with quantity, unit and prices. It retries once on malformed output.
4. The function validates totals and stores the raw extraction on the report. It deletes the photos immediately unless the user opted to keep them.
5. The client shows a review screen: AI lines matched to purchased items with fuzzy matching, unmatched lines editable, totals flagged when line sum and receipt total disagree. Nothing is saved before the user confirms.
6. The confirmed report becomes visible to all list members and feeds per-item last price history.

The user supplies their own OpenRouter key in settings. It is written to `userSecrets/{uid}`, which the browser can write but never read. `priceSession` is rate limited to 5 calls per user per 10 minutes.

## Secrets

| Secret                             | Where                                | Read by              |
| ---------------------------------- | ------------------------------------ | -------------------- |
| Firebase web config                | build env                            | browser              |
| OpenRouter key                     | `userSecrets/{uid}.openRouterKey`    | Cloud Functions only |
| BarcodeReport key                  | `userSecrets/{uid}.barcodeReportKey` | Cloud Functions only |
| VAPID public key                   | build env                            | browser              |
| VAPID private key, service account | Functions env                        | Cloud Functions only |

## Environments and CI

- `npm run dev` runs against the Firebase Emulator Suite. `.env.development` (committed, demo values only) points the app at the emulators with project `demo-listas`.
- `npm run emulators` builds the functions and starts Auth, Firestore, Storage, Functions and the Emulator UI.
- Production values live only in the Cloudflare Pages build environment or in a local ignored `.env.production.local`. They are never committed, and `npm run check:secrets` plus CI enforce that.
- GitHub Actions runs `lint`, `typecheck`, `test`, `build` and Playwright against emulators on every push and pull request.
- No production credentials exist in CI. Cloudflare Pages builds production from `main`.

## Cost guardrails

- Firestore queries are indexed and bounded. The list screen loads items for one list. Product suggestions load at most 300 catalog entries per list.
- No polling loops. Presence is a 30 second heartbeat only while visible.
- Push digests avoid per-change notifications.
- Receipt photos are deleted after processing and cost a fraction of a cent per receipt.
- Storage holds avatars (max 512 px, about 50 KB) and at most transient receipt photos.

## Error handling

- Domain errors are typed codes (`invite_expired`, `not_member`, `owner_required`, `quota_exceeded`, `key_missing`, `ai_unreadable`). The UI maps them to localized strings.
- Unexpected errors go to a toast with a localized generic message and a retry action. They are logged without secrets.
- A React error boundary keeps the shell alive and offers a localized reload.
