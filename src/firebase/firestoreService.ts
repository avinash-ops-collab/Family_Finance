import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  Bill,
  CustomCategory,
  ExpensePaymentMethod,
  ExpenseTransaction,
  Family,
  FamilyAccount,
  FamilyFinanceState,
  FamilyInvite,
  FamilyMember,
  FamilyNeed,
  FamilyNotification,
  FamilyRole,
  IncomeTransaction,
  InternalTransfer,
  MonthlyBudget,
  MonthlyReportSnapshot,
  PlannedPurchase,
  Reminder,
  SavingsContribution,
  SavingsGoal,
  UserProfile,
} from '../types/finance';
import {
  DEFAULT_TIMEZONE,
  getMonthKeyFromDate,
  getNextBillDueDate,
  getNextReminderDate,
  getTodayDateStr,
} from '../utils/inr';
import { auth, db, handleFirestoreError, OperationType } from './config';

export function newId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clamp(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function safeInt(val: number): number {
  const n = Math.round(Number(val) || 0);
  return n < 0 ? 0 : n;
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('User must be signed in.');
  return uid;
}

// ---------------------------------------------------------------------------
// User Profile & Family Setup
// ---------------------------------------------------------------------------
export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid: user.uid,
      displayName: clamp(user.displayName || user.email?.split('@')[0] || 'Family Member', 100) || 'Family Member',
      email: clamp(user.email || '', 200),
      photoURL: clamp(user.photoURL || '', 500),
      activeFamilyId: '',
      theme: 'light',
      dailyLimitNotify: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'activeFamilyId' | 'theme' | 'dailyLimitNotify'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) payload.displayName = clamp(updates.displayName, 100) || 'Member';
    if (updates.activeFamilyId !== undefined) payload.activeFamilyId = clamp(updates.activeFamilyId, 128);
    if (updates.theme !== undefined) payload.theme = updates.theme;
    if (updates.dailyLimitNotify !== undefined) payload.dailyLimitNotify = Boolean(updates.dailyLimitNotify);
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createFamilyWithOwner(params: {
  familyName: string;
  ownerName: string;
  monthlyBudgetPaise: number;
  dailyLimitPaise: number;
}): Promise<string> {
  const uid = requireUid();
  const familyId = newId('fam');
  const batch = writeBatch(db);

  const familyData: Family = {
    id: familyId,
    name: clamp(params.familyName, 100) || 'My Family',
    ownerId: uid,
    currency: 'INR',
    timezone: DEFAULT_TIMEZONE,
    dailyLimitPaise: safeInt(params.dailyLimitPaise),
    monthlyBudgetPaise: safeInt(params.monthlyBudgetPaise),
    memberUids: [uid],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const memberData: FamilyMember = {
    id: uid,
    familyId,
    uid,
    name: clamp(params.ownerName, 100) || 'Family Owner',
    relation: 'Owner',
    role: 'owner',
    avatarColor: '#0F172A',
    monthlyAllowancePaise: 0,
    status: 'active',
    inviteCode: '',
    memberUids: [uid],
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'families', familyId), familyData);
  batch.set(doc(db, 'families', familyId, 'members', uid), memberData);
  batch.update(doc(db, 'users', uid), { activeFamilyId: familyId, updatedAt: serverTimestamp() });

  // Bootstrap default Indian household accounts (Bank, UPI, Cash)
  const defaultAccounts: { id: string; name: string; type: FamilyAccount['type'] }[] = [
    { id: newId('acc'), name: 'Primary Bank Account', type: 'bank' },
    { id: newId('acc'), name: 'Family UPI Wallet', type: 'upi' },
    { id: newId('acc'), name: 'Home Cash Wallet', type: 'cash' },
  ];
  for (const acc of defaultAccounts) {
    const accDoc: FamilyAccount = {
      id: acc.id,
      familyId,
      name: acc.name,
      type: acc.type,
      openingBalancePaise: 0,
      memberUids: [uid],
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'families', familyId, 'accounts', acc.id), accDoc);
  }

  try {
    await batch.commit();
    return familyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}`);
  }
}

export async function createFamilyInvite(params: {
  familyId: string;
  familyName: string;
  invitedEmail: string;
  role: 'adult' | 'viewer';
}): Promise<FamilyInvite> {
  const uid = requireUid();
  const inviteCode = `INV_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const invite: FamilyInvite = {
    inviteCode,
    familyId: params.familyId,
    familyName: clamp(params.familyName, 100),
    invitedEmail: clamp(params.invitedEmail.toLowerCase(), 200),
    role: params.role,
    status: 'pending',
    createdBy: uid,
    acceptedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'invites', inviteCode), invite);
    return invite;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invites/${inviteCode}`);
  }
}

export async function lookupFamilyInvite(inviteCode: string): Promise<FamilyInvite | null> {
  const cleanCode = clamp(inviteCode, 64);
  if (!cleanCode) return null;
  try {
    const snap = await getDoc(doc(db, 'invites', cleanCode));
    if (!snap.exists()) return null;
    return snap.data() as FamilyInvite;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `invites/${cleanCode}`);
  }
}

export async function acceptFamilyInviteAtomic(params: {
  invite: FamilyInvite;
  memberName: string;
  relation: string;
}): Promise<string> {
  const uid = requireUid();
  const { invite } = params;
  const batch = writeBatch(db);
  const initialUids = Array.from(new Set([invite.createdBy, uid]));

  batch.update(doc(db, 'invites', invite.inviteCode), {
    status: 'accepted',
    acceptedBy: uid,
    updatedAt: serverTimestamp(),
  });

  const memberDoc: FamilyMember = {
    id: uid,
    familyId: invite.familyId,
    uid,
    name: clamp(params.memberName, 100) || 'Member',
    relation: clamp(params.relation, 60) || 'Family Member',
    role: invite.role,
    avatarColor: '#0D9488',
    monthlyAllowancePaise: 0,
    status: 'active',
    inviteCode: invite.inviteCode,
    memberUids: initialUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'families', invite.familyId, 'members', uid), memberDoc);
  batch.update(doc(db, 'families', invite.familyId), {
    memberUids: arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid), {
    activeFamilyId: invite.familyId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return invite.familyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${invite.familyId}/members/${uid}`);
  }
}

