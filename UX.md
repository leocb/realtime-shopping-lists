# User Experience

## Principles

- One hand, one thumb, one cart. Primary actions sit in the bottom third of the screen.
- The list is the product. Open a list and the items are already there, grouped, with the add bar waiting.
- Hide complexity. A user never sees an ID, a sync state, an AI model name or a storage error.
- Every action answers with motion. A tap that produces nothing is a bug.
- The page never zooms on a two-finger pinch. The layout is already sized for one hand.
- Calm surfaces, playful details. Emoji and color carry personality; the layout stays quiet.
- Destructive actions are always two steps and never a surprise.

## Navigation map

```mermaid
flowchart TD
  Login["Welcome<br/>Google / email"] --> Profile["Profile setup<br/>name + photo"]
  Profile --> Home["Lists home"]
  Home --> List["List"]
  Home --> Archive["Archive"]
  Home --> Settings["Settings"]
  Home --> NewList["New list"]
  NewList --> List
  List --> ItemSheet["Item sheet"]
  List --> Scan["Scan barcode"]
  List --> History["History (inline below)"]
  List --> Menu["List menu"]
  List --> Members["Members + invite"]
  Menu --> Pricing["Price session"]
  Menu --> Expenses["Expenses"]
  Menu --> KnownItems["Known items"]
  Menu --> ListSettings["List settings<br/>name, icon, isles, places"]
  ListSettings --> Pricing
  Expenses --> Pricing
  Pricing --> Report["Saved report"]
  Report --> Pricing
  Menu --> Duplicate["Duplicate"]
  Menu --> Clear["Clear"]
  Menu --> ArchiveAction["Archive"]
  Menu --> Delete["Delete"]
  Settings --> ProfileSettings["Profile"]
  Settings --> Appearance["Theme + language"]
  Settings --> Integrations["Barcode scan integrations"]
  Settings --> Notifications["Notifications"]
  Settings --> DeleteAccount["Delete account"]
  InviteLink["/join/token"] --> Join["Join preview + confirm"]
  Join --> List
```

## Screens

### Welcome and auth

Full height, logo, two choices: Continue with Google and Sign in with a passkey. A "New here? Create a passkey" link switches to registration, which asks for a name and creates the passkey. There are no passwords, no email login, no sign up form and no password reset. The header keeps only the logo and the account avatar; tapping the avatar opens Settings, which holds language and theme.

Passkeys use the platform authenticator (Touch ID, Face ID, Windows Hello or a security key). Registration creates the account and goes straight to profile setup. Sign in asks the platform to choose a passkey and completes entirely inside the installed PWA, so it does not depend on email links or Safari handoff.

### Lists home

Cards ordered by the current user's last use. A card shows the list icon and name, up to two active store names plus `+N`, a compact progress ring (bought vs total), the isles' emojis and member avatars. Archived lists live behind the Archive tab. Floating "New list" action bottom right. Pull to refresh is not needed; data is realtime.

Empty state: one friendly line, one action.

### New list

Name field, list icon, optional "Reuse isles from" picker and the isle editor. No store is selected. The list is created with its own copy of the chosen isles; later lists never share a live isle definition.

### List

Sticky glass header: a large list icon immediately left of the list name, active store names below, member avatars, menu. Tapping outside the open menu closes it. Body: one separator per isle in the list's manual order, each collapsible with a count and emoji. The isle header is a tinted sticky band that stays pinned below the app header while its items scroll, then leaves with the next isle. Items show the name and `[Brand] · [Quantity]`, without thumbnails, plus a delete action and a monochrome Buy check at the far right. Unsorted items appear last under a virtual separator, only when they exist. History sits below the active items, collapsed by default; tapping the header opens it. Groups are by day and one hour sessions; each bought row shows the buyer's photo with a small check overlay, the name, `[Brand] · [Quantity]`, Undo and Add to list, without product thumbnails. Tapping the row opens the item sheet and saves edits in place, keeping the item in History. Add to list copies it back as an active item, merging the quantity when the same item and unit is already active. The add bar is fixed at the bottom: text field, scan button, add button.

