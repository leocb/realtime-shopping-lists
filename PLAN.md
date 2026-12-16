# Plan

## Status

- M0 done.
- M1 done and verified against the emulators.
- M2 done: places, ordered isles, list creation, archive, restore, duplicate, clear, delete, unused place prompt.
- M3 done: items with units, fuzzy suggestions, per-list catalog, buy and undo, buyer attribution, history grouped by day and one hour sessions.
- M4 done: 7 day invite links, join preview and redirect, member list, removal with snapshot copy, member leave, revoke.
- M5 done: lazy scanner with self-hosted wasm, manual and photo fallbacks, Open Food Facts product details, BarcodeReport fallback with per-user key.
- M6 done: receipt pricing, editable review, shared expense reports and price history. Photo AI was replaced by Brazil SP NFCe and removed in 2.0.0.
- M7 done: presence heartbeat, grouped digests, item write trigger, minute sweep, per-list mute, global toggle, FCM registration, custom service worker and notificationclick deep links. Push stays disabled until a VAPID key is added.
- M8 done: offline banner, install prompt, contrast fixes, robots and meta description, installable PWA, 11 Playwright critical paths, Lighthouse 100 accessibility, 100 best practices, 100 SEO on the production origin.
- Post M8 polish: brand on items, compact and keyboard-safe item sheet, sticky isle headers, removable suggestions, manual add no longer auto-picks a suggestion, and receipt review reconciles quantities, extra items, missing purchases, valid printed barcodes and place name links.
- Notifications polish: one localized push per digest with the app icon, a first-open permission prompt, a Settings state that reflects the real browser permission, and deep links that open the list.
- NFCe pricing: a Settings toggle enables Pricing for São Paulo NFCe receipts. The app calls the self-hosted `nfce-api.leobottaro.com` service (`leocb/nfce_processing`), which fetches the state consultation page, parses the same lines on every scan and returns JSON. No OpenRouter key, no Jina and no Firebase function are involved.
- History and pricing polish: History is collapsed by default, bought items open the item sheet to edit in place, an Add to list action copies them back to the active list, and each pricing review line is edited inline with a read-only receipt name, the match below it, a desired name only when unmatched, a quantity stepper and a unit picker. Saved reports open back in the review screen for editing, the report line list shows each item's price change from the previous purchase with an expandable price history, and Known items lists every receipt name mapping for the place with the item sheet as its editor.
- Expense report polish: repeated receipt rows are grouped with summed quantity and total, discount rows stay read-only on a single line, and Expenses opens with a month selector, a monthly spend chart and a localized month card with a per-isle donut ordered by spend and percentage labels. Session isle rows expand to their items with per-item bars, and the report line list groups by isle ordered by spend with the isle emoji on each row.
- 2.0.0 place model: list-owned isles, list-scoped places identified by an optional CNPJ, per-store receipt name associations pointing at catalog entries, store and isle snapshots on reports, list settings, known-item multi-unlink and barcode dissociation, duplicate/snapshot copies, no roles, no owner titles, and the last member deleting the list. AI photo pricing is removed entirely. `migratePlaceModel` moves existing data to the example CNPJ.
- 2.1.0 polish: autosaved list settings with the icon before the name and new isles at the top, plus a bottom add button when there are more than six isles. Rolling 12 month line chart with the month dropdown inside the monthly overview, session and history pagination, expanded newest session, flat isle-ordered item list with responsive columns and unit prices, discounts excluded from isle breakdowns, localized session titles, full-width navbar, product data below the quantity section, unsaved-change confirmation, immediate association unlink, and search/sort for known items. Catalog barcodes are repaired from product snapshots.

- 2.4.0 review and list polish: match is a fuzzy search over known items with three scrollable results and focus scrolling, a matched line shows the known item name, only one line is open at a time, session titles use localized full month names, suggestions show the brand and ask Keep or Hide before hiding, and history rows drop the redundant buyer name.
- 2.5.0 product lookup: Open Food, Open Beauty, Open Products and Open Pet Food Facts are queried in parallel and the most complete product wins, with BarcodeReport and Go-UPC queried in parallel only when all four miss. Go-UPC has its own per-user key in Settings. Scans reuse a product already stored in the list catalog, and known item details can refresh a barcode from the providers.
- 2.5.1 undo toasts: buying an item or removing it shows a toast with the action and an Undo button. Undoing a purchase moves the item back to the list; undoing a removal recreates the item with its original fields.
- 2.5.3 settings and product tweaks: the item sheet shows the product barcode above its card with a Refresh action, each integration key description links to the page that issues the key, a saved key hides its input until it is deleted, keys save on blur, and NFCe pricing uses a switch.
- 2.6.0 pricing sessions: a receipt can be recorded without a recent session, and a purchase made after a session is priced starts a new session right away instead of waiting for the one hour gap.

## Remaining console blockers

- Firebase Storage has not been initialized. Profile photos fail in production until Get Started is clicked in the Storage console.
- `VITE_VAPID_PUBLIC_KEY` is empty, so push is intentionally disabled until a Web Push certificate exists.
- Passkey authentication is implemented through the `passkeyAuth` callable, with `iamcredentials.googleapis.com` enabled and the runtime service account holding `roles/iam.serviceAccountTokenCreator`. Google is enabled as the alternative sign in.
- The Firebase Email/Password provider is disabled, including email link sign in. Email login routes and strings were removed from the app.
- Production passkey registration, sign out, sign in and account deletion were verified end to end on `listas.leobottaro.com`; the test account was removed.
- One live NFCe scan should be run after the Functions deploy, because the state site rejects requests without browser-like headers.
- Production is live at `https://listas.leobottaro.com`, with passkey and Google sign in, Functions and Firestore rules deployed.
- Pending console work: the `listas` CNAME, the Firebase Storage bucket (Get Started) and the Google provider.
- A production env file was accidentally committed once. It was purged from Git history, `.env*` is now ignored, a CI secret guard was added, and the leaked Firebase web API key was rotated and deleted.

