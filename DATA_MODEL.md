# Data Model

Firestore is the source of truth. Timestamps are `Timestamp`. Units are `ml | l | g | kg | unit | pack | dozen`. Currencies are ISO codes, defaulting to `USD` for en-US and `BRL` for pt-BR users.

## Collections

### `users/{uid}`

| Field                    | Type                          | Notes                                                                                        |
| ------------------------ | ----------------------------- | -------------------------------------------------------------------------------------------- |
| `displayName`            | string                        | Max 60 characters.                                                                           |
| `photoPath`              | string \| null                | Storage path `avatars/{uid}/...`; URL resolved at runtime and denormalized into memberships. |
| `photoUrl`               | string \| null                | Last resolved URL, refreshed on profile save.                                                |
| `locale`                 | `en-US` \| `pt-BR` \| null    | Null means follow the browser.                                                               |
| `theme`                  | `system` \| `light` \| `dark` |                                                                                              |
| `hasBarcodeReportKey`    | boolean                       | Mirror only, never the key.                                                                  |
| `hasGoUpcKey`            | boolean                       | Mirror only, never the key.                                                                  |
| `nfcePricingEnabled`     | boolean                       | Enables Brazil SP NFCe pricing. Off hides the pricing action.                                |
| `notificationsEnabled`   | boolean                       | Global push preference, default true.                                                        |
| `placeModelVersion`      | number                        | 3 on new profiles and after the list-scoped place migration and barcode repair.              |
| `createdAt`, `updatedAt` | Timestamp                     |                                                                                              |

### `userSecrets/{uid}`

Server-only. Client may write, never read. Holds `openRouterKey`, `barcodeReportKey` and `goUpcKey` as strings. Functions only.

Auth users live in Identity Platform. Passkey accounts use a generated `passkey_<uuid>` uid and have no email or password. Sign-ins stay inside the free quota. Passkey credentials are bound to the RP ID `leobottaro.com`.

### `places/{placeId}`

A store inside one list. Random document id; the CNPJ is an optional immutable identity.

| Field                    | Type              | Notes                                                                         |
| ------------------------ | ----------------- | ----------------------------------------------------------------------------- |
| `listId`                 | string            | The list this store belongs to.                                               |
| `cnpj`                   | string \| null    | 14 digits, unique inside the list when present. Never overwritten once set.   |
| `name`                   | string            | Editable store name. A later receipt never overwrites a name the user edited. |
| `archivedAt`             | Timestamp \| null | Archived stores are hidden and their aliases removed.                         |
| `lastUsedAt`             | Timestamp \| null | Updated when a report is saved with this store.                               |
| `createdBy`              | string            | Attribution only, never authorization.                                        |
| `createdAt`, `updatedAt` | Timestamp         |                                                                               |

Places are readable and writable only by current list members. Creating one without a CNPJ is allowed; only an empty CNPJ can later be filled automatically.

### `lists/{listId}`

| Field                    | Type      | Notes                                                                           |
| ------------------------ | --------- | ------------------------------------------------------------------------------- |
| `createdBy`              | string    | Attribution only, never authorization.                                          |
| `name`                   | string    | Max 80 characters.                                                              |
| `emoji`                  | string    | List icon, max 16 characters.                                                   |
| `isles`                  | array     | Ordered `{ id, name, emoji }`. Every list owns its isles. Max 100.              |
| `currency`               | string    | Set at creation from the creator locale, editable by any member.                |
| `suppressedNames`        | string[]  | Normalized names hidden from suggestions until the item is added again.         |
| `memberUids`             | string[]  | UIDs allowed to read the list and its children. Source of truth for list reads. |
| `lastActivityAt`         | Timestamp | Any item or membership change.                                                  |
| `createdAt`, `updatedAt` | Timestamp |                                                                                 |

There is no archive field on the list. Archiving is personal and lives on membership. Every member has the same privileges. There is no owner role.

### `memberships/{uid}_{listId}`

Top level so the home screen can query every list of a user without knowing list IDs.

| Field                     | Type              | Notes                                      |
| ------------------------- | ----------------- | ------------------------------------------ |
| `uid`                     | string            |                                            |
| `listId`                  | string            |                                            |
| `displayName`, `photoUrl` | string            | Snapshot for the members screen.           |
| `joinedAt`                | Timestamp         |                                            |
| `lastUsedAt`              | Timestamp         | Drives "order by last used" for this user. |
| `archivedAt`              | Timestamp \| null | Personal archive.                          |
| `muted`                   | boolean           | Unsubscribed from push for this list.      |