export async function addDependentMember(params: {
  familyId: string;
  memberUids: string[];
  name: string;
  relation: string;
  role: 'adult' | 'viewer';
  avatarColor: string;
  monthlyAllowancePaise: number;
}): Promise<void> {
  const uid = requireUid();
  const memberId = newId('mem');
  const memberData: FamilyMember = {
    id: memberId,
    familyId: params.familyId,
    uid: '',
    name: clamp(params.name, 100),
    relation: clamp(params.relation, 60),
    role: params.role,
    avatarColor: clamp(params.avatarColor, 32) || '#2563EB',
    monthlyAllowancePaise: safeInt(params.monthlyAllowancePaise),
    status: 'active',
    inviteCode: '',
    memberUids: params.memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', params.familyId, 'members', memberId), memberData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${params.familyId}/members/${memberId}`);
  }
}

export async function updateFamilyMember(
  familyId: string,
  memberId: string,
  updates: Partial<Pick<FamilyMember, 'name' | 'relation' | 'role' | 'avatarColor' | 'monthlyAllowancePaise' | 'status'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, 100);
  if (updates.relation !== undefined) payload.relation = clamp(updates.relation, 60);
  if (updates.role !== undefined) payload.role = updates.role as FamilyRole;
  if (updates.avatarColor !== undefined) payload.avatarColor = clamp(updates.avatarColor, 32);
  if (updates.monthlyAllowancePaise !== undefined) payload.monthlyAllowancePaise = safeInt(updates.monthlyAllowancePaise);
  if (updates.status !== undefined) payload.status = updates.status;
  try {
    await updateDoc(doc(db, 'families', familyId, 'members', memberId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/members/${memberId}`);
  }
}

export async function removeFamilyMember(familyId: string, member: FamilyMember, currentMemberUids: string[]): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'families', familyId, 'members', member.id));
  if (member.uid) {
    const nextUids = currentMemberUids.filter((u) => u !== member.uid);
    if (nextUids.length > 0) {
      batch.update(doc(db, 'families', familyId), {
        memberUids: nextUids,
        updatedAt: serverTimestamp(),
      });
    }
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/members/${member.id}`);
  }
}

/**
 * Ensures all existing subcollection documents include the active family memberUids
 * so newly joined members immediately see historical family records in list queries.
 */
export async function syncMemberUidsAcrossFamily(familyId: string, targetUids: string[]): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || targetUids.length === 0) return;
  const subcollections = [
    'members',
    'accounts',
    'incomes',
    'expenses',
    'transfers',
    'categories',
    'budgets',
    'savingsGoals',
    'savingsContributions',
    'bills',
    'plannedPurchases',
    'familyNeeds',
    'reminders',
    'notifications',
    'monthlyReports',
  ];

  const targetSorted = [...targetUids].sort().join(',');
  for (const sub of subcollections) {
    try {
      const q = query(collection(db, 'families', familyId, sub), where('memberUids', 'array-contains', uid));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      let count = 0;
      snap.forEach((d) => {
        const cur = ((d.data().memberUids as string[]) || []).slice().sort().join(',');
        if (cur !== targetSorted) {
          batch.update(d.ref, { memberUids: targetUids, updatedAt: serverTimestamp() });
          count++;
        }
      });
      if (count > 0) {
        await batch.commit();
      }
    } catch {
      // Non-owner or partial sync skipped gracefully
    }
  }
}

