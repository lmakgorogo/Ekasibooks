import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('Dirty Dozen #1-4: Global Default-Deny, Verified Auth, ID Poisoning Guard, and Cost-Optimized List Query Enforcer', () => {
  assert.ok(rulesText.includes('match /{document=**} {\n      allow read, write: if false;\n    }'));
  assert.ok(rulesText.includes('request.auth != null && request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes("id is string && id.size() >= 2 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  // List block checks existing().ownerUid == request.auth.uid without get()
  assert.ok(rulesText.includes('allow list: if isSignedIn() &&\n          existing().ownerUid == request.auth.uid &&\n          existing().tenantId == tenantId;'));
});

test('Dirty Dozen #5-9: Shadow Field Block, Identity Integrity, Immortal Fields, Terminal State Lock, and Value Poisoning Guard', () => {
  assert.ok(rulesText.includes('data.keys().hasAll(['));
  assert.ok(rulesText.includes('data.keys().hasOnly(['));
  assert.ok(rulesText.includes('data.ownerUid == request.auth.uid'));
  assert.ok(rulesText.includes("existing().status != 'rejected'"));
  assert.ok(rulesText.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesText.includes('data.totalExclVatCents + data.vatAmountCents == data.totalInclVatCents'));
});

test('Dirty Dozen #10-12: Server-Only Verified Ledger Totals, Immutable Audit Logs, and Temporal Integrity', () => {
  assert.ok(rulesText.includes('match /ledger_totals/{periodId}'));
  assert.ok(rulesText.includes('match /audit_logs/{auditId}'));
  assert.ok(rulesText.includes('allow create, update, delete: if false;'));
  assert.ok(rulesText.includes('incoming().createdAt == request.time'));
  assert.ok(rulesText.includes('incoming().updatedAt == request.time'));
});