The add bar suggests products while typing: fuzzy matches from this list's catalog, active items and history, with brand, last quantity and isle pre-filled. Tapping Add uses only the typed text; a suggestion is used only when the user taps it. Every suggestion has a hide action that asks Keep or Hide; Hide deletes the catalog entry and its place associations and hides the name from suggestions until the item is added again. Selecting a suggestion opens the item sheet with its values. The scan button in the add bar opens the camera and opens the item sheet with the scanned product. Adding a product that is already active, with the same unit, increments its quantity instead of duplicating.

Item sheet: a compact card, centered on desktop and aligned near the top on mobile so the keyboard never covers it. Browser and Android back close the sheet instead of leaving the list. It holds name and scan, brand, isle picker, quantity stepper, unit picker, and then the scanned product data below the quantity section. The product card shows the image cropped to fill the left column; tapping it opens the photo full screen. Brand, Size, Nutri-Score and NOVA appear on the right; the Nutri-Score and NOVA values are compact badges with a short description and clear spacing. Allergens, ingredients and a nutrition table with the daily value percentage follow. When the product has a barcode, it sits above the card with a Refresh action that pulls the product again. The scanned name and brand appear only in their fields. Fields and secondary buttons share the same white glass as the product card. The isle and unit pickers are styled dropdowns; the unit list opens upward and to the left so the card never clips it. Actions are ordered Delete on the far left, then Cancel and Save on the far right. Closing the sheet with unsaved changes asks whether to save, discard or keep editing. Quantity uses large minus and plus buttons; holding one repeats and accelerates the step, and pressing them never pulls focus back to the name field. Liters and kilograms step by 0.1, other units by 1. Deleting asks for confirmation. Every main form action sits on the far right.

Isles collapse per viewing session and reset on reload. Items inside a section are ordered by name. History starts collapsed each visit; groups are separated by day and by purchase sessions, with buyer names, Undo and Add to list. A session ends at one hour or as soon as it is priced. History loads the 10 most recent sessions, with a "View more sessions" button inside the section that loads 10 more each time.

### Scan

Camera preview with a scanning frame, torch where supported, tap the preview to focus with continuous autofocus when tap to focus is unavailable, manual GTIN entry, and photo upload as fallback. After a detection: the scanner closes, the screen locks with "Looking for info..." while the lookup is in transit, then the product preview card with name, image, brand, quantity suggestion and isle, then Add. The same lock appears when scanning from the item sheet. If lookup fails: item name empty, isle and quantity still available.

### Buy, remove and undo

Buy triggers a particle burst and a quick row transition into History. A toast offers Undo for a few seconds, and History rows keep an undo action. Undo restores the item to its list.

Removing an item asks for confirmation. A toast offers Undo for a few seconds and recreates the item with the same name, brand, isle, quantity and status.

### Members and invite

No owner or member titles: every member is equal. Every member can invite, remove another member with a snapshot copy, or leave. Invite shows the link with a copy button, a localized expiry date, and Revoke. Expired or revoked links lead to a clear "ask for a new link" screen. The last member leaving confirms that the list, its places, items, history and reports will be deleted for good.

### Join

The preview shows only the list name and member count. Signed-out visitors see Sign in to join; the invite route is preserved through Google or passkey sign in and comes back to the same list. Already a member: joining is idempotent and opens the list. Expired: explain and offer to go home.

### List settings

List name with the list icon at its left, isle list with move up and down buttons, then known places. Changes save automatically on blur or change, so there is no Save button. The top "Add isle" inserts at the top; when there are more than six isles, a second button at the end inserts at the bottom. Isle reordering saves atomically. Delete isle asks what happens to its items (they move to Unsorted). Under known places, each row shows the formatted CNPJ (or "No CNPJ") and an editable store name. The archive action asks for confirmation, hides the store and removes its receipt name associations; items and reports stay. Archived stores sit in a collapsible section with Restore, which brings the store back with no associations. Every member has the same permissions. There is no manual add-place button; places are created while pricing.

### Pricing

