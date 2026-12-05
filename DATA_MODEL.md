# Data Model

Firestore is the source of truth. Timestamps are `Timestamp`. Units are `ml | l | g | kg | unit | pack | dozen`. Currencies are ISO codes, defaulting to `USD` for en-US and `BRL` for pt-BR users.

## Collections

### `users/{uid}`

| Field                    | Type                               | Notes                                                                                        |
| ------------------------ | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `displayName`            | string                             | Max 60 characters.                                                                           |
| `photoPath`              | string \| null                     | Storage path `avatars/{uid}/...`; URL resolved at runtime and denormalized into memberships. |
| `photoUrl`               | string \| null                     | Last resolved URL, refreshed on profile save.                                                |
| `locale`                 | `en-US` \| `pt-BR` \| null         | Null means follow the browser.                                                               |
| `theme`                  | `system` \| `light` \| `dark`      |                                                                                              |
| `barcodeProvider`        | `openfoodfacts` \| `barcodereport` | Default `openfoodfacts`.                                                                     |
| `hasOpenRouterKey`       | boolean                            | Mirror only, never the key.                                                                  |
| `hasBarcodeReportKey`    | boolean                            | Mirror only, never the key.                                                                  |
| `notificationsEnabled`   | boolean                            | Global push preference, default true.                                                        |
| `createdAt`, `updatedAt` | Timestamp                          |                                                                                              |

### `userSecrets/{uid}`

Server-only. Client may write, never read. Holds `openRouterKey` and `barcodeReportKey` as strings. Functions only.

Auth users live in Identity Platform. Passkey accounts use a generated `passkey_<uuid>` uid and have no email or password. Sign-ins stay inside the free quota. Passkey credentials are bound to the RP ID `leobottaro.com`.

### `places/{placeId}`

| Field                    | Type      | Notes                                                                                                       |
| ------------------------ | --------- | ----------------------------------------------------------------------------------------------------------- |
| `ownerId`                | string    | Only the owner edits the place.                                                                             |
| `name`                   | string    | Store name.                                                                                                 |
| `emoji`                  | string    | Optional place icon.                                                                                        |
| `isles`                  | array     | Ordered `{ id, name, emoji }`. Array order is display order, so drag and drop is one atomic write. Max 100. |
| `createdAt`, `updatedAt` | Timestamp |                                                                                                             |

Places are readable by any authenticated user because lists can reference a place owned by another user after duplication. Only the owner writes. Duplicators can fork a place into their own account to customize it.

### `lists/{listId}`

| Field                    | Type      | Notes                                                                           |
| ------------------------ | --------- | ------------------------------------------------------------------------------- |
| `ownerId`                | string    |                                                                                 |
| `name`                   | string    | Max 80 characters.                                                              |
| `placeId`                | string    | Required. Every list belongs to a place.                                        |
| `currency`               | string    | Set at creation from the creator locale, editable by the owner.                 |
| `memberUids`             | string[]  | UIDs allowed to read the list and its children. Source of truth for list reads. |
| `lastActivityAt`         | Timestamp | Any item or membership change.                                                  |
| `createdAt`, `updatedAt` | Timestamp |                                                                                 |

There is no archive field on the list. Archiving is personal and lives on membership.

`memberUids` is maintained by Functions on create, duplicate, join, leave, removal and account deletion. It lets rules authorize list reads without an extra lookup and keeps home queries cheap.

### `memberships/{uid}_{listId}`

Top level so the home screen can query every list of a user without knowing list IDs.

| Field                     | Type                | Notes                                      |
| ------------------------- | ------------------- | ------------------------------------------ |
| `uid`                     | string              |                                            |
| `listId`                  | string              |                                            |
| `role`                    | `owner` \| `member` | One owner per list.                        |
| `displayName`, `photoUrl` | string              | Snapshot for the members screen.           |
| `joinedAt`                | Timestamp           |                                            |
| `lastUsedAt`              | Timestamp           | Drives "order by last used" for this user. |
| `archivedAt`              | Timestamp \| null   | Personal archive.                          |
| `muted`                   | boolean             | Unsubscribed from push for this list.      |

The home screen orders memberships by `lastUsedAt` descending (`where uid == me`). The members screen queries `where listId == id`. Archived lists live in a separate tab and send no notifications. A member may update only `archivedAt`, `lastUsedAt`, `muted`, `displayName` and `photoUrl` on their own membership; role and IDs are immutable.

### `items/{itemId}`