export async function updateFamilySettings(
  familyId: string,
  updates: Partial<Pick<Family, 'name' | 'timezone' | 'dailyLimitPaise' | 'monthlyBudgetPaise'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, 100);
  if (updates.timezone !== undefined) payload.timezone = clamp(updates.timezone, 64);
  if (updates.dailyLimitPaise !== undefined) payload.dailyLimitPaise = safeInt(updates.dailyLimitPaise);
  if (updates.monthlyBudgetPaise !== undefined) payload.monthlyBudgetPaise = safeInt(updates.monthlyBudgetPaise);
  try {
    await updateDoc(doc(db, 'families', familyId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}`);
  }
}

// ---------------------------------------------------------------------------
// Real-time Family Subscription
// ---------------------------------------------------------------------------
export function subscribeToFamilyFinance(
  familyId: string,
  uid: string,
  onStateChange: (updater: (prev: FamilyFinanceState) => FamilyFinanceState) => void
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'families', familyId),
      (snap) => {
        onStateChange((prev) => ({ ...prev, family: snap.exists() ? (snap.data() as Family) : null }));
      },
      (err) => handleFirestoreError(err, OperationType.GET, `families/${familyId}`)
    )
  );

  const subscribeList = <K extends keyof FamilyFinanceState>(sub: string, key: K) => {
    const path = `families/${familyId}/${sub}`;
    const q = query(collection(db, 'families', familyId, sub), where('memberUids', 'array-contains', uid));
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => d.data()) as FamilyFinanceState[K];
          onStateChange((prev) => ({ ...prev, [key]: items }));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, path)
      )
    );
  };

  subscribeList('members', 'members');
  subscribeList('accounts', 'accounts');
  subscribeList('incomes', 'incomes');
  subscribeList('expenses', 'expenses');
  subscribeList('transfers', 'transfers');
  subscribeList('categories', 'customCategories');
  subscribeList('budgets', 'budgets');
  subscribeList('savingsGoals', 'savingsGoals');
  subscribeList('savingsContributions', 'savingsContributions');
  subscribeList('bills', 'bills');
  subscribeList('plannedPurchases', 'plannedPurchases');
  subscribeList('familyNeeds', 'familyNeeds');
  subscribeList('reminders', 'reminders');
  subscribeList('notifications', 'notifications');
  subscribeList('monthlyReports', 'monthlyReports');

  return () => {
    unsubs.forEach((u) => u());
  };
}

// ---------------------------------------------------------------------------
// Accounts & Internal Transfers
// ---------------------------------------------------------------------------
export async function addFamilyAccount(params: {
  familyId: string;
  memberUids: string[];
  name: string;
  type: FamilyAccount['type'];
  openingBalancePaise: number;
}): Promise<void> {
  const uid = requireUid();
  const id = newId('acc');
  const data: FamilyAccount = {
    id,
    familyId: params.familyId,
    name: clamp(params.name, 80),
    type: params.type,
    openingBalancePaise: safeInt(params.openingBalancePaise),
    memberUids: params.memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', params.familyId, 'accounts', id), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${params.familyId}/accounts/${id}`);
  }
}

export async function addInternalTransfer(params: {
  familyId: string;
  memberUids: string[];
  fromAccountId: string;
  toAccountId: string;
  amountPaise: number;
  date: string;
  notes: string;
}): Promise<void> {
  const uid = requireUid();
  const id = newId('tr');
  const data: InternalTransfer = {
    id,
    familyId: params.familyId,
    fromAccountId: params.fromAccountId,
    toAccountId: params.toAccountId,
    amountPaise: Math.max(1, safeInt(params.amountPaise)),
    date: params.date,
    notes: clamp(params.notes, 300),
    memberUids: params.memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', params.familyId, 'transfers', id), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${params.familyId}/transfers/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Incomes
// ---------------------------------------------------------------------------
export async function addIncome(
  familyId: string,
  memberUids: string[],
  input: Omit<IncomeTransaction, 'id' | 'familyId' | 'monthKey' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const uid = requireUid();
  const id = newId('inc');
  const payload: IncomeTransaction = {
    id,
    familyId,
    title: clamp(input.title, 140),
    amountPaise: Math.max(1, safeInt(input.amountPaise)),
    category: clamp(input.category, 60),
    date: input.date,
    monthKey: getMonthKeyFromDate(input.date),
    receivedById: clamp(input.receivedById, 128),
    receivedByName: clamp(input.receivedByName, 100),
    paymentMethod: input.paymentMethod,
    accountId: clamp(input.accountId, 128),
    notes: clamp(input.notes, 500),
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'incomes', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/incomes/${id}`);
  }
}

export async function updateIncome(
  familyId: string,
  incomeId: string,
  updates: Partial<Omit<IncomeTransaction, 'id' | 'familyId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'memberUids'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clamp(updates.title, 140);
  if (updates.amountPaise !== undefined) payload.amountPaise = Math.max(1, safeInt(updates.amountPaise));
  if (updates.category !== undefined) payload.category = clamp(updates.category, 60);
  if (updates.date !== undefined) {
    payload.date = updates.date;
    payload.monthKey = getMonthKeyFromDate(updates.date);
  }
  if (updates.receivedById !== undefined) payload.receivedById = clamp(updates.receivedById, 128);
  if (updates.receivedByName !== undefined) payload.receivedByName = clamp(updates.receivedByName, 100);
  if (updates.paymentMethod !== undefined) payload.paymentMethod = updates.paymentMethod;
  if (updates.accountId !== undefined) payload.accountId = clamp(updates.accountId, 128);
  if (updates.notes !== undefined) payload.notes = clamp(updates.notes, 500);
  try {
    await updateDoc(doc(db, 'families', familyId, 'incomes', incomeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/incomes/${incomeId}`);
  }
}

export async function deleteIncome(familyId: string, incomeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'incomes', incomeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/incomes/${incomeId}`);
  }
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------
export async function addExpense(
  familyId: string,
  memberUids: string[],
  input: Omit<
    ExpenseTransaction,
    'id' | 'familyId' | 'monthKey' | 'sourceType' | 'sourceId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'
  >
): Promise<string> {
  const uid = requireUid();
  const id = newId('exp');
  const payload: ExpenseTransaction = {
    id,
    familyId,
    name: clamp(input.name, 140),
    amountPaise: Math.max(1, safeInt(input.amountPaise)),
    category: clamp(input.category, 60),
    subcategory: clamp(input.subcategory, 60),
    date: input.date,
    monthKey: getMonthKeyFromDate(input.date),
    paidById: clamp(input.paidById, 128),
    paidByName: clamp(input.paidByName, 100),
    paymentMethod: input.paymentMethod,
    accountId: clamp(input.accountId, 128),
    merchant: clamp(input.merchant, 120),
    description: clamp(input.description, 300),
    notes: clamp(input.notes, 500),
    receiptName: clamp(input.receiptName, 160),
    sourceType: 'direct',
    sourceId: '',
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'expenses', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/expenses/${id}`);
  }
}