Session picker with the latest unpriced session selected, rendered as the shared dropdown. Sessions that already have a report cannot be selected; the screen offers the existing report in Expenses instead. A purchase made after a session is priced starts a new session immediately, even within the one hour window. When there is no unpriced session, the screen records a receipt without a session: the manual wizard starts empty and the report is saved on its own. When Brazil SP NFCe is enabled in Settings, the screen asks for the receipt QR code and calls the self-hosted NFCe API, which reads the state consultation page without AI. When the toggle is off, the same screen opens a guided manual wizard: it pre-fills every item marked as bought in the selected session as an editable row with icon, name, quantity/unit, price field and remove action. The add form remains for an item that was not in the list originally. The review starts with every line collapsed, showing icon, known item name, quantity/unit and price; tapping a line expands its receipt name, match, name, quantity, unit, price, brand and isle for editing, and opening a line collapses the previous one. The match field is a search box, not a dropdown: typing fuzzy-matches known item name and brand and shows up to three scrollable results below the field. Focusing it scrolls the field near the top of the screen so the results fit above the keyboard. When the source is an NFCe receipt, the store is resolved from the CNPJ. A known CNPJ shows the store read-only. A new CNPJ either creates a place with an editable name prefilled from the receipt or links the CNPJ to an existing place with no CNPJ. A receipt or manual purchase without a CNPJ asks for an existing place or a new name; the locked store and place pickers show only the place name. Repeated printed rows are merged before matching. Negative rows such as a discount stay on one read-only line with the printed name and value. A matched line keeps the purchase name, because the receipt name is preserved for the association. A line with no match is added to history as a bought item using only the name, brand, isle and product data that are actually known. Purchases in the session that are absent from the receipt are listed with a Bought / Not bought choice; choosing Not bought returns them to the list without a price. A discount line is never turned into an item. Confirmed receipt names are remembered per store, so the next receipt from the same store fills the canonical item automatically, and one known item can collect several receipt names, including more than one from the same store. Confirm saves the report with the store and isle snapshots and applies every item change. Opening a saved report from Expenses loads its lines back into this review and updates that report instead of creating a new one; item history is not changed again and the store is locked.

### Expense report

Reports are grouped by month. Expenses starts with a rolling 12 month line chart of monthly spend, every month labelled by its number. The selected month opens with a localized monthly overview: a compact `MMMM / YYYY` dropdown ordered with the most recent month first, the number of sessions, the month total, a per-isle donut ordered by spend with the percentage inside every slice wide enough for it, and the isle rows ordered by spend with bars. Session cards follow, 10 at a time, with a "View more sessions" button. The most recent session is expanded and older sessions are collapsed. Session titles use the localized month name (`MMMM`), add the year when it is not the current year, and add the initial time when that day has more than one session. A session card shows its date, where it was bought, its total, spend per isle as an expandable bar list: tapping an isle reveals its items with a bar for each item total. The item list is ordered by isle without group headers and carries a "View all X items" summary with plural formatting. Each item row is a single line on wide screens with columns for icon, name, quantity, unit price and total; on narrow screens it becomes two lines. Unit price appears for kg, L, or when more than one unit was bought, normalized to kg/L. Discounts are shown only as a name and a negative value, never with a unit, and are excluded from the per-isle breakdowns. Each line shows its own price change from the previous purchase with an up or down marker, plus a history icon that expands every recorded price for that item. An edit action opens the report in Pricing. Reports are shared with the list.

### Known items

Known items are the list catalog. A search field with an inline search icon fuzzy-matches product name, brand, receipt name and barcode. A sort picker orders by Name, Last bought, Brand or Isle. Each row shows the canonical item and its brand. Tapping a row opens a modal with the editable canonical name, brand and isle, the read-only barcode with Refresh and Dissociate actions, the stored product details below, and every association as `place name -> receipt name` with a trash button that unlinks it immediately. Refresh looks the barcode up again and replaces the stored product snapshot without changing the canonical name or brand. Closing the modal with unsaved changes asks whether to save, discard or keep editing. Delete known item removes the catalog entry, its associations and hides the name from suggestions; existing items and reports stay.

