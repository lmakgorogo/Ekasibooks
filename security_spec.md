# KasiBooks Phase 0: Payload-First Security TDD (`security_spec.md`)

## 1. Core Data & POPIA Multi-Tenant Invariants
1. **Strict Multi-Tenant Boundary (`tenantId`)**: Every document under `/tenants/{tenantId}` and its subcollections (`transactions`, `ledger_totals`, `audit_logs`) is accessible ONLY when `request.auth != null`, `request.auth.token.email_verified == true`, and the caller owns or belongs to `tenantId`.
2. **Server-Only Verified Ledger Totals**: `/tenants/{tenantId}/ledger_totals/{periodId}` can NEVER be created, updated, or deleted from a client SDK (`allow write: if false;`).
3. **Immutable Audit Trail**: `/tenants/{tenantId}/audit_logs/{auditId}` records POPIA consent timestamps, HITL approvals, and tier changes; updates and deletes are strictly forbidden (`allow update, delete: if false;`).
4. **Terminal State Locking**: Once a `LedgerTransaction` reaches `status == 'rejected'`, no further updates are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read/Write**: `auth = null` attempting `get` on `/tenants/tenant-a`.
2. **Unverified Email Write**: `auth.token.email_verified = false` attempting `create` on `/tenants/tenant-a/transactions/tx-1`.
3. **Cross-Tenant Read Scraping**: User from `tenant-b` attempting `list` on `/tenants/tenant-a/transactions`.
4. **ID Poisoning Attack**: 2KB string with special characters injected as `{transactionId}` path variable.
5. **Shadow / Ghost Field Injection**: `create` on `transactions` including an undeclared field `isSarsExemptOverride: true`.
6. **Identity Spoofing on Create**: User `uid-attacker` setting `ownerUid: "uid-victim"` on transaction creation.
7. **Immortal Field Tampering**: Updating `createdAt` or `tenantId` or `ownerUid` on an existing transaction.
8. **Terminal State Bypass**: Attempting to update a transaction whose existing `status` is `'rejected'`.
9. **Value Poisoning on Update**: Updating `status` to an invalid string `"hacked_status"` or `counterparty` to a 50,000-character string.
10. **Client-Side Write to Verified Ledger Totals**: Authenticated owner attempting `setDoc` on `/tenants/tenant-a/ledger_totals/2026-11`.
11. **Audit Log Tampering / Deletion**: Authenticated owner attempting `update` or `delete` on `/tenants/tenant-a/audit_logs/aud-001`.
12. **Client Timestamp Forgery**: Creating a transaction with a past or future `createdAt` that does not equal `request.time`.