export async function updateExpense(
  familyId: string,
  expenseId: string,
  updates: Partial<Omit<ExpenseTransaction, 'id' | 'familyId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'memberUids'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, 140);
  if (updates.amountPaise !== undefined) payload.amountPaise = Math.max(1, safeInt(updates.amountPaise));
  if (updates.category !== undefined) payload.category = clamp(updates.category, 60);
  if (updates.subcategory !== undefined) payload.subcategory = clamp(updates.subcategory, 60);
  if (updates.date !== undefined) {
    payload.date = updates.date;
    payload.monthKey = getMonthKeyFromDate(updates.date);
  }
  if (updates.paidById !== undefined) payload.paidById = clamp(updates.paidById, 128);
  if (updates.paidByName !== undefined) payload.paidByName = clamp(updates.paidByName, 100);
  if (updates.paymentMethod !== undefined) payload.paymentMethod = updates.paymentMethod;
  if (updates.accountId !== undefined) payload.accountId = clamp(updates.accountId, 128);
  if (updates.merchant !== undefined) payload.merchant = clamp(updates.merchant, 120);
  if (updates.description !== undefined) payload.description = clamp(updates.description, 300);
  if (updates.notes !== undefined) payload.notes = clamp(updates.notes, 500);
  if (updates.receiptName !== undefined) payload.receiptName = clamp(updates.receiptName, 160);
  try {
    await updateDoc(doc(db, 'families', familyId, 'expenses', expenseId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/expenses/${expenseId}`);
  }
}

export async function deleteExpense(familyId: string, expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/expenses/${expenseId}`);
  }
}

// ---------------------------------------------------------------------------
// Custom Categories & Monthly Budgets
// ---------------------------------------------------------------------------
export async function addCustomCategory(
  familyId: string,
  memberUids: string[],
  input: { name: string; subcategories: string[]; color: string }
): Promise<void> {
  const uid = requireUid();
  const id = newId('cat');
  const data: CustomCategory = {
    id,
    familyId,
    name: clamp(input.name, 60),
    subcategories: input.subcategories.slice(0, 20).map((s) => clamp(s, 40)).filter(Boolean),
    color: clamp(input.color, 32) || '#0D9488',
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'categories', id), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/categories/${id}`);
  }
}

export async function deleteCustomCategory(familyId: string, categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'categories', categoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/categories/${categoryId}`);
  }
}

