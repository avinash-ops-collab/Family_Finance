/**
 * Payload-First Security Test Suite for Family Finance Firestore Rules
 * Run against Firebase Emulator Suite (`@firebase/rules-unit-testing`) when emulator is available.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-Family Expense Write',
    collectionPath: 'families/fam_alpha/expenses/exp_001',
    operation: 'create',
    auth: { uid: 'user_intruder', email: 'intruder@example.com', email_verified: true },
    payload: {
      id: 'exp_001',
      familyId: 'fam_alpha',
      name: 'Fake Expense',
      amountPaise: 50000,
      category: 'Groceries',
      date: '2026-11-29',
      monthKey: '2026-11',
      createdBy: 'user_intruder',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field Injection',
    collectionPath: 'families/fam_alpha/incomes/inc_001',
    operation: 'create',
    auth: { uid: 'user_owner', email: 'owner@example.com', email_verified: true },
    payload: {
      id: 'inc_001',
      familyId: 'fam_alpha',
      title: 'Salary',
      amountPaise: 8000000,
      ghostAdminFlag: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing',
    collectionPath: 'users/user_owner',
    operation: 'create',
    auth: { uid: 'user_spoof', email: 'avinashsir4@gmail.com', email_verified: false },
    payload: { uid: 'user_spoof', displayName: 'Spoof', email: 'avinashsir4@gmail.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Self-Assigned Owner Escalation',
    collectionPath: 'families/fam_alpha/members/user_viewer',
    operation: 'create',
    auth: { uid: 'user_viewer', email: 'child@example.com', email_verified: true },
    payload: {
      id: 'user_viewer',
      familyId: 'fam_alpha',
      uid: 'user_viewer',
      role: 'owner',
      inviteCode: 'inv_viewer_only',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'User Profile PII Scraping',
    collectionPath: 'users/user_owner',
    operation: 'get',
    auth: { uid: 'user_other', email: 'other@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unscoped List Query Bypass',
    collectionPath: 'families/fam_alpha/expenses',
    operation: 'list',
    auth: { uid: 'user_intruder', email: 'intruder@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Document ID Poisoning (>128 chars)',
    collectionPath: `families/fam_alpha/expenses/${'x'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'user_owner', email: 'owner@example.com', email_verified: true },
    payload: { id: 'x'.repeat(200), familyId: 'fam_alpha', amountPaise: 1000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client Timestamp Forgery',
    collectionPath: 'families/fam_alpha/expenses/exp_002',
    operation: 'create',
    auth: { uid: 'user_owner', email: 'owner@example.com', email_verified: true },
    payload: {
      id: 'exp_002',
      familyId: 'fam_alpha',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immortal Field Mutation (createdBy)',
    collectionPath: 'families/fam_alpha/expenses/exp_003',
    operation: 'update',
    auth: { uid: 'user_adult', email: 'adult@example.com', email_verified: true },
    payload: { createdBy: 'user_intruder' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Viewer Role Financial Modification',
    collectionPath: 'families/fam_alpha/budgets/2026-11',
    operation: 'update',
    auth: { uid: 'user_viewer', email: 'child@example.com', email_verified: true },
    payload: { totalBudgetPaise: 99999900 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Replay on Planned Purchase',
    collectionPath: 'families/fam_alpha/plannedPurchases/pp_001',
    operation: 'update',
    auth: { uid: 'user_adult', email: 'adult@example.com', email_verified: true },
    payload: { status: 'planned', actualPaise: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Negative Amount & Payload Overflow',
    collectionPath: 'families/fam_alpha/expenses/exp_004',
    operation: 'create',
    auth: { uid: 'user_owner', email: 'owner@example.com', email_verified: true },
    payload: {
      id: 'exp_004',
      familyId: 'fam_alpha',
      amountPaise: -5000,
      notes: 'A'.repeat(2000),
    },
    expected: 'PERMISSION_DENIED',
  },
];
