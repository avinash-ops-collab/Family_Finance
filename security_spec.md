# Family Finance Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Multi-Tenant Family Isolation**: Every financial record (`incomes`, `expenses`, `transfers`, `categories`, `budgets`, `savingsGoals`, `savingsContributions`, `bills`, `plannedPurchases`, `familyNeeds`, `reminders`, `notifications`, `monthlyReports`, `accounts`, `members`) resides under `/families/{familyId}` and requires active membership in `/families/{familyId}/members/$(request.auth.uid)` (`status == 'active'`) for single-doc reads/writes, and `request.auth.uid in resource.data.memberUids` for list queries.
2. **PII Isolation**: User emails and personal preferences live strictly in `/users/{userId}` where only `request.auth.uid == userId` can read or write. No blanket `isSignedIn()` reads exist anywhere.
3. **Role-Based Access Control (RBAC)**:
   - `owner`: Full family administration (manage members, roles, budgets, categories, settings, and override terminal states).
   - `adult`: Create/edit financial entries, needs, planned purchases, bills, and reminders; cannot modify family ownership, member roles, or budgets.
   - `viewer` (Child/Viewer): Read-only access to permitted family records; can only toggle `status` on `reminders` and `familyNeeds` via strict `affectedKeys().hasOnly(['status', 'updatedAt'])`.
4. **No Self-Assigned Roles or Privilege Escalation**: A user cannot create a `FamilyMember` document with `role: 'owner'` unless they are simultaneously creating the parent `Family` with `ownerId == request.auth.uid`, or joining via a valid `invites/{inviteCode}` whose `role` and `familyId` match.
5. **Temporal Integrity & Immutability**: `createdAt == request.time` on create; `createdAt`, `familyId`, and `createdBy` are immutable on update; `updatedAt == request.time` on both create and update.
6. **Verified Identity**: All authenticated operations require `request.auth != null && request.auth.token.email_verified == true`.
7. **Integer Paise & Schema Boundaries**: All monetary values (`amountPaise`, `estimatedPaise`, `actualPaise`, `totalBudgetPaise`, `dailyLimitPaise`, etc.) are integers (`is int && >= 0`); all string fields enforce `.size()` bounds; all document IDs match `^[a-zA-Z0-9_-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Family Read/Write**: Authenticated User B attempts to read or create an expense inside Family A (`/families/fam_A/expenses/exp_1`) -> **PERMISSION_DENIED**.
2. **Shadow / Ghost Field Injection**: User A creates an expense including an undeclared field `isApproved: true` -> **PERMISSION_DENIED** via `keys().hasOnly(...)`.
3. **Unverified Email Spoofing**: Request has `email: "avinashsir4@gmail.com"` with `email_verified: false` -> **PERMISSION_DENIED**.
4. **Self-Assigned Owner Escalation**: User B joins Family A via an invite with `role: "viewer"`, but sends `role: "owner"` in the member document -> **PERMISSION_DENIED**.
5. **PII Scraping**: User B attempts `get` or `list` on `/users/{userA_uid}` -> **PERMISSION_DENIED**.
6. **Blanket List Query Bypass**: User B runs an unfiltered `collection(db, 'families/fam_A/expenses')` query without matching `memberUids` -> **PERMISSION_DENIED**.
7. **ID Poisoning**: User A attempts to write a document with a 300-character or slash-containing ID -> **PERMISSION_DENIED** via `isValidId()`.
8. **Timestamp Forgery**: User A creates an income transaction with backdated `createdAt` instead of `request.time` -> **PERMISSION_DENIED**.
9. **Immortal Field Mutation**: User A updates an expense and attempts to change `createdBy` or `familyId` -> **PERMISSION_DENIED**.
10. **Viewer Financial Tampering**: A `viewer` member attempts to create or update an `expenses` or `budgets` document -> **PERMISSION_DENIED**.
11. **Double-Spend Terminal State Bypass**: An `adult` member attempts to update a `plannedPurchases` document whose `status` is already `'purchased'` -> **PERMISSION_DENIED**.
12. **Type / Bounds Poisoning**: User A submits a negative `amountPaise: -5000` or a 10KB `notes` string -> **PERMISSION_DENIED**.