export async function upsertMonthlyBudget(
  familyId: string,
  memberUids: string[],
  budget: Omit<MonthlyBudget, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existsAlready: boolean
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'families', familyId, 'budgets', budget.monthKey);
  try {
    if (existsAlready) {
      await updateDoc(ref, {
        totalBudgetPaise: safeInt(budget.totalBudgetPaise),
        dailyLimitPaise: safeInt(budget.dailyLimitPaise),
        categoryLimits: budget.categoryLimits,
        memberLimits: budget.memberLimits,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: MonthlyBudget = {
        id: budget.monthKey,
        familyId,
        monthKey: budget.monthKey,
        totalBudgetPaise: safeInt(budget.totalBudgetPaise),
        dailyLimitPaise: safeInt(budget.dailyLimitPaise),
        categoryLimits: budget.categoryLimits,
        memberLimits: budget.memberLimits,
        memberUids,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${familyId}/budgets/${budget.monthKey}`);
  }
}

// ---------------------------------------------------------------------------
// Savings Goals & Contributions
// ---------------------------------------------------------------------------
export async function addSavingsGoal(
  familyId: string,
  memberUids: string[],
  input: Omit<SavingsGoal, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const uid = requireUid();
  const id = newId('goal');
  const payload: SavingsGoal = {
    id,
    familyId,
    name: clamp(input.name, 120),
    category: clamp(input.category, 60),
    targetAmountPaise: Math.max(1, safeInt(input.targetAmountPaise)),
    currentAmountPaise: safeInt(input.currentAmountPaise),
    startDate: input.startDate,
    targetDate: input.targetDate,
    notes: clamp(input.notes, 500),
    status: input.currentAmountPaise >= input.targetAmountPaise ? 'completed' : 'active',
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'savingsGoals', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/savingsGoals/${id}`);
  }
}

export async function addSavingsContributionAtomic(params: {
  familyId: string;
  memberUids: string[];
  goal: SavingsGoal;
  amountPaise: number;
  date: string;
  isInternalTransfer: boolean;
  fromAccountId: string;
  notes: string;
}): Promise<void> {
  const uid = requireUid();
  const contribId = newId('sc');
  const batch = writeBatch(db);
  const nextAmount = params.goal.currentAmountPaise + Math.max(1, safeInt(params.amountPaise));
  const nextStatus = nextAmount >= params.goal.targetAmountPaise ? 'completed' : 'active';

  const contrib: SavingsContribution = {
    id: contribId,
    familyId: params.familyId,
    goalId: params.goal.id,
    amountPaise: Math.max(1, safeInt(params.amountPaise)),
    date: params.date,
    isInternalTransfer: params.isInternalTransfer,
    fromAccountId: clamp(params.fromAccountId, 128),
    notes: clamp(params.notes, 300),
    memberUids: params.memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'families', params.familyId, 'savingsContributions', contribId), contrib);
  batch.update(doc(db, 'families', params.familyId, 'savingsGoals', params.goal.id), {
    currentAmountPaise: nextAmount,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${params.familyId}/savingsGoals/${params.goal.id}`);
  }
}

export async function deleteSavingsGoal(familyId: string, goalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'savingsGoals', goalId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/savingsGoals/${goalId}`);
  }
}

// ---------------------------------------------------------------------------
// Bills & Recurring Payments
// ---------------------------------------------------------------------------
export async function addBill(
  familyId: string,
  memberUids: string[],
  input: Omit<Bill, 'id' | 'familyId' | 'status' | 'paidDate' | 'linkedExpenseId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const uid = requireUid();
  const id = newId('bill');
  const payload: Bill = {
    id,
    familyId,
    name: clamp(input.name, 140),
    amountPaise: Math.max(1, safeInt(input.amountPaise)),
    category: clamp(input.category, 60),
    dueDate: input.dueDate,
    frequency: input.frequency,
    reminderDate: clamp(input.reminderDate, 10),
    reminderTime: clamp(input.reminderTime, 5),
    paidById: clamp(input.paidById, 128),
    paidByName: clamp(input.paidByName, 100),
    status: 'unpaid',
    paidDate: '',
    linkedExpenseId: '',
    notes: clamp(input.notes, 500),
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'bills', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/bills/${id}`);
  }
}

export async function updateBill(
  familyId: string,
  billId: string,
  updates: Partial<Omit<Bill, 'id' | 'familyId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'memberUids'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, 140);
  if (updates.amountPaise !== undefined) payload.amountPaise = Math.max(1, safeInt(updates.amountPaise));
  if (updates.category !== undefined) payload.category = clamp(updates.category, 60);
  if (updates.dueDate !== undefined) payload.dueDate = updates.dueDate;
  if (updates.frequency !== undefined) payload.frequency = updates.frequency;
  if (updates.reminderDate !== undefined) payload.reminderDate = clamp(updates.reminderDate, 10);
  if (updates.reminderTime !== undefined) payload.reminderTime = clamp(updates.reminderTime, 5);
  if (updates.paidById !== undefined) payload.paidById = clamp(updates.paidById, 128);
  if (updates.paidByName !== undefined) payload.paidByName = clamp(updates.paidByName, 100);
  if (updates.notes !== undefined) payload.notes = clamp(updates.notes, 500);
  try {
    await updateDoc(doc(db, 'families', familyId, 'bills', billId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/bills/${billId}`);
  }
}

export async function payBillAtomic(params: {
  familyId: string;
  memberUids: string[];
  bill: Bill;
  paidDate: string;
  createExpense: boolean;
  paymentMethod: ExpensePaymentMethod;
  accountId: string;
  paidById: string;
  paidByName: string;
}): Promise<void> {
  if (params.bill.status === 'paid') return;
  const uid = requireUid();
  const batch = writeBatch(db);
  const expId = params.createExpense ? `exp_bill_${params.bill.id}_${params.bill.dueDate}`.replace(/[^a-zA-Z0-9_-]/g, '') : '';

  if (params.createExpense && expId) {
    const expensePayload: ExpenseTransaction = {
      id: expId,
      familyId: params.familyId,
      name: clamp(params.bill.name, 140),
      amountPaise: params.bill.amountPaise,
      category: clamp(params.bill.category, 60),
      subcategory: 'Bill Payment',
      date: params.paidDate,
      monthKey: getMonthKeyFromDate(params.paidDate),
      paidById: clamp(params.paidById, 128),
      paidByName: clamp(params.paidByName, 100),
      paymentMethod: params.paymentMethod,
      accountId: clamp(params.accountId, 128),
      merchant: clamp(params.bill.name, 120),
      description: `Bill payment (${params.bill.frequency})`,
      notes: clamp(params.bill.notes, 500),
      receiptName: '',
      sourceType: 'bill',
      sourceId: params.bill.id,
      memberUids: params.memberUids,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'families', params.familyId, 'expenses', expId), expensePayload);
  }

  batch.update(doc(db, 'families', params.familyId, 'bills', params.bill.id), {
    status: 'paid',
    paidDate: params.paidDate,
    linkedExpenseId: expId,
    paidById: clamp(params.paidById, 128),
    paidByName: clamp(params.paidByName, 100),
    updatedAt: serverTimestamp(),
  });

  // Auto-generate next recurring bill
  const nextDue = getNextBillDueDate(params.bill.dueDate, params.bill.frequency);
  if (nextDue) {
    const nextBillId = `bill_rec_${params.bill.id}_${nextDue}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    const nextRemDate = params.bill.reminderDate
      ? getNextBillDueDate(params.bill.reminderDate, params.bill.frequency) ?? nextDue
      : '';
    const nextBill: Bill = {
      id: nextBillId,
      familyId: params.familyId,
      name: params.bill.name,
      amountPaise: params.bill.amountPaise,
      category: params.bill.category,
      dueDate: nextDue,
      frequency: params.bill.frequency,
      reminderDate: nextRemDate,
      reminderTime: params.bill.reminderTime,
      paidById: params.bill.paidById,
      paidByName: params.bill.paidByName,
      status: 'unpaid',
      paidDate: '',
      linkedExpenseId: '',
      notes: params.bill.notes,
      memberUids: params.memberUids,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'families', params.familyId, 'bills', nextBillId), nextBill);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${params.familyId}/bills/${params.bill.id}`);
  }
}