The home screen orders memberships by `lastUsedAt` descending (`where uid == me`). Members may update only `archivedAt`, `lastUsedAt`, `muted`, `displayName` and `photoUrl` on their own membership; IDs are immutable.

### `items/{itemId}`

| Field                        | Type                            | Notes                                                                                                                   |
| ---------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `listId`                     | string                          |                                                                                                                         |
| `isleId`                     | string \| null                  | Null renders under the virtual Unsorted separator.                                                                      |
| `name`                       | string                          |                                                                                                                         |
| `normalizedName`             | string                          | Lowercase, trimmed, accent-folded, used for dedupe and search.                                                          |
| `brand`                      | string \| null                  | Optional brand, typed manually or copied from the scanned product.                                                      |
| `quantity`                   | `{ value: number, unit: Unit }` | Value greater than zero, max 4 decimals.                                                                                |
| `status`                     | `active` \| `bought`            |                                                                                                                         |
| `boughtAt`                   | Timestamp \| null               |                                                                                                                         |
| `boughtBy`                   | string \| null                  | UID.                                                                                                                    |
| `boughtByName`               | string \| null                  | Display snapshot; cleared on account deletion.                                                                          |
| `createdBy`, `createdByName` | string                          |                                                                                                                         |
| `product`                    | object \| null                  | Snapshot `{ barcode, name, brand, imageUrl, nutriScore, novaGroup, allergens, ingredients, quantityLabel, nutrition }`. |
| `createdAt`, `updatedAt`     | Timestamp                       |                                                                                                                         |

Buying sets status, `boughtAt`, buyer and moves the item to History. Undo restores it to active and clears those fields. Removing an item deletes the document; Undo recreates it with the same fields under a new document id. Clear deletes only active items.

### `listProducts/{productId}`

Per list catalog that powers fuzzy suggestions. Every entry has a stable random id, so dissociating a barcode never changes the document id. A barcode add finds by barcode; a name add finds by normalized name, preferring an entry without a barcode, then the most used.

| Field                              | Type              | Notes                                  |
| ---------------------------------- | ----------------- | -------------------------------------- |
| `listId`, `name`, `normalizedName` | string            |                                        |
| `barcode`                          | string \| null    | One barcode per known item.            |
| `brand`, `imageUrl`                | string \| null    |                                        |
| `product`                          | object \| null    | Product lookup snapshot.               |
| `lastIsleId`                       | string \| null    | Auto-suggests the isle used last time. |
| `lastQuantity`                     | `{ value, unit }` | Auto-fills quantity.                   |
| `useCount`                         | number            | Ranking.                               |
| `lastUsedAt`                       | Timestamp         | Ranking and cleanup.                   |

Typed and scanned items both write the catalog. Suggestions combine catalog entries, active items and purchase history. Deleting a known item removes the catalog entry and its aliases and writes its normalized name to `lists.suppressedNames`; items and reports stay.

### `placeAliases/{aliasId}`

List scoped receipt name links. Each alias points to a stable catalog `itemId`, so editing a known item does not rewrite aliases. The document id is derived from the list, the store and the normalized receipt name, so a receipt name maps to one item per store while one item can hold many receipt names, including several from the same store.

| Field                                  | Type      | Notes                                  |
| -------------------------------------- | --------- | -------------------------------------- |
| `listId`                               | string    | List that owns the association.        |
| `placeId`                              | string    | Store inside that list.                |
| `receiptName`, `normalizedReceiptName` | string    | Name as printed on the receipt.        |
| `itemId`                               | string    | `listProducts` document id.            |
| `useCount`                             | number    | How many times the link was confirmed. |
| `lastUsedAt`                           | Timestamp | Last confirmation.                     |

Aliases are readable and writable only by list members. They contain only product names, never quantities or prices.

### `reports/{reportId}`

