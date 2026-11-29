# Firestore Security Specification (Phase 0)

## Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`.
2. Private PII (`email`, `provider`) is isolated in `/users/{userId}/private/{docId}` (`docId == 'info'`) and is readable/writable strictly by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
3. A `ReadingListItem` document at `/users/{userId}/readingList/{bookId}` must belong to `userId` (`data.userId == request.auth.uid`), match path `bookId`, use an allowed reading status enum (`Want to Read`, `Reading`, `Finished`, `Did Not Finish`), and use server timestamps (`request.time`).
4. Shadow fields, oversized strings, unverified emails, and mismatched owner IDs are rejected across all paths.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/user123/readingList/piranesi` -> `PERMISSION_DENIED`
2. Cross-user read to `/users/otherUser/private/info` -> `PERMISSION_DENIED`
3. Unverified email (`email_verified: false`) attempting write -> `PERMISSION_DENIED`
4. Shadow field injection (`{ uid, displayName, isAdmin: true, createdAt, updatedAt }`) -> `PERMISSION_DENIED`
5. Identity spoofing (`userId: "victim"` inside `/users/attacker/readingList/piranesi`) -> `PERMISSION_DENIED`
6. Path variable ID poisoning (`bookId` > 128 chars or invalid characters) -> `PERMISSION_DENIED`
7. Book ID mismatch (`data.bookId != bookId` path param) -> `PERMISSION_DENIED`
8. Client-spoofed timestamp (`addedAt` != `request.time`) -> `PERMISSION_DENIED`
9. Invalid status enum (`status: "HackedStatus"`) -> `PERMISSION_DENIED`
10. Oversized `displayName` (> 120 chars) -> `PERMISSION_DENIED`
11. Immutable field mutation on update (`addedAt` or `userId` modified) -> `PERMISSION_DENIED`
12. Querying or writing outside declared collections (`/admin/config`) -> `PERMISSION_DENIED`