export async function deleteBill(familyId: string, billId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'bills', billId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/bills/${billId}`);
  }
}

// ---------------------------------------------------------------------------
// Planned Purchases
// ---------------------------------------------------------------------------
export async function addPlannedPurchase(
  familyId: string,
  memberUids: string[],
  input: Omit<
    PlannedPurchase,
    'id' | 'familyId' | 'actualPaise' | 'status' | 'linkedExpenseId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'
  >
): Promise<void> {
  const uid = requireUid();
  const id = newId('pp');
  const payload: PlannedPurchase = {
    id,
    familyId,
    name: clamp(input.name, 140),
    category: clamp(input.category, 60),
    estimatedPaise: safeInt(input.estimatedPaise),
    actualPaise: 0,
    plannedDate: input.plannedDate,
    priority: input.priority,
    memberId: clamp(input.memberId, 128),
    memberName: clamp(input.memberName, 100),
    status: 'planned',
    linkedExpenseId: '',
    notes: clamp(input.notes, 500),
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'plannedPurchases', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/plannedPurchases/${id}`);
  }
}

export async function markPlannedPurchasePurchasedAtomic(params: {
  familyId: string;
  memberUids: string[];
  purchase: PlannedPurchase;
  actualPaise: number;
  purchaseDate: string;
  paymentMethod: ExpensePaymentMethod;
  accountId: string;
  category: string;
  paidById: string;
  paidByName: string;
}): Promise<void> {
  if (params.purchase.status !== 'planned') return;
  const uid = requireUid();
  const batch = writeBatch(db);
  // Deterministic expense ID prevents duplicate expense creation
  const expId = `exp_pp_${params.purchase.id}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);

  const expensePayload: ExpenseTransaction = {
    id: expId,
    familyId: params.familyId,
    name: clamp(params.purchase.name, 140),
    amountPaise: Math.max(1, safeInt(params.actualPaise)),
    category: clamp(params.category, 60),
    subcategory: 'Planned Purchase',
    date: params.purchaseDate,
    monthKey: getMonthKeyFromDate(params.purchaseDate),
    paidById: clamp(params.paidById, 128),
    paidByName: clamp(params.paidByName, 100),
    paymentMethod: params.paymentMethod,
    accountId: clamp(params.accountId, 128),
    merchant: '',
    description: `Completed planned purchase (est. ₹${Math.round(params.purchase.estimatedPaise / 100)})`,
    notes: clamp(params.purchase.notes, 500),
    receiptName: '',
    sourceType: 'planned_purchase',
    sourceId: params.purchase.id,
    memberUids: params.memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'families', params.familyId, 'expenses', expId), expensePayload);
  batch.update(doc(db, 'families', params.familyId, 'plannedPurchases', params.purchase.id), {
    status: 'purchased',
    actualPaise: Math.max(1, safeInt(params.actualPaise)),
    category: clamp(params.category, 60),
    linkedExpenseId: expId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${params.familyId}/plannedPurchases/${params.purchase.id}`);
  }
}

export async function deletePlannedPurchase(familyId: string, purchaseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'plannedPurchases', purchaseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/plannedPurchases/${purchaseId}`);
  }
}

// ---------------------------------------------------------------------------
// Family Needs
// ---------------------------------------------------------------------------
export async function addFamilyNeed(
  familyId: string,
  memberUids: string[],
  input: Omit<FamilyNeed, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const uid = requireUid();
  const id = newId('need');
  const payload: FamilyNeed = {
    id,
    familyId,
    name: clamp(input.name, 140),
    description: clamp(input.description, 400),
    category: clamp(input.category, 60),
    estimatedPaise: safeInt(input.estimatedPaise),
    priority: input.priority,
    addedById: clamp(input.addedById, 128),
    addedByName: clamp(input.addedByName, 100),
    plannedDate: input.plannedDate,
    reminderDate: clamp(input.reminderDate, 10),
    reminderTime: clamp(input.reminderTime, 5),
    notes: clamp(input.notes, 500),
    status: input.status || 'Pending',
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'familyNeeds', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/familyNeeds/${id}`);
  }
}