| Field                        | Type                            | Notes                                                                                                                   |
| ---------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `listId`                     | string                          |                                                                                                                         |
| `isleId`                     | string \| null                  | Null renders under the virtual Unsorted separator.                                                                      |
| `name`                       | string                          |                                                                                                                         |
| `normalizedName`             | string                          | Lowercase, trimmed, accent-folded, used for dedupe and search.                                                          |
| `quantity`                   | `{ value: number, unit: Unit }` | Value greater than zero, max 4 decimals.                                                                                |
| `status`                     | `active` \| `bought`            |                                                                                                                         |
| `boughtAt`                   | Timestamp \| null               |                                                                                                                         |
| `boughtBy`                   | string \| null                  | UID.                                                                                                                    |
| `boughtByName`               | string \| null                  | Display snapshot; cleared on account deletion.                                                                          |
| `createdBy`, `createdByName` | string                          |                                                                                                                         |
| `createdByPhotoUrl`          | string \| null                  | Snapshot of the creator photo for the row avatar.                                                                       |
| `product`                    | object \| null                  | Snapshot `{ barcode, name, brand, imageUrl, nutriScore, novaGroup, allergens, ingredients, quantityLabel, nutrition }`. |
| `createdAt`, `updatedAt`     | Timestamp                       |                                                                                                                         |

Buying sets status, `boughtAt`, buyer and moves the item to History. Undo restores it to active and clears those fields. Clear deletes only active items.

### `listProducts/{productId}`

Per list catalog that powers fuzzy suggestions. Keyed by a deterministic id built from the list id, a sanitized identity and a short hash, so typed and scanned products dedupe without extra reads. Identity is the barcode when present, otherwise the normalized name.

| Field                              | Type              | Notes                                  |
| ---------------------------------- | ----------------- | -------------------------------------- |
| `listId`, `name`, `normalizedName` | string            |                                        |
| `barcode`                          | string \| null    |                                        |
| `brand`, `imageUrl`                | string \| null    |                                        |
| `product`                          | object \| null    | Open Food Facts snapshot.              |
| `lastIsleId`                       | string \| null    | Auto-suggests the isle used last time. |
| `lastQuantity`                     | `{ value, unit }` | Auto-fills quantity.                   |
| `useCount`                         | number            | Ranking.                               |
| `lastUsedAt`                       | Timestamp         | Ranking and cleanup.                   |

Typed and scanned items both write the catalog. Suggestions combine catalog entries, active items and purchase history, ranked by Fuse.js score, then `useCount`, then recency.

### `reports/{reportId}`

| Field                                   | Type           | Notes                                                                     |
| --------------------------------------- | -------------- | ------------------------------------------------------------------------- |
| `listId`                                | string         |                                                                           |
| `sessionStart`, `sessionEnd`            | Timestamp      | Derived from the one hour purchase grouping.                              |
| `createdBy`, `createdByName`            | string         |                                                                           |
| `currency`                              | string         | From the list. A receipt in another currency is flagged, never converted. |
| `receiptTotal`, `lineSum`, `tax`, `tip` | number \| null | Cents-safe decimals as numbers.                                           |
| `mismatch`                              | boolean        | Line sum differs from receipt total by more than 2 percent.               |
| `lines`                                 | array          | `{ name, quantity, unitPrice, lineTotal, itemId, isleId, matched }`.      |
| `photosDeleted`                         | boolean        |                                                                           |
| `model`                                 | string         | `deepseek/deepseek-v4.1-flash-1017`.                                      |
| `rawMetadata`                           | object \| null | Non-sensitive extraction metadata only.                                   |
| `createdAt`                             | Timestamp      |                                                                           |

Reports are readable by members, writable only by Functions.

### `invites/{token}`

`{ listId, ownerId, expiresAt, createdAt }`. No client read or write. Functions resolve and validate tokens, and scheduled cleanup deletes expired documents. Tokens are 32 random bytes, base64url encoded, valid exactly 7 days, one active token per list.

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

| Collection                                    | Read                 | Write                                         |
| --------------------------------------------- | -------------------- | --------------------------------------------- |
| `users`                                       | self                 | self, validated fields                        |
| `userSecrets`                                 | never                | self                                          |
| `places`                                      | authenticated        | owner                                         |
| `lists`                                       | members              | owner via callables, membership via callables |
| `memberships`                                 | self or list members | Functions only                                |
| `items`                                       | list members         | list members                                  |
| `listProducts`                                | list members         | list members                                  |
| `reports`                                     | list members         | Functions only                                |
| `invites`                                     | never                | Functions only                                |
| `webauthn_credentials`, `webauthn_challenges` | never                | Functions only                                |
| `presence`, `digests`, `devices`              | self                 | self, Functions may write digests             |
| everything else                               | never                | never                                         |

