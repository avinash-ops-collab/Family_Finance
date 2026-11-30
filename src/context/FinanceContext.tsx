import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase/config';
import { createDemoState } from '../firebase/demoData';
import * as fsService from '../firebase/firestoreService';
import type {
  Bill,
  CustomCategory,
  ExpensePaymentMethod,
  ExpenseTransaction,
  FamilyAccount,
  FamilyFinanceState,
  FamilyInvite,
  FamilyMember,
  FamilyNeed,
  FamilyNotification,
  FamilyRole,
  IncomeTransaction,
  MonthlyBudget,
  PlannedPurchase,
  Reminder,
  SavingsGoal,
  UserProfile,
} from '../types/finance';
import {
  getCurrentMonthKey,
  getMonthKeyFromDate,
  getNextBillDueDate,
  getNextReminderDate,
  getTodayDateStr,
} from '../utils/inr';
import {
  requestNativeOrWebNotificationPermission,
  syncNativeReminderNotifications,
} from '../utils/capacitorBridge';

const EMPTY_STATE: FamilyFinanceState = {
  family: null,
  members: [],
  accounts: [],
  incomes: [],
  expenses: [],
  transfers: [],
  customCategories: [],
  budgets: [],
  savingsGoals: [],
  savingsContributions: [],
  bills: [],
  plannedPurchases: [],
  familyNeeds: [],
  reminders: [],
  notifications: [],
  monthlyReports: [],
};