export async function updateFamilyNeed(
  familyId: string,
  needId: string,
  updates: Partial<Omit<FamilyNeed, 'id' | 'familyId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'memberUids'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, 140);
  if (updates.description !== undefined) payload.description = clamp(updates.description, 400);
  if (updates.category !== undefined) payload.category = clamp(updates.category, 60);
  if (updates.estimatedPaise !== undefined) payload.estimatedPaise = safeInt(updates.estimatedPaise);
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.plannedDate !== undefined) payload.plannedDate = updates.plannedDate;
  if (updates.reminderDate !== undefined) payload.reminderDate = clamp(updates.reminderDate, 10);
  if (updates.reminderTime !== undefined) payload.reminderTime = clamp(updates.reminderTime, 5);
  if (updates.notes !== undefined) payload.notes = clamp(updates.notes, 500);
  if (updates.status !== undefined) payload.status = updates.status;
  try {
    await updateDoc(doc(db, 'families', familyId, 'familyNeeds', needId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/familyNeeds/${needId}`);
  }
}

export async function deleteFamilyNeed(familyId: string, needId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'familyNeeds', needId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/familyNeeds/${needId}`);
  }
}

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------
export async function addReminder(
  familyId: string,
  memberUids: string[],
  input: Omit<Reminder, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const uid = requireUid();
  const id = newId('rem');
  const payload: Reminder = {
    id,
    familyId,
    title: clamp(input.title, 140),
    description: clamp(input.description, 400),
    category: clamp(input.category, 60),
    date: input.date,
    time: clamp(input.time, 5),
    assignedToId: clamp(input.assignedToId, 128),
    assignedToName: clamp(input.assignedToName, 100),
    priority: input.priority,
    repeatFrequency: input.repeatFrequency,
    notifyOffset: input.notifyOffset,
    relatedNeedId: clamp(input.relatedNeedId, 128),
    relatedBillId: clamp(input.relatedBillId, 128),
    status: input.status || 'pending',
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'reminders', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/reminders/${id}`);
  }
}

export async function updateReminder(
  familyId: string,
  reminderId: string,
  updates: Partial<Omit<Reminder, 'id' | 'familyId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'memberUids'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clamp(updates.title, 140);
  if (updates.description !== undefined) payload.description = clamp(updates.description, 400);
  if (updates.category !== undefined) payload.category = clamp(updates.category, 60);
  if (updates.date !== undefined) payload.date = updates.date;
  if (updates.time !== undefined) payload.time = clamp(updates.time, 5);
  if (updates.assignedToId !== undefined) payload.assignedToId = clamp(updates.assignedToId, 128);
  if (updates.assignedToName !== undefined) payload.assignedToName = clamp(updates.assignedToName, 100);
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.repeatFrequency !== undefined) payload.repeatFrequency = updates.repeatFrequency;
  if (updates.notifyOffset !== undefined) payload.notifyOffset = updates.notifyOffset;
  if (updates.status !== undefined) payload.status = updates.status;
  try {
    await updateDoc(doc(db, 'families', familyId, 'reminders', reminderId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/reminders/${reminderId}`);
  }
}

export async function completeReminderAtomic(familyId: string, memberUids: string[], rem: Reminder): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);
  batch.update(doc(db, 'families', familyId, 'reminders', rem.id), {
    status: 'completed',
    updatedAt: serverTimestamp(),
  });

  const nextDate = getNextReminderDate(rem.date, rem.repeatFrequency);
  if (nextDate) {
    const nextId = `rem_rec_${rem.id}_${nextDate}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    const nextRem: Reminder = {
      ...rem,
      id: nextId,
      date: nextDate,
      status: 'pending',
      memberUids,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'families', familyId, 'reminders', nextId), nextRem);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${familyId}/reminders/${rem.id}`);
  }
}

export async function deleteReminder(familyId: string, reminderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId, 'reminders', reminderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/reminders/${reminderId}`);
  }
}

// ---------------------------------------------------------------------------
// Notifications & Monthly Reports
// ---------------------------------------------------------------------------
export async function addFamilyNotification(
  familyId: string,
  memberUids: string[],
  input: { id?: string; title: string; body: string; type: FamilyNotification['type']; triggerDate?: string }
): Promise<void> {
  const uid = requireUid();
  const id = input.id ? clamp(input.id, 128) : newId('notif');
  const payload: FamilyNotification = {
    id,
    familyId,
    title: clamp(input.title, 140),
    body: clamp(input.body, 400),
    type: input.type,
    isRead: false,
    triggerDate: input.triggerDate ?? getTodayDateStr(),
    memberUids,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'families', familyId, 'notifications', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${familyId}/notifications/${id}`);
  }
}

export async function markNotificationRead(familyId: string, notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'families', familyId, 'notifications', notificationId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyId}/notifications/${notificationId}`);
  }
}

export async function saveMonthlyReportSnapshot(
  familyId: string,
  memberUids: string[],
  snapshot: Omit<MonthlyReportSnapshot, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existsAlready: boolean
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'families', familyId, 'monthlyReports', snapshot.monthKey);
  try {
    if (existsAlready) {
      await updateDoc(ref, {
        totalIncomePaise: safeInt(snapshot.totalIncomePaise),
        totalExpensePaise: safeInt(snapshot.totalExpensePaise),
        netSavingsPaise: Math.round(snapshot.netSavingsPaise),
        budgetPaise: safeInt(snapshot.budgetPaise),
        topCategory: clamp(snapshot.topCategory, 60),
        transactionCount: safeInt(snapshot.transactionCount),
        isClosed: snapshot.isClosed,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: MonthlyReportSnapshot = {
        id: snapshot.monthKey,
        familyId,
        monthKey: snapshot.monthKey,
        totalIncomePaise: safeInt(snapshot.totalIncomePaise),
        totalExpensePaise: safeInt(snapshot.totalExpensePaise),
        netSavingsPaise: Math.round(snapshot.netSavingsPaise),
        budgetPaise: safeInt(snapshot.budgetPaise),
        topCategory: clamp(snapshot.topCategory, 60),
        transactionCount: safeInt(snapshot.transactionCount),
        isClosed: snapshot.isClosed,
        memberUids,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${familyId}/monthlyReports/${snapshot.monthKey}`);
  }
}

