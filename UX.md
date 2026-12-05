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
  NewList --> PlacePicker["Pick or create place"]
  PlacePicker --> List
  List --> ItemSheet["Item sheet"]
  List --> Scan["Scan barcode"]
  List --> History["History (inline below)"]
  List --> Menu["List menu"]
  List --> Members["Members + invite"]
  Menu --> Pricing["Price session"]
  Menu --> PlaceSettings["Place settings"]
  Menu --> Duplicate["Duplicate"]
  Menu --> Clear["Clear"]
  Menu --> ArchiveAction["Archive"]
  Menu --> Delete["Delete"]
  Settings --> ProfileSettings["Profile"]
  Settings --> Appearance["Theme + language"]
  Settings --> Integrations["Barcode + AI keys"]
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

Cards ordered by the current user's last use. A card shows list name, place name, a compact progress ring (bought vs total), the isles' emojis and member avatars. Archived lists live behind the Archive tab. Floating "New list" action bottom right. Pull to refresh is not needed; data is realtime.

Empty state: one friendly line, one action.

### New list

Name field focused, place selector below showing recent places as large rows, then "New place". Creating a place asks for name and lets you add isles right there, with emoji. The list is created only after the place is chosen.

### List

Sticky glass header: list name, place, member avatars, menu. Tapping outside the open menu closes it. Body: one separator per isle in the place's manual order, each collapsible with a count and emoji. Items show the product photo when available, otherwise the isle icon, plus name, quantity, who added it and a monochrome Buy check at the far right. Unsorted items appear last under a virtual separator, only when they exist. History sits below the active items, collapsible, grouped by day and one hour sessions with buyer names and times; each bought row keeps its photo or isle icon with a check overlay. The add bar is fixed at the bottom: text field, scan button, add button.

The add bar suggests products while typing: fuzzy matches from this list's catalog, active items and history, with last quantity and isle pre-filled. Selecting a suggestion opens the item sheet with those values. The scan button in the add bar opens the camera and opens the item sheet with the scanned product. Adding a product that is already active, with the same unit, increments its quantity instead of duplicating.

Item sheet: centered card with name and scan, product card, isle picker, quantity stepper and unit picker. The product card shows the image cropped to fill the left column; tapping it opens the photo full screen. Brand, Size, Nutri-Score and NOVA appear on the right; the Nutri-Score and NOVA values are compact badges with a short description and clear spacing. Allergens, ingredients and a nutrition table with the daily value percentage follow. The barcode is not shown. The scanned name appears only in the name field. Fields and secondary buttons share the same white glass as the product card. The isle and unit pickers are styled dropdowns; the unit list opens upward and to the left so the card never clips it. Actions are ordered Delete on the far left, then Cancel and Save on the far right. Quantity uses large minus and plus buttons; holding one repeats and accelerates the step. Liters and kilograms step by 0.1, other units by 1. Deleting asks for confirmation. Every main form action sits on the far right.

Isles collapse per viewing session and reset on reload. Items inside a section are ordered by name. History groups are separated by day and by one hour purchase sessions, with buyer names and an Undo action.

### Scan

Camera preview with a scanning frame, torch where supported, tap the preview to focus with continuous autofocus when tap to focus is unavailable, manual GTIN entry, and photo upload as fallback. After a detection: the scanner closes, the screen locks with "Looking for info..." while the lookup is in transit, then the product preview card with name, image, brand, quantity suggestion and isle, then Add. The same lock appears when scanning from the item sheet. If lookup fails: item name empty, isle and quantity still available.

### Buy and undo

Buy triggers a particle burst and a quick row transition into History. A toast offers Undo for a few seconds, and History rows keep an undo action. Undo restores the item to its list.

### Members and invite

Member rows with role. Owner sees Remove (snapshot copy explained in a single calm sentence) and Invite. Invite shows the link with a copy button, a localized expiry date, and Revoke. Expired or revoked links lead to a clear "ask the owner for a new link" screen.

### Join

The preview shows the list name, place and member count immediately. Signed-out visitors see Sign in to join; the invite route is preserved through Google or passkey sign in and comes back to the same list. Already a member: joining is idempotent and opens the list. Expired: explain and offer to go home.

### Place settings

Rename, emoji, isle list with move up and down buttons. Tapping an emoji opens the emoji picker inline. Reordering saves atomically. Delete isle asks what happens to its items (they move to Unsorted). A place shared from another account is read-only with "Copy place" as the explicit action.

### Pricing

Session picker with the latest session selected. Add photos, see them as thumbnails with remove, then Analyze. Progress state is localized and calm. Review screen: grouped lines per isle, matched purchases, editable amounts, unmatched lines, totals. Confirm saves the report. Photos are deleted unless "Keep photos" is on.

### Expense report

Session total, spend per isle as a horizontal bar list, per item price history with the last price highlighted, mismatch banner when needed. Reports are shared with the list.

### Settings

Profile (name, photo, Save next to the name field), Appearance (theme, language), Integrations (optional BarcodeReport key used after Open Food Facts, OpenRouter key, each with a masked saved state), Notifications (global push toggle, per list unsubscribe), Account (delete account). Every save acknowledges with a brief animation.

### Archive

Same cards, muted, with Restore. No notifications.

### Delete account

Two confirmations: the consequences written in plain language, then type DELETE. After success, a short farewell screen and back to Welcome.

## Visual language

Liquid glass. The background is a soft mesh of blue and teal light behind a translucent page on `#F6F5F4`, with `#101719` as the foreground. Primary is `#136290`, secondary is `#3EA38B`, error is `#F71735`. Cards, bars and menus are frosted glass: translucent surfaces with a strong backdrop blur, a thin light border and a soft shadow. Corners stay rounded but compact: 20px cards, 24px modals and 14px controls. The header is a frosted band with a thin blue to teal gradient edge that keeps content readable while the mesh moves slowly behind it. Primary buttons use a blue gradient with darker edges and a colored glow, never flat grey. Light and dark share the same structure, with the dark theme using deep ink glass instead of white glass. The mesh animation stops under `prefers-reduced-motion`.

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
- Errors say what the user can do, not what failed internally. Example: "That link has expired. Ask the list owner for a new one."
- Numbers and dates use the active locale.
- Examples.

| Context                 | en-US                                                    | pt-BR                                                             |
| ----------------------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| Empty list              | Nothing here yet.                                        | Nada por aqui ainda.                                              |
| Expired invite          | That link has expired. Ask the list owner for a new one. | Esse link expirou. Peça um novo link para quem criou a lista.     |
| Offline                 | You are offline. Changes will sync when you are back.    | Você está sem conexão. As mudanças vão sincronizar quando voltar. |
| Buy                     | Buy                                                      | Comprar                                                           |
| Scanned product missing | We could not find this product. You can still add it.    | Não encontramos esse produto. Você ainda pode adicioná-lo.        |

## Accessibility and responsiveness

- Minimum touch target 44 px, visible focus rings, semantic landmarks, live regions for toasts.
- AA contrast in both themes, color never the only signal (bought also shows a check).
- Mobile first down to 320 px. On desktop the list is a centered column with place settings and expenses side by side, never a stretched table.
- Screen reader labels for icon-only buttons (scan, menu, remove photo) come from i18n.