interface FinanceContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isDemoMode: boolean;
  state: FamilyFinanceState;
  currentMember: FamilyMember | null;
  currentRole: FamilyRole;
  canEditFinance: boolean;
  isOwner: boolean;
  selectedMonthKey: string;
  setSelectedMonthKey: (mk: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  notificationPermission: NotificationPermission | 'unsupported';
  requestNotificationPermission: () => Promise<void>;

  // Auth & Onboarding
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  createFamily: (params: {
    familyName: string;
    ownerName: string;
    monthlyBudgetPaise: number;
    dailyLimitPaise: number;
  }) => Promise<void>;
  joinFamilyByCode: (inviteCode: string, memberName: string, relation: string) => Promise<void>;

  // CRUD Actions (auto-route to Firestore or isolated Demo State)
  addIncome: (
    input: Omit<IncomeTransaction, 'id' | 'familyId' | 'monthKey' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<string>;
  updateIncome: (id: string, updates: Partial<IncomeTransaction>) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;

  addExpense: (
    input: Omit<
      ExpenseTransaction,
      'id' | 'familyId' | 'monthKey' | 'sourceType' | 'sourceId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<string>;
  updateExpense: (id: string, updates: Partial<ExpenseTransaction>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  addAccount: (input: { name: string; type: FamilyAccount['type']; openingBalancePaise: number }) => Promise<void>;
  addInternalTransfer: (input: {
    fromAccountId: string;
    toAccountId: string;
    amountPaise: number;
    date: string;
    notes: string;
  }) => Promise<void>;

  addCustomCategory: (input: { name: string; subcategories: string[]; color: string }) => Promise<void>;
  deleteCustomCategory: (categoryId: string) => Promise<void>;

  upsertMonthlyBudget: (
    budget: Omit<MonthlyBudget, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;

  addSavingsGoal: (
    input: Omit<SavingsGoal, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  contributeSavingsGoal: (params: {
    goal: SavingsGoal;
    amountPaise: number;
    date: string;
    isInternalTransfer: boolean;
    fromAccountId: string;
    notes: string;
  }) => Promise<void>;
  deleteSavingsGoal: (goalId: string) => Promise<void>;

  addBill: (
    input: Omit<Bill, 'id' | 'familyId' | 'status' | 'paidDate' | 'linkedExpenseId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateBill: (billId: string, updates: Partial<Bill>) => Promise<void>;
  payBill: (params: {
    bill: Bill;
    paidDate: string;
    createExpense: boolean;
    paymentMethod: ExpensePaymentMethod;
    accountId: string;
    paidById: string;
    paidByName: string;
  }) => Promise<void>;
  deleteBill: (billId: string) => Promise<void>;

  addPlannedPurchase: (
    input: Omit<
      PlannedPurchase,
      'id' | 'familyId' | 'actualPaise' | 'status' | 'linkedExpenseId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<void>;
  markPlannedPurchasePurchased: (params: {
    purchase: PlannedPurchase;
    actualPaise: number;
    purchaseDate: string;
    paymentMethod: ExpensePaymentMethod;
    accountId: string;
    category: string;
    paidById: string;
    paidByName: string;
  }) => Promise<void>;
  deletePlannedPurchase: (purchaseId: string) => Promise<void>;

  addFamilyNeed: (
    input: Omit<FamilyNeed, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateFamilyNeed: (needId: string, updates: Partial<FamilyNeed>) => Promise<void>;
  deleteFamilyNeed: (needId: string) => Promise<void>;

  addReminder: (
    input: Omit<Reminder, 'id' | 'familyId' | 'memberUids' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateReminder: (reminderId: string, updates: Partial<Reminder>) => Promise<void>;
  completeReminder: (rem: Reminder) => Promise<void>;
  deleteReminder: (reminderId: string) => Promise<void>;

  markNotificationRead: (notificationId: string) => Promise<void>;
  addNotification: (input: { id?: string; title: string; body: string; type: FamilyNotification['type'] }) => Promise<void>;

  createInvite: (invitedEmail: string, role: 'adult' | 'viewer') => Promise<FamilyInvite>;
  addDependentMember: (input: {
    name: string;
    relation: string;
    role: 'adult' | 'viewer';
    avatarColor: string;
    monthlyAllowancePaise: number;
  }) => Promise<void>;
  updateMember: (memberId: string, updates: Partial<FamilyMember>) => Promise<void>;
  removeMember: (member: FamilyMember) => Promise<void>;
  updateFamilySettings: (updates: {
    name?: string;
    timezone?: string;
    dailyLimitPaise?: number;
    monthlyBudgetPaise?: number;
  }) => Promise<void>;
  closeMonthlyReport: (monthKey: string, snapshot: {
    totalIncomePaise: number;
    totalExpensePaise: number;
    netSavingsPaise: number;
    budgetPaise: number;
    topCategory: string;
    transactionCount: number;
  }) => Promise<void>;
  restoreBackup: (rawJson: string) => Promise<number>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [liveState, setLiveState] = useState<FamilyFinanceState>(EMPTY_STATE);
  const [demoState, setDemoState] = useState<FamilyFinanceState>(() => createDemoState());
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => getCurrentMonthKey('Asia/Kolkata'));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem('ff_theme') === 'dark' ? 'dark' : 'light';
    }
    return 'light';
  });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const toastTimerRef = useRef<number | null>(null);
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('ff_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (!isDemoMode && firebaseUser) {
      void fsService.updateUserPreferences(firebaseUser.uid, { theme: next });
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        try {
          const prof = await fsService.ensureUserProfile({
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
          });
          setUserProfile(prof);
          if (prof.theme) setTheme(prof.theme);
          setIsDemoMode(false);
        } catch (err) {
          console.error(err);
        }
      } else {
        setUserProfile(null);
        setLiveState(EMPTY_STATE);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to active family in Firestore ONLY when authenticated & verified
  useEffect(() => {
    if (isDemoMode || !authReady || !firebaseUser?.emailVerified || !userProfile?.activeFamilyId) {
      setLiveState(EMPTY_STATE);
      return;
    }
    const unsub = fsService.subscribeToFamilyFinance(userProfile.activeFamilyId, firebaseUser.uid, setLiveState);
    return () => unsub();
  }, [isDemoMode, authReady, firebaseUser, userProfile?.activeFamilyId]);

  const state = isDemoMode ? demoState : liveState;

  // Owner automatic memberUids sync when a new member joins
  const lastSyncedCountRef = useRef<number>(0);
  useEffect(() => {
    if (isDemoMode || !state.family || !firebaseUser) return;
    if (state.family.ownerId !== firebaseUser.uid) return;
    const uidCount = state.family.memberUids.length;
    if (uidCount > 1 && uidCount !== lastSyncedCountRef.current) {
      lastSyncedCountRef.current = uidCount;
      void fsService.syncMemberUidsAcrossFamily(state.family.id, state.family.memberUids);
    }
  }, [isDemoMode, state.family, firebaseUser]);

  const currentMember = useMemo(() => {
    if (isDemoMode) return state.members[0] ?? null;
    if (!firebaseUser) return null;
    return state.members.find((m) => m.uid === firebaseUser.uid) ?? null;
  }, [isDemoMode, state.members, firebaseUser]);

  const currentRole: FamilyRole = currentMember?.role ?? 'owner';
  const isOwner = currentRole === 'owner';
  const canEditFinance = currentRole === 'owner' || currentRole === 'adult';

  // Reminder due check (runs every 60s when app is open + on state load)
  const triggeredRemindersRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!state.family) return;
    const checkDue = () => {
      const today = getTodayDateStr(state.family?.timezone);
      for (const rem of state.reminders) {
        if (rem.status !== 'pending') continue;
        if (rem.date === today && !triggeredRemindersRef.current.has(rem.id)) {
          triggeredRemindersRef.current.add(rem.id);
          if (notificationPermission === 'granted' && 'Notification' in window) {
            try {
              new Notification(`Family Finance: ${rem.title}`, {
                body: `${rem.category} · ${rem.time || 'Today'} (${rem.assignedToName})`,
                icon: '/pwa-192x192.png',
              });
            } catch {
              // Ignore in restricted iframe
            }
          }
        }
      }
    };
    checkDue();
    void syncNativeReminderNotifications(state.reminders);
    const timer = window.setInterval(checkDue, 60000);
    return () => window.clearInterval(timer);
  }, [state.family, state.reminders, notificationPermission]);

  const requestNotificationPermission = async () => {
    const perm = await requestNativeOrWebNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      await syncNativeReminderNotifications(state.reminders);
      showToast('Reminder notifications enabled!', 'success');
    } else if (perm === 'unsupported') {
      showToast('Browser notifications are not supported on this device.', 'info');
    } else {
      showToast('Notification permission was not granted.', 'info');
    }
  };

  // Auth handlers
  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (!cred.user.emailVerified) {
      await sendEmailVerification(cred.user);
      showToast('Verification email sent. Please verify your email and sign in again.', 'info');
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await sendEmailVerification(cred.user);
    showToast('Account created! Please check your inbox to verify your email.', 'info');
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
    showToast('Password reset link sent to your email.', 'success');
  };

  const logout = async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      return;
    }
    await signOut(auth);
    setUserProfile(null);
    setLiveState(EMPTY_STATE);
  };

  const enterDemoMode = () => {
    setDemoState(createDemoState());
    setIsDemoMode(true);
    showToast('Entered isolated Demo Mode. Sample records are stored locally only.', 'info');
  };

  const exitDemoMode = () => {
    setIsDemoMode(false);
  };

  const createFamily = async (params: {
    familyName: string;
    ownerName: string;
    monthlyBudgetPaise: number;
    dailyLimitPaise: number;
  }) => {
    const familyId = await fsService.createFamilyWithOwner(params);
    setUserProfile((prev) => (prev ? { ...prev, activeFamilyId: familyId } : prev));
    showToast(`Family "${params.familyName}" created!`, 'success');
  };

  const joinFamilyByCode = async (inviteCode: string, memberName: string, relation: string) => {
    const invite = await fsService.lookupFamilyInvite(inviteCode);
    if (!invite || invite.status !== 'pending') {
      throw new Error('Invite code is invalid, expired, or already used.');
    }
    const familyId = await fsService.acceptFamilyInviteAtomic({ invite, memberName, relation });
    setUserProfile((prev) => (prev ? { ...prev, activeFamilyId: familyId } : prev));
    showToast(`Joined "${invite.familyName}"!`, 'success');
  };

  const famId = state.family?.id ?? '';
  const memberUids = state.family?.memberUids ?? [];

  // Unified CRUD actions
  const actions: FinanceContextValue = {
    authReady,
    firebaseUser,
    userProfile,
    isDemoMode,
    state,
    currentMember,
    currentRole,
    canEditFinance,
    isOwner,
    selectedMonthKey,
    setSelectedMonthKey,
    theme,
    toggleTheme,
    toast,
    showToast,
    notificationPermission,
    requestNotificationPermission,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    logout,
    enterDemoMode,
    exitDemoMode,
    createFamily,
    joinFamilyByCode,

    addIncome: async (input) => {
      if (isDemoMode) {
        const id = fsService.newId('inc');
        const item: IncomeTransaction = {
          ...input,
          id,
          familyId: famId,
          monthKey: getMonthKeyFromDate(input.date),
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, incomes: [item, ...p.incomes] }));
        return id;
      }
      return fsService.addIncome(famId, memberUids, input);
    },
    updateIncome: async (id, updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({
          ...p,
          incomes: p.incomes.map((i) =>
            i.id === id ? { ...i, ...updates, monthKey: updates.date ? getMonthKeyFromDate(updates.date) : i.monthKey } : i
          ),
        }));
        return;
      }
      await fsService.updateIncome(famId, id, updates);
    },
    deleteIncome: async (id) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, incomes: p.incomes.filter((i) => i.id !== id) }));
        return;
      }
      await fsService.deleteIncome(famId, id);
    },

    addExpense: async (input) => {
      if (isDemoMode) {
        const id = fsService.newId('exp');
        const item: ExpenseTransaction = {
          ...input,
          id,
          familyId: famId,
          monthKey: getMonthKeyFromDate(input.date),
          sourceType: 'direct',
          sourceId: '',
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, expenses: [item, ...p.expenses] }));
        return id;
      }
      return fsService.addExpense(famId, memberUids, input);
    },
    updateExpense: async (id, updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({
          ...p,
          expenses: p.expenses.map((e) =>
            e.id === id ? { ...e, ...updates, monthKey: updates.date ? getMonthKeyFromDate(updates.date) : e.monthKey } : e
          ),
        }));
        return;
      }
      await fsService.updateExpense(famId, id, updates);
    },
    deleteExpense: async (id) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, expenses: p.expenses.filter((e) => e.id !== id) }));
        return;
      }
      await fsService.deleteExpense(famId, id);
    },

    addAccount: async (input) => {
      if (isDemoMode) {
        const acc: FamilyAccount = {
          ...input,
          id: fsService.newId('acc'),
          familyId: famId,
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, accounts: [...p.accounts, acc] }));
        return;
      }
      await fsService.addFamilyAccount({ familyId: famId, memberUids, ...input });
    },
    addInternalTransfer: async (input) => {
      if (isDemoMode) {
        setDemoState((p) => ({
          ...p,
          transfers: [
            { ...input, id: fsService.newId('tr'), familyId: famId, memberUids, createdBy: 'demo_owner' },
            ...p.transfers,
          ],
        }));
        return;
      }
      await fsService.addInternalTransfer({ familyId: famId, memberUids, ...input });
    },

    addCustomCategory: async (input) => {
      if (isDemoMode) {
        const cat: CustomCategory = {
          ...input,
          id: fsService.newId('cat'),
          familyId: famId,
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, customCategories: [...p.customCategories, cat] }));
        return;
      }
      await fsService.addCustomCategory(famId, memberUids, input);
    },
    deleteCustomCategory: async (categoryId) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, customCategories: p.customCategories.filter((c) => c.id !== categoryId) }));
        return;
      }
      await fsService.deleteCustomCategory(famId, categoryId);
    },

    upsertMonthlyBudget: async (budget) => {
      if (isDemoMode) {
        setDemoState((p) => {
          const exists = p.budgets.some((b) => b.monthKey === budget.monthKey);
          const full: MonthlyBudget = {
            ...budget,
            id: budget.monthKey,
            familyId: famId,
            memberUids,
            createdBy: 'demo_owner',
          };
          return {
            ...p,
            budgets: exists ? p.budgets.map((b) => (b.monthKey === budget.monthKey ? full : b)) : [...p.budgets, full],
          };
        });
        return;
      }
      const exists = state.budgets.some((b) => b.monthKey === budget.monthKey);
      await fsService.upsertMonthlyBudget(famId, memberUids, budget, exists);
    },

    addSavingsGoal: async (input) => {
      if (isDemoMode) {
        const goal: SavingsGoal = {
          ...input,
          id: fsService.newId('goal'),
          familyId: famId,
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, savingsGoals: [...p.savingsGoals, goal] }));
        return;
      }
      await fsService.addSavingsGoal(famId, memberUids, input);
    },
    contributeSavingsGoal: async (params) => {
      if (isDemoMode) {
        const nextAmount = params.goal.currentAmountPaise + params.amountPaise;
        setDemoState((p) => ({
          ...p,
          savingsContributions: [
            {
              id: fsService.newId('sc'),
              familyId: famId,
              goalId: params.goal.id,
              amountPaise: params.amountPaise,
              date: params.date,
              isInternalTransfer: params.isInternalTransfer,
              fromAccountId: params.fromAccountId,
              notes: params.notes,
              memberUids,
              createdBy: 'demo_owner',
            },
            ...p.savingsContributions,
          ],
          savingsGoals: p.savingsGoals.map((g) =>
            g.id === params.goal.id
              ? { ...g, currentAmountPaise: nextAmount, status: nextAmount >= g.targetAmountPaise ? 'completed' : 'active' }
              : g
          ),
        }));
        return;
      }
      await fsService.addSavingsContributionAtomic({ familyId: famId, memberUids, ...params });
    },
    deleteSavingsGoal: async (goalId) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, savingsGoals: p.savingsGoals.filter((g) => g.id !== goalId) }));
        return;
      }
      await fsService.deleteSavingsGoal(famId, goalId);
    },

    addBill: async (input) => {
      if (isDemoMode) {
        const bill: Bill = {
          ...input,
          id: fsService.newId('bill'),
          familyId: famId,
          status: 'unpaid',
          paidDate: '',
          linkedExpenseId: '',
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, bills: [...p.bills, bill] }));
        return;
      }
      await fsService.addBill(famId, memberUids, input);
    },
    updateBill: async (billId, updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, bills: p.bills.map((b) => (b.id === billId ? { ...b, ...updates } : b)) }));
        return;
      }
      await fsService.updateBill(famId, billId, updates);
    },
    payBill: async (params) => {
      if (params.bill.status === 'paid') return;
      if (isDemoMode) {
        const expId = params.createExpense ? `exp_bill_${params.bill.id}_${params.bill.dueDate}` : '';
        const nextDue = getNextBillDueDate(params.bill.dueDate, params.bill.frequency);
        setDemoState((p) => {
          const nextExpenses =
            params.createExpense && !p.expenses.some((e) => e.id === expId)
              ? [
                  {
                    id: expId,
                    familyId: famId,
                    name: params.bill.name,
                    amountPaise: params.bill.amountPaise,
                    category: params.bill.category,
                    subcategory: 'Bill Payment',
                    date: params.paidDate,
                    monthKey: getMonthKeyFromDate(params.paidDate),
                    paidById: params.paidById,
                    paidByName: params.paidByName,
                    paymentMethod: params.paymentMethod,
                    accountId: params.accountId,
                    merchant: params.bill.name,
                    description: `Bill payment (${params.bill.frequency})`,
                    notes: params.bill.notes,
                    receiptName: '',
                    sourceType: 'bill' as const,
                    sourceId: params.bill.id,
                    memberUids,
                    createdBy: 'demo_owner',
                  },
                  ...p.expenses,
                ]
              : p.expenses;
          const updatedBills = p.bills.map((b) =>
            b.id === params.bill.id ? { ...b, status: 'paid' as const, paidDate: params.paidDate, linkedExpenseId: expId } : b
          );
          if (nextDue) {
            updatedBills.push({
              ...params.bill,
              id: `bill_rec_${params.bill.id}_${nextDue}`,
              dueDate: nextDue,
              status: 'unpaid',
              paidDate: '',
              linkedExpenseId: '',
            });
          }
          return { ...p, expenses: nextExpenses, bills: updatedBills };
        });
        return;
      }
      await fsService.payBillAtomic({ familyId: famId, memberUids, ...params });
    },
    deleteBill: async (billId) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, bills: p.bills.filter((b) => b.id !== billId) }));
        return;
      }
      await fsService.deleteBill(famId, billId);
    },

    addPlannedPurchase: async (input) => {
      if (isDemoMode) {
        const pp: PlannedPurchase = {
          ...input,
          id: fsService.newId('pp'),
          familyId: famId,
          actualPaise: 0,
          status: 'planned',
          linkedExpenseId: '',
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, plannedPurchases: [...p.plannedPurchases, pp] }));
        return;
      }
      await fsService.addPlannedPurchase(famId, memberUids, input);
    },
    markPlannedPurchasePurchased: async (params) => {
      if (params.purchase.status !== 'planned') return;
      if (isDemoMode) {
        const expId = `exp_pp_${params.purchase.id}`;
        setDemoState((p) => {
          if (p.expenses.some((e) => e.id === expId)) return p;
          return {
            ...p,
            expenses: [
              {
                id: expId,
                familyId: famId,
                name: params.purchase.name,
                amountPaise: params.actualPaise,
                category: params.category,
                subcategory: 'Planned Purchase',
                date: params.purchaseDate,
                monthKey: getMonthKeyFromDate(params.purchaseDate),
                paidById: params.paidById,
                paidByName: params.paidByName,
                paymentMethod: params.paymentMethod,
                accountId: params.accountId,
                merchant: '',
                description: `Completed planned purchase`,
                notes: params.purchase.notes,
                receiptName: '',
                sourceType: 'planned_purchase',
                sourceId: params.purchase.id,
                memberUids,
                createdBy: 'demo_owner',
              },
              ...p.expenses,
            ],
            plannedPurchases: p.plannedPurchases.map((pp) =>
              pp.id === params.purchase.id
                ? { ...pp, status: 'purchased', actualPaise: params.actualPaise, category: params.category, linkedExpenseId: expId }
                : pp
            ),
          };
        });
        return;
      }
      await fsService.markPlannedPurchasePurchasedAtomic({ familyId: famId, memberUids, ...params });
    },
    deletePlannedPurchase: async (purchaseId) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, plannedPurchases: p.plannedPurchases.filter((pp) => pp.id !== purchaseId) }));
        return;
      }
      await fsService.deletePlannedPurchase(famId, purchaseId);
    },

    addFamilyNeed: async (input) => {
      if (isDemoMode) {
        const need: FamilyNeed = { ...input, id: fsService.newId('need'), familyId: famId, memberUids, createdBy: 'demo_owner' };
        setDemoState((p) => ({ ...p, familyNeeds: [need, ...p.familyNeeds] }));
        return;
      }
      await fsService.addFamilyNeed(famId, memberUids, input);
    },
    updateFamilyNeed: async (needId, updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, familyNeeds: p.familyNeeds.map((n) => (n.id === needId ? { ...n, ...updates } : n)) }));
        return;
      }
      await fsService.updateFamilyNeed(famId, needId, updates);
    },
    deleteFamilyNeed: async (needId) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, familyNeeds: p.familyNeeds.filter((n) => n.id !== needId) }));
        return;
      }
      await fsService.deleteFamilyNeed(famId, needId);
    },

    addReminder: async (input) => {
      if (isDemoMode) {
        const rem: Reminder = { ...input, id: fsService.newId('rem'), familyId: famId, memberUids, createdBy: 'demo_owner' };
        setDemoState((p) => ({ ...p, reminders: [rem, ...p.reminders] }));
        return;
      }
      await fsService.addReminder(famId, memberUids, input);
    },
    updateReminder: async (reminderId, updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, reminders: p.reminders.map((r) => (r.id === reminderId ? { ...r, ...updates } : r)) }));
        return;
      }
      await fsService.updateReminder(famId, reminderId, updates);
    },
    completeReminder: async (rem) => {
      if (isDemoMode) {
        const nextDate = getNextReminderDate(rem.date, rem.repeatFrequency);
        setDemoState((p) => {
          const updated = p.reminders.map((r) => (r.id === rem.id ? { ...r, status: 'completed' as const } : r));
          if (nextDate) {
            updated.push({ ...rem, id: `rem_rec_${rem.id}_${nextDate}`, date: nextDate, status: 'pending' });
          }
          return { ...p, reminders: updated };
        });
        return;
      }
      await fsService.completeReminderAtomic(famId, memberUids, rem);
    },
    deleteReminder: async (reminderId) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, reminders: p.reminders.filter((r) => r.id !== reminderId) }));
        return;
      }
      await fsService.deleteReminder(famId, reminderId);
    },

    markNotificationRead: async (notificationId) => {
      if (isDemoMode) {
        setDemoState((p) => ({
          ...p,
          notifications: p.notifications.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n)),
        }));
        return;
      }
      await fsService.markNotificationRead(famId, notificationId);
    },
    addNotification: async (input) => {
      if (isDemoMode) {
        setDemoState((p) => ({
          ...p,
          notifications: [
            {
              id: input.id || fsService.newId('notif'),
              familyId: famId,
              title: input.title,
              body: input.body,
              type: input.type,
              isRead: false,
              triggerDate: getTodayDateStr(),
              memberUids,
              createdBy: 'demo_owner',
            },
            ...p.notifications,
          ],
        }));
        return;
      }
      await fsService.addFamilyNotification(famId, memberUids, input);
    },

    createInvite: async (invitedEmail, role) => {
      if (isDemoMode) {
        return {
          inviteCode: `DEMO_${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          familyId: famId,
          familyName: state.family?.name || 'Demo Family',
          invitedEmail,
          role,
          status: 'pending',
          createdBy: 'demo_owner',
          acceptedBy: '',
        };
      }
      return fsService.createFamilyInvite({
        familyId: famId,
        familyName: state.family?.name || 'Family',
        invitedEmail,
        role,
      });
    },
    addDependentMember: async (input) => {
      if (isDemoMode) {
        const mem: FamilyMember = {
          id: fsService.newId('mem'),
          familyId: famId,
          uid: '',
          ...input,
          status: 'active',
          inviteCode: '',
          memberUids,
          createdBy: 'demo_owner',
        };
        setDemoState((p) => ({ ...p, members: [...p.members, mem] }));
        return;
      }
      await fsService.addDependentMember({ familyId: famId, memberUids, ...input });
    },
    updateMember: async (memberId, updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, members: p.members.map((m) => (m.id === memberId ? { ...m, ...updates } : m)) }));
        return;
      }
      await fsService.updateFamilyMember(famId, memberId, updates);
    },
    removeMember: async (member) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, members: p.members.filter((m) => m.id !== member.id) }));
        return;
      }
      await fsService.removeFamilyMember(famId, member, memberUids);
    },
    updateFamilySettings: async (updates) => {
      if (isDemoMode) {
        setDemoState((p) => ({ ...p, family: p.family ? { ...p.family, ...updates } : null }));
        return;
      }
      await fsService.updateFamilySettings(famId, updates);
    },
    closeMonthlyReport: async (monthKey, snapshot) => {
      if (isDemoMode) {
        setDemoState((p) => ({
          ...p,
          monthlyReports: [
            ...p.monthlyReports.filter((r) => r.monthKey !== monthKey),
            {
              id: monthKey,
              familyId: famId,
              monthKey,
              ...snapshot,
              isClosed: true,
              memberUids,
              createdBy: 'demo_owner',
            },
          ],
        }));
        return;
      }
      const exists = state.monthlyReports.some((r) => r.monthKey === monthKey);
      await fsService.saveMonthlyReportSnapshot(famId, memberUids, { monthKey, ...snapshot, isClosed: true }, exists);
    },
    restoreBackup: async (rawJson) => {
      if (isDemoMode) {
        const parsed = JSON.parse(rawJson);
        if (!parsed?.data) throw new Error('Invalid backup file');
        setDemoState((p) => ({ ...p, ...parsed.data, family: p.family }));
        return 1;
      }
      const res = await fsService.restoreFamilyBackupJSON(famId, memberUids, rawJson);
      return res.restoredCount;
    },
  };

  return <FinanceContext.Provider value={actions}>{children}</FinanceContext.Provider>;
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