// ---------------------------------------------------------------------------
// Backup & Restore
// ---------------------------------------------------------------------------
export function downloadFamilyBackupJSON(state: FamilyFinanceState): void {
  const payload = {
    app: 'Family Finance',
    exportedAt: new Date().toISOString(),
    currency: 'INR',
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `family-finance-backup-${getTodayDateStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function restoreFamilyBackupJSON(
  familyId: string,
  memberUids: string[],
  rawJson: string
): Promise<{ restoredCount: number }> {
  const uid = requireUid();
  const parsed = JSON.parse(rawJson);
  const data = parsed?.data as Partial<FamilyFinanceState> | undefined;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid Family Finance backup file.');
  }

  let restoredCount = 0;
  const writeCollection = async <T extends { id: string }>(
    sub: string,
    items: T[] | undefined,
    sanitize: (item: T) => Record<string, unknown>
  ) => {
    if (!Array.isArray(items) || items.length === 0) return;
    // Chunk into batches of 400
    for (let i = 0; i < items.length; i += 400) {
      const chunk = items.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        if (!item?.id) continue;
        const cleanId = String(item.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
        if (!cleanId) continue;
        batch.set(doc(db, 'families', familyId, sub, cleanId), {
          ...sanitize(item),
          id: cleanId,
          familyId,
          memberUids,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        restoredCount++;
      }
      await batch.commit();
    }
  };

  try {
    await writeCollection('incomes', data.incomes, (i) => ({
      title: clamp(i.title, 140),
      amountPaise: Math.max(1, safeInt(i.amountPaise)),
      category: clamp(i.category, 60),
      date: i.date,
      monthKey: getMonthKeyFromDate(i.date),
      receivedById: clamp(i.receivedById, 128),
      receivedByName: clamp(i.receivedByName, 100),
      paymentMethod: i.paymentMethod,
      accountId: clamp(i.accountId, 128),
      notes: clamp(i.notes, 500),
    }));

    await writeCollection('expenses', data.expenses, (e) => ({
      name: clamp(e.name, 140),
      amountPaise: Math.max(1, safeInt(e.amountPaise)),
      category: clamp(e.category, 60),
      subcategory: clamp(e.subcategory, 60),
      date: e.date,
      monthKey: getMonthKeyFromDate(e.date),
      paidById: clamp(e.paidById, 128),
      paidByName: clamp(e.paidByName, 100),
      paymentMethod: e.paymentMethod,
      accountId: clamp(e.accountId, 128),
      merchant: clamp(e.merchant, 120),
      description: clamp(e.description, 300),
      notes: clamp(e.notes, 500),
      receiptName: clamp(e.receiptName, 160),
      sourceType: e.sourceType || 'direct',
      sourceId: clamp(e.sourceId, 128),
    }));

    await writeCollection('bills', data.bills, (b) => ({
      name: clamp(b.name, 140),
      amountPaise: Math.max(1, safeInt(b.amountPaise)),
      category: clamp(b.category, 60),
      dueDate: b.dueDate,
      frequency: b.frequency,
      reminderDate: clamp(b.reminderDate, 10),
      reminderTime: clamp(b.reminderTime, 5),
      paidById: clamp(b.paidById, 128),
      paidByName: clamp(b.paidByName, 100),
      status: b.status || 'unpaid',
      paidDate: clamp(b.paidDate, 10),
      linkedExpenseId: clamp(b.linkedExpenseId, 128),
      notes: clamp(b.notes, 500),
    }));

    await writeCollection('familyNeeds', data.familyNeeds, (n) => ({
      name: clamp(n.name, 140),
      description: clamp(n.description, 400),
      category: clamp(n.category, 60),
      estimatedPaise: safeInt(n.estimatedPaise),
      priority: n.priority || 'Medium',
      addedById: clamp(n.addedById, 128),
      addedByName: clamp(n.addedByName, 100),
      plannedDate: n.plannedDate,
      reminderDate: clamp(n.reminderDate, 10),
      reminderTime: clamp(n.reminderTime, 5),
      notes: clamp(n.notes, 500),
      status: n.status || 'Pending',
    }));

    await writeCollection('reminders', data.reminders, (r) => ({
      title: clamp(r.title, 140),
      description: clamp(r.description, 400),
      category: clamp(r.category, 60),
      date: r.date,
      time: clamp(r.time, 5),
      assignedToId: clamp(r.assignedToId, 128),
      assignedToName: clamp(r.assignedToName, 100),
      priority: r.priority || 'Medium',
      repeatFrequency: r.repeatFrequency || 'Does not repeat',
      notifyOffset: r.notifyOffset || 'At time',
      relatedNeedId: clamp(r.relatedNeedId, 128),
      relatedBillId: clamp(r.relatedBillId, 128),
      status: r.status || 'pending',
    }));

    return { restoredCount };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${familyId}`);
  }
}
