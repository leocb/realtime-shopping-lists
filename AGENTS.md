# Agent Rules

These rules apply to every agent and human contributing to this repository. Read them before changing code. When a rule and a shortcut conflict, the rule wins.

## Documents are part of the implementation

- Every behavior change updates the document that describes it: ARCHITECTURE.md, DATA_MODEL.md, UX.md, I18N.md or PLAN.md. A change without its document update is incomplete.
- New features start with a written flow in UX.md and, when data is involved, in DATA_MODEL.md. Write the docs first, then the code.
- Keep the docs short, concrete and current. Delete what is no longer true instead of letting it rot.

## Copy rules

- Never use an em dash in any user-facing string. Not in the UI, not in errors, not in notifications, not in emails.
- Do not write labels that explain what the app does, such as "This button adds an item". Use short action labels: "Add item", "Buy", "Invite".
- Never explain the UI in the UI. If a flow needs a paragraph, the flow is wrong.
- Hide complexity: no IDs, no technical states, no storage or AI jargon. Translate system errors into one calm sentence and localize it.
- Every user-facing string goes through i18next, including error messages, toast text, empty states, accessibility labels, page titles and notification bodies. There are no literal user strings in components. See I18N.md.
- Copy is localized for en-US and pt-BR at the same time. A key without both locales fails review.

## Testing

- Every feature ships with tests. Every bug fix starts with the failing test that reproduces the bug, then the fix, then the passing test. No fix is accepted without that sequence.
- Run `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build` before claiming work is done.
- Integration tests run against the Firebase Emulator Suite. Never test against production.
- Prefer testing behavior through the UI or the public module API. Do not test private implementation details.
- Flaky tests are bugs. Fix or delete them, never retry them into green.

## Bundle and performance

- The login and first paint must not download the barcode scanner, receipt AI, drag and drop, charts or particle libraries. Load them with dynamic `import()` inside the route or action that needs them.
- Check the build output before finishing a milestone. Initial JS should stay under 200 KB gzipped, excluding Firebase SDK pieces that cannot be split.
- Images are resized and compressed client side before upload. Receipt photos are temporary and deleted after processing.
- Firestore listeners are scoped to what the screen shows and detached on unmount.

## Motion and accessibility

- Every user action gets visible acknowledgment: a transition, a press state, a check animation, a particle burst, a list reorder animation. Silent actions are bugs.
- Respect `prefers-reduced-motion`: replace movement with a short opacity or color change, never with nothing.
- Controls are reachable by keyboard, focus is always visible, touch targets are at least 44px, text has AA contrast in both themes.
- Do not trap focus. Do not autoplay sound.

## Security and data

- **NEVER** commit a secret, API key, token, service account or production configuration. Not in source, tests, fixtures, screenshots, docs, commit messages or Git history. This is absolute.
- Production configuration lives only in Cloudflare Pages environment variables and in a local ignored `.env.production.local`. The repository may contain `.env.example` and `.env.development` with fake demo values only.
- If a secret ever reaches Git, rotate the credential immediately and purge the file from history. Deleting it in a later commit is not enough.
- Run `npm run check:secrets` before every push. CI runs it too.
- Firestore rules are the source of truth for authorization. Client-side role checks are cosmetic only.
- User supplied secrets (OpenRouter key, BarcodeReport key, Go-UPC key) are write-only from the client and readable only by Cloud Functions. Never log them, never return them to a browser, never commit them.
- No secrets in the repository. `.env.local`, service accounts and function environment variables stay untracked.
- Destructive operations (clear, delete list, remove member, delete account) are server-side callables with confirmation in the UI.
- Never widen Firestore rules to make a screen easier. Fix the query instead.

## Code

- TypeScript strict. No `any` without a comment that explains why.
- Components stay small and named after what they render. Business logic lives in `src/features/<feature>` and is unit tested.
- Prefer the existing primitives in `src/components/ui` over new one-off styles.
- No dead code, no commented out blocks, no TODO without an owner and a milestone in PLAN.md.
- Commits are scoped to a milestone and pass CI.

## Versioning

- The app uses SemVer and `package.json` is the source of truth.
- Major: changes that rewrite or remove a major part of the app, or break compatibility with existing data, clients or flows.
- Minor: incremental new features that add behavior without breaking existing flows.
- Patch: small changes, copy fixes and bug fixes.
- Bump the version automatically after every change, in the same commit as the change. A change without its bump is incomplete, so never wait to be asked.

## Definition of done

1. Behavior matches UX.md and DATA_MODEL.md.
2. No secret or production configuration in the diff or in Git history.
3. Docs updated.
4. en-US and pt-BR strings added, no em dash, no literal strings.
5. Unit and integration tests cover the happy path and the destructive paths.
6. `lint`, `typecheck`, `test`, `build` pass.
7. Motion and reduced motion checked.
8. No new heavy import in the initial bundle.