Milestones are sequential. Each one lands with docs, tests, lint, typecheck and build green, and a commit that references it.

## M0 Foundation

Scaffold, docs, tooling, theme, i18n shell, PWA manifest, CI and emulators.

Acceptance:

- `npm run dev`, `npm run build`, `npm run test`, `npm run lint`, `npm run typecheck` pass.
- Both locales resolve, theme toggle persists, reduced motion respected.
- GitHub Actions green on push.
- Cloudflare Pages build config documented with the custom domain.

## M1 Identity

Google and email auth, verification, reset, profile name and photo, route guards, settings shell, account deletion UI.

Acceptance:

- Email sign up, verification, sign in, reset and Google sign in tested against emulators.
- Profile name and photo saved and rendered from the memberships.
- All strings localized. Delete account flow reaches the callable and removes everything described in DATA_MODEL.md.
- Tests: auth flows, profile save, delete account cascade.

## M2 Lists and places

Places with ordered isles, place settings with move controls and any emoji, list creation requiring a place, list menu with duplicate, clear, archive, delete, home ordering by last use.

Acceptance:

- Reorder persists atomically and renders in list order.
- Duplicate copies active items and reuses the place. Clear keeps history. Archive is personal. Delete removes children and asks about an unused place.
- Tests: place CRUD and ordering, list lifecycle, duplicate, clear, archive, delete.

## M3 Items and history

Add, edit, delete items, quantity units, buy and undo, buyer attribution, history grouped by day and one hour sessions, realtime updates across two browser sessions, per-list product catalog, fuzzy suggestions, Unsorted bucket.

Acceptance:

- Two clients see item and purchase changes within one second.
- Sessions never mix days and split at one hour gaps.
- Suggestions work offline from the catalog.
- Tests: item CRUD, buy and undo, session grouping boundaries, suggestion ranking, realtime integration.

## M4 Sharing

Invite links valid 7 days, join, member list, roles, remove member with snapshot copy, revoke, leave, muted membership, ownership rules.

Acceptance:

- Invite rotation invalidates the old link. Expiry enforced server-side.
- Removed member receives a full snapshot list they own.
- Owner cannot be removed or leave. Members cannot clear or delete.
- Tests: join, expiry, remove member snapshot, role enforcement.

## M5 Barcode

Scanner lazy loaded, GTIN formats, camera permission and fallbacks, Open Food Facts integration, BarcodeReport fallback with own key, product snapshot, product sheet.

Acceptance:

- Login bundle does not include scanner code.
- Scanning a known EAN fills name, image and isle suggestion.
- OFF details render in both locales. Lookup failure never blocks adding.
- Tests: provider mapping, GTIN normalization, manual entry, fallback.

## M6 Receipts and expenses

Receipt pricing, strict extraction review, shared expense reports, per-item price history, mismatch handling. Photo AI was replaced by Brazil SP NFCe and removed in 2.0.0.

Acceptance:

- A scanned NFCe returns structured lines and a report after confirmation.
- Failed or malformed extraction is handled without a broken screen.
- Report visible to all members.
- A saved report can be reopened from Expenses, edited in the same review screen and updated in place.
- Tests: schema validation, matching, totals, report permissions, per-item price changes, report payload mapping, alias editing.

## M7 Notifications

Presence heartbeat, digest writes, sweep function, FCM web push, per-list mute, global toggle, iOS install guidance.

Acceptance:

- A member away from the app receives one grouped push for several changes.
- Active members see live updates and no push.
- Muted lists never notify. Own actions never notify.
- Tests: digest grouping, away detection, mute, FCM payload.

## M8 Polish and launch

Animation pass for every action, offline banner, install prompt, empty states, a11y audit, performance budget, Playwright critical paths, production setup, Cloudflare domain, Lighthouse pass.

Acceptance:

- Every interactive action has visible acknowledgment, reduced motion alternative.
- Initial bundle under 200 KB gzipped excluding unsplittable Firebase modules.
- Playwright: sign up, create place and list, add and buy items, share and join, price a session.
- Production deploy on listas.leobottaro.com with Auth authorized domains.
- Lighthouse PWA installable, performance above 90 on mobile throttling.

## Blockers and human steps

- Blaze billing must be enabled in the Firebase console. Without it, Identity Platform refuses to provision Auth and Cloud Storage cannot create a bucket. Everything else is built against the emulators.
- OAuth consent screen and Google provider configuration in the Firebase console.
- Cloudflare Pages project, custom domain and secrets.
- A real NFCe receipt for the production smoke test.

## Testing strategy

- Unit: pure logic (`session grouping`, `fuzzy rank`, `unit conversion`, `schema validation`).
- Integration: feature modules against Firestore emulators, including security rules with `@firebase/rules-unit-testing`.
- E2E: Playwright against `npm run emulators` and a built app.
- Bug fixes always begin with a failing test that reproduces the bug.

## Out of scope

- Native apps, offline-only local lists, anonymous access, budgets, splitting bills, barcode inventory numbers, price scraping from stores, cross-list product catalog, ownership transfer.