| Field                                   | Type           | Notes                                                                                                                 |
| --------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `listId`                                | string         |                                                                                                                       |
| `sessionStart`, `sessionEnd`            | Timestamp      | Derived from the purchase session grouping; a report recorded without a session uses its save time.                   |
| `createdBy`, `createdByName`            | string         |                                                                                                                       |
| `currency`                              | string         | From the list. A receipt in another currency is flagged, never converted.                                             |
| `receiptTotal`, `lineSum`, `tax`, `tip` | number \| null | Cents-safe decimals as numbers.                                                                                       |
| `mismatch`                              | boolean        | Line sum differs from receipt total by more than 2 percent.                                                           |
| `lines`                                 | array          | `{ name, sourceName, brand, barcode, quantity, unitPrice, lineTotal, itemId, isleId, isleName, isleEmoji, matched }`. |
| `photosDeleted`                         | boolean        | Always true now; kept for old reports.                                                                                |
| `source`                                | string         | `nfce` for current reports, `ai` for legacy ones, `manual` reserved.                                                  |
| `placeId`, `placeName`, `placeCnpj`     | string \| null | Store snapshot at save time. Locked when the report is edited.                                                        |
| `model`                                 | string         | `nfce-sp` or `manual`.                                                                                                |
| `rawMetadata`                           | object \| null | Non-sensitive extraction metadata only.                                                                               |
| `createdAt`, `updatedAt`                | Timestamp      |                                                                                                                       |

Reports are readable by members, writable only by Functions. Repeated receipt rows are grouped by normalized name and unit before the report is written, so `lines` holds one line per item with summed quantity and total. `updateExpenseReport` rewrites the lines and totals after checking membership; it never replays item history and never moves the store.

Monthly summaries are derived on read from `sessionStart`: reports are bucketed by calendar month, and each bucket shows the month total, a per-isle donut and the isle totals. No monthly document is stored.

### `invites/{token}`

`{ listId, createdBy, expiresAt, createdAt }`. No client read or write. Functions resolve and validate tokens, and scheduled cleanup deletes expired documents. Tokens are 32 random bytes, base64url encoded, valid exactly 7 days, one active token per list.

### `webauthn_credentials/{credentialId}`

Server-only. `{ credentialId, uid, publicKey (base64url), counter, transports, credentialDeviceType, credentialBackedUp, createdAt, lastUsedAt }`. Written and read only by Functions. Deleted with the account.

### `webauthn_challenges/{challengeId}`

Server-only, TTL 5 minutes. `{ challenge, uid?, displayName?, kind: register | login, expiresAt, expireAt }`. Deleted on verification and by the account cascade.

### `presence/{uid}`

`{ state: active | away, updatedAt }`. Owner read/write only. Function sweep reads for notifications.

### `digests/{uid}_{listId}`

`{ uid, listId, events: [{ action, itemName, actorName, at }], firstAt, updatedAt }`. Owner read only, Functions write. Capped at 20 events. Deleted after a push is sent.

### `users/{uid}/devices/{deviceId}`

`{ fcmToken, platform, updatedAt }`. Owner read/write only.

## Access rules

| Collection                                    | Read                 | Write                                                                            |
| --------------------------------------------- | -------------------- | -------------------------------------------------------------------------------- |
| `users`                                       | self                 | self, validated fields                                                           |
| `userSecrets`                                 | never                | self                                                                             |
| `places`                                      | list members         | list members                                                                     |
| `lists`                                       | members              | members via client for name, emoji, isles, suppression; membership via callables |
| `memberships`                                 | self or list members | self for archive, mute and last used; Functions for the rest                     |
| `items`                                       | list members         | list members                                                                     |
| `listProducts`                                | list members         | list members                                                                     |
| `placeAliases`                                | list members         | list members, validated fields                                                   |
| `reports`                                     | list members         | Functions only                                                                   |
| `invites`                                     | never                | Functions only                                                                   |
| `webauthn_credentials`, `webauthn_challenges` | never                | Functions only                                                                   |
| `presence`, `digests`, `devices`              | self                 | self, Functions may write digests                                                |
| everything else                               | never                | never                                                                            |

Membership checks in rules use the list's `memberUids`. Non-members cannot read any list data. Callables run with the Admin SDK and re-check membership themselves. There are no owner-only rules: every member has every privilege.

## Purchase session grouping

History is derived from bought items, newest first:

1. Buckets never cross a calendar day in the list timezone.
2. Start a bucket with the newest purchase. Add the next purchase to the same bucket when the gap to the previous purchase is less than one hour, otherwise start a new bucket.
3. A saved report closes its session at its save time (`createdAt`, falling back to `sessionEnd`). A purchase made after that moment starts a new bucket even when it falls within one hour of the previous purchase.
4. The bucket label shows the date and the time range, localized.