### Settings

Profile (name, photo, Save next to the name field), Appearance (theme, language), Barcode scan integrations (a shared description of the optional BarcodeReport and Go-UPC keys used when the open product databases miss, each key label with a Get a key link, keys save on blur and a saved key hides its input until Delete key is used, plus the Enable Brazil SP NFCe for pricing switch), Notifications (global push toggle, per list unsubscribe), Account (delete account). On the first app open a one-time prompt offers notifications; declining points to Settings. Settings reflects the real browser permission: a blocked browser adds a calm explanation and how to allow it, instead of pretending notifications are on. Every save acknowledges with a brief animation.

### Archive

Same cards, muted, with Restore. No notifications.

### Delete account

Two confirmations: the consequences written in plain language, then type DELETE. After success, a short farewell screen and back to Welcome.

## Visual language

Liquid glass. The background is a soft mesh of blue and teal light behind a translucent page on `#F6F5F4`, with `#101719` as the foreground. Primary is `#136290`, secondary is `#3EA38B`, error is `#F71735`. Cards, bars and menus are frosted glass: translucent surfaces with a strong backdrop blur, a thin light border and a soft shadow. Modal backdrops are a subtle blue to teal frost over the page, never a flat grey veil, so the page stays legible behind every sheet and dialog in both themes. Corners stay rounded but compact: 20px cards, 24px modals and 14px controls. The header is a frosted band with a thin blue to teal gradient edge that keeps content readable while the mesh moves slowly behind it. The header background spans the full screen width while its contents stay aligned to the page column. Primary buttons use a blue gradient with darker edges and a colored glow, never flat grey. Light and dark share the same structure, with the dark theme using deep ink glass instead of white glass. The mesh animation stops under `prefers-reduced-motion`.

## Motion

| Action              | Acknowledgment                                                           |
| ------------------- | ------------------------------------------------------------------------ |
| Buy                 | Particle burst in the isle color, row slides out, History counter ticks. |
| Add item            | Row pops in at its sorted position, add bar pulses.                      |
| Quantity change     | Number rolls, row settles.                                               |
| Reorder isles       | Row lifts, slides into place, saves.                                     |
| Join or save        | Check draws itself.                                                      |
| Destructive confirm | Button presses in, screen fades.                                         |
| Copy link           | Link text flashes and a check appears.                                   |
| Push open           | List header glows once.                                                  |

Motion uses `motion` (Framer Motion) for layout transitions and `canvas-confetti` for celebrations, both loaded lazily. With `prefers-reduced-motion`, movement is replaced by a 150 ms opacity or color change. No action becomes silent.

## Copy tone

- Short, direct, human. Sentence case. No exclamation marks in errors.
- No em dash anywhere. Use a comma, a period or a colon.
- No explaining labels. Buttons say what happens: Buy, Add item, Invite, Copy link, Delete list.
- Errors say what the user can do, not what failed internally. Example: "That link has expired. Ask for a new invite link."
- Numbers and dates use the active locale.
- Examples.

| Context                 | en-US                                                 | pt-BR                                                             |
| ----------------------- | ----------------------------------------------------- | ----------------------------------------------------------------- |
| Empty list              | Nothing here yet.                                     | Nada por aqui ainda.                                              |
| Expired invite          | That link has expired. Ask for a new invite link.     | Esse link expirou. Peça um novo link de convite.                  |
| Offline                 | You are offline. Changes will sync when you are back. | Você está sem conexão. As mudanças vão sincronizar quando voltar. |
| Buy                     | Buy                                                   | Comprar                                                           |
| Scanned product missing | We could not find this product. You can still add it. | Não encontramos esse produto. Você ainda pode adicioná-lo.        |

## Accessibility and responsiveness

- Minimum touch target 44 px, visible focus rings, semantic landmarks, live regions for toasts.
- AA contrast in both themes, color never the only signal (bought also shows a check).
- Mobile first down to 320 px. On desktop the list is a centered column with place settings and expenses side by side, never a stretched table.
- Screen reader labels for icon-only buttons (scan, menu, archive, delete) come from i18n.
