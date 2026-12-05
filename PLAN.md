# Plan

## Status

- M0 done.
- M1 done and verified against the emulators.
- M2 done: places, ordered isles, list creation, archive, restore, duplicate, clear, delete, unused place prompt.
- M3 done: items with units, fuzzy suggestions, per-list catalog, buy and undo, buyer attribution, history grouped by day and one hour sessions.
- M4 done: 7 day invite links, join preview and redirect, member list, owner removal with snapshot copy, member leave, revoke.
- M5 done: lazy scanner with self-hosted wasm, manual and photo fallbacks, Open Food Facts product details, BarcodeReport fallback with per-user key.
- M6 done: receipt photo upload, deepseek-v4.1-flash extraction through the user's OpenRouter key, editable review, shared expense reports and price history. A real paid receipt smoke test is still pending, and Firebase Storage must be enabled in the console before photo upload works in production.
- M7 done: presence heartbeat, grouped digests, item write trigger, minute sweep, per-list mute, global toggle, FCM registration, custom service worker and notificationclick deep links. Push stays disabled until a VAPID key is added.
- M8 done: offline banner, install prompt, contrast fixes, robots and meta description, installable PWA, 11 Playwright critical paths, Lighthouse 100 accessibility, 100 best practices, 100 SEO on the production origin.

## Remaining console blockers

- Firebase Storage has not been initialized. Profile photos and receipt uploads fail in production until Get Started is clicked in the Storage console.
- `VITE_VAPID_PUBLIC_KEY` is empty, so push is intentionally disabled until a Web Push certificate exists.
- Passkey authentication is implemented through the `passkeyAuth` callable, with `iamcredentials.googleapis.com` enabled and the runtime service account holding `roles/iam.serviceAccountTokenCreator`. Google is enabled as the alternative sign in.
- The Firebase Email/Password provider is disabled, including email link sign in. Email login routes and strings were removed from the app.
- Production passkey registration, sign out, sign in and account deletion were verified end to end on `listas.leobottaro.com`; the test account was removed.
- A paid OpenRouter key and a real receipt photo are still needed for one end-to-end pricing smoke test.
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

Photo pipeline, `priceSession` function, strict JSON schema, review screen, reports, per-item price history, mismatch handling, photo deletion and retention option.

Acceptance:

- Uploading 3 photos returns structured lines and a report after confirmation.
- Failed or malformed AI output is handled without a broken screen.
- Photos are deleted unless opted in. Report visible to all members.
- Tests: schema validation, matching, totals, report permissions.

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
- A real OpenRouter key and receipt photos for a production smoke test of pricing.

## Testing strategy

- Unit: pure logic (`session grouping`, `fuzzy rank`, `unit conversion`, `schema validation`).
- Integration: feature modules against Firestore emulators, including security rules with `@firebase/rules-unit-testing`.
- E2E: Playwright against `npm run emulators` and a built app.
- Bug fixes always begin with a failing test that reproduces the bug.

## Out of scope

- Native apps, offline-only local lists, anonymous access, budgets, splitting bills, barcode inventory numbers, price scraping from stores, cross-list product catalog, ownership transfer.