## Invite flow

```mermaid
sequenceDiagram
  autonumber
  participant M as Any member
  participant F as Functions
  participant DB as Firestore
  participant G as Guest

  M->>F: createInvite(listId)
  F->>DB: rotate invite token
  F-->>M: link /join/{token}
  M-->>G: share link
  G->>F: describeInvite(token)
  F-->>G: list name + member count only
  G->>F: joinList(token)
  F->>DB: read invite + expiry
  alt expired or revoked
    F-->>G: invite_expired
  else valid
    F->>DB: create membership
    F->>DB: bump lastActivityAt
    F-->>G: listId
  end
```

1. Any member calls `createInvite`. The function rotates any existing token, writes `invites/{token}` with a 7 day expiry and `createdBy`.
2. The link is `https://listas.leobottaro.com/join/{token}`.
3. Before signing in, the preview shows only the list name and member count. No stores, items, reports or roles.
4. After signing in, `joinList({ token })` validates expiry, rejects duplicates, creates the membership and bumps `lastActivityAt`.
5. When the last member leaves or deletes their account, the whole list and its children are deleted.

## Snapshot copies

Two flows create a new list for another user:

- **Duplicate** (any member): copies list settings and isles, active items, the catalog, active stores and their aliases. No purchased history, no reports, no archived stores.
- **Removal snapshot** (any member removes another): copies all items, reports, catalog, stores (including archived) and aliases. Report `itemId` values are remapped to the copied items, so the snapshot keeps its price links.

The new list keeps the original name and is marked as a copy.

## Account deletion cascade

```mermaid
flowchart TD
  A["deleteAccount(uid)"] --> B{"For each membership"}
  B --> C{"Other members?"}
  C -- yes --> D["Remove membership + uid from memberUids"]
  C -- no --> E["Delete list, places, aliases,<br/>items, catalog, reports, invites"]
  D --> B
  E --> B
  B -->|done| F["Clear createdBy / boughtBy attribution"]
  F --> G["Delete user doc, secrets, presence,<br/>digests, devices, avatar, receipt photos"]
  G --> H["Delete Auth user"]
  H --> I([Done])
```

Runs in `deleteAccount` as one server operation:

1. For every list the user belongs to: if other members remain, remove the membership and uid from `memberUids`; if none remain, delete the list and all its children.
2. Clear `createdBy`/`boughtBy` attribution for the deleted uid across remaining lists.
3. Delete invites created by the user, digests, devices, secrets, presence, avatar objects and legacy receipt photos.
4. Delete the Auth user.

The only data that survives is content the user shared into other people's lists, with attribution removed, and snapshot copies made for other members.

## Place archiving

Archiving is a flag, not a delete. The store disappears from list cards and the pricing picker, its aliases are deleted, and existing items and reports keep their snapshots. Restoring the store keeps its CNPJ and name but it starts with no aliases. Deleting a list cascades its places; there is no unused-place prompt.

## Migration from the old place model

Version 3 adds `migratePlaceModel`. It runs once per user on the first app load:

1. Copies old place isles and emoji into every list.
2. Creates one list-scoped place per list with the example CNPJ `47.508.411/0083-00` and `CIA BRASILEIRA DE DISTRIBUICAO`.
3. Creates catalog entries for old alias names and rewrites aliases to `itemId`.
4. Removes `role`, `ownerId`, `placeId` and `openRouterKey` fields.
5. Deletes legacy place and alias documents after copying them.
6. Repairs catalog barcodes from `product.barcode` when the top-level field is empty.
7. Sets `users/{uid}.placeModelVersion = 3`.

New profiles are created with `placeModelVersion = 3`, so their first load does not run the migration or reload the app.

## Indexes

- `items`: `(listId, status)`, `(listId, status, boughtAt desc)`, `(listId, isleId)`, `(boughtBy)`.
- `listProducts`: `(listId, lastUsedAt desc)`, `(listId, normalizedName)`, `(listId, barcode)`.
- `places`: `(listId, archivedAt)`.
- `placeAliases`: `(listId, placeId)`, `(listId, itemId)`.
- `reports`: `(listId, createdAt desc)`.
- `memberships`: `(uid, lastUsedAt desc)` for the home screen, `(listId)` for the members screen.
- `invites`: `(expiresAt)` for the cleanup sweep.
- `items`: `(createdBy)` and `(boughtBy)` for the account deletion sweep.