Membership checks in rules use `exists()` on the member document. Callables run with the Admin SDK and re-check authorization themselves.

## Purchase session grouping

History is derived from bought items, newest first:

1. Buckets never cross a calendar day in the list timezone.
2. Start a bucket with the newest purchase. Add the next purchase to the same bucket when the gap to the previous purchase is less than one hour, otherwise start a new bucket.
3. The bucket label shows the date and the time range, localized.

## Invite flow

```mermaid
sequenceDiagram
  autonumber
  participant O as Owner
  participant F as Functions
  participant DB as Firestore
  participant G as Guest

  O->>F: createInvite(listId)
  F->>DB: rotate invite token
  F-->>O: link /join/{token}
  O-->>G: share link
  G->>F: joinList(token)
  F->>DB: read invite + expiry
  alt expired or revoked
    F-->>G: invite_expired
  else valid
    F->>DB: create member (role member)
    F->>DB: bump lastActivityAt
    F-->>G: listId
  end
```

1. Owner calls `createInvite`. The function rotates any existing token, writes `invites/{token}` with a 7 day expiry and updates the list.
2. The link is `https://listas.leobottaro.com/join/{token}`.
3. The recipient signs in, sees the list and place preview from `joinList({ token })`, and confirms.
4. The function validates expiry, rejects duplicates, creates the member document and bumps `lastActivityAt`.

## Snapshot copies

Two flows create a new list owned by another user, always with `placeId` reused and no invite:

- **Duplicate** (any member): copies active items and the per-list product catalog, sets `memberUids` to the new owner. No purchased history, no reports.
- **Removal snapshot** (owner removes a member): copies active and bought items plus reports, as the list was at that moment, so the removed member keeps what they saw.

The new list name is the original name. The UI marks it as a copy.

## Account deletion cascade

```mermaid
flowchart TD
  A["deleteAccount(uid)"] --> B["Revoke owned invites"]
  B --> C{"For each owned list"}
  C --> D["Snapshot copy for each<br/>remaining member"]
  D --> E["Delete list + members + items<br/>+ products + reports + invites"]
  E --> C
  C -->|done| F["Remove memberships<br/>in lists owned by others"]
  F --> G["Clear createdBy / boughtBy<br/>attribution across remaining lists"]
  G --> H["Delete user doc, secrets, presence,<br/>digests, devices, avatar, receipt photos"]
  H --> I["Delete Auth user"]
  I --> J{"Owned place still referenced<br/>by another user's list?"}
  J -- yes --> K["Transfer place to that list owner"]
  J -- no --> L["Delete place"]
  K --> M([Done])
  L --> M
```

Runs in `deleteAccount` as one server operation, in order:

1. Revoke invites owned by the user.
2. For every list the user owns: for each remaining member, create a full snapshot copy (same as removal snapshot), then delete the list and all its children.
3. For every list the user is only a member of: remove the membership and remove the uid from `memberUids`.
4. Across all remaining lists: clear `createdBy`/`boughtBy` attribution for the deleted uid, keeping the records but replacing the name with a neutral former-member value at render time.
5. Delete the per-list products the user created? No: catalogs belong to lists and stay.
6. Delete `users/{uid}`, `userSecrets/{uid}`, `presence/{uid}`, `digests/{uid}_*`, `devices`, avatar objects and the Auth user.
7. Delete places owned by the user. Before deleting, transfer a place to the owner of any remaining list that references it, so a duplicate from another account keeps working.
8. Delete receipt photos owned by the user.

The only data that survives is content the user shared into other people's lists, with attribution removed, and snapshot copies made for other members. This is deliberate and matches the removal snapshot rule.

## Place deletion

Deleting a list checks whether its place is referenced by any other list. If not, the owner is asked whether to delete the place too. The place is never silently deleted.

## Indexes

- `items`: `(listId, status)`, `(listId, status, boughtAt desc)`, `(listId, isleId)`, `(boughtBy)`.
- `listProducts`: `(listId, lastUsedAt desc)`.
- `reports`: `(listId, createdAt desc)`.
- `lists`: `(ownerId)`.
- `memberships`: `(uid, lastUsedAt desc)` for the home screen, `(listId)` for the members screen.
- `lists`: `(ownerId)`, `(placeId)` for the unused-place check.
- `invites`: `(expiresAt)` for the cleanup sweep.
- `items`: `(createdBy)` and `(boughtBy)` for the account deletion sweep.
