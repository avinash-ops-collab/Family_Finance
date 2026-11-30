export type FamilyRole = 'owner' | 'adult' | 'viewer';

export type NavTab =
  | 'dashboard'
  | 'calendar'
  | 'add-expense'
  | 'add-income'
  | 'transactions'
  | 'needs'
  | 'planned-purchases'
  | 'reminders'
  | 'bills'
  | 'budget'
  | 'savings'
  | 'reports'
  | 'members'
  | 'settings'
  | 'daily';

export type IncomePaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | 'Other';
export type ExpensePaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Bank Transfer'
  | 'Net Banking'
  | 'Other';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Urgent';
export type BillFrequency = 'One-time' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Half-yearly' | 'Yearly';
export type RepeatFrequency = 'Does not repeat' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly' | 'Custom';
export type NotifyOffset = 'At time' | '15m before' | '1h before' | '1d before' | '3d before' | 'Custom';
export type NeedStatus = 'Pending' | 'Purchased' | 'Completed' | 'Cancelled';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  activeFamilyId: string;
  theme: 'light' | 'dark';
  dailyLimitNotify: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyInvite {
  inviteCode: string;
  familyId: string;
  familyName: string;
  invitedEmail: string;
  role: 'adult' | 'viewer';
  status: 'pending' | 'accepted' | 'revoked';
  createdBy: string;
  acceptedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Family {
  id: string;
  name: string;
  ownerId: string;
  currency: 'INR';
  timezone: string;
  dailyLimitPaise: number;
  monthlyBudgetPaise: number;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyMember {
  id: string;
  familyId: string;
  uid: string;
  name: string;
  relation: string;
  role: FamilyRole;
  avatarColor: string;
  monthlyAllowancePaise: number;
  status: 'active' | 'removed';
  inviteCode: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyAccount {
  id: string;
  familyId: string;
  name: string;
  type: 'cash' | 'bank' | 'upi' | 'savings' | 'other';
  openingBalancePaise: number;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IncomeTransaction {
  id: string;
  familyId: string;
  title: string;
  amountPaise: number;
  category: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  receivedById: string;
  receivedByName: string;
  paymentMethod: IncomePaymentMethod;
  accountId: string;
  notes: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseTransaction {
  id: string;
  familyId: string;
  name: string;
  amountPaise: number;
  category: string;
  subcategory: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  paidById: string;
  paidByName: string;
  paymentMethod: ExpensePaymentMethod;
  accountId: string;
  merchant: string;
  description: string;
  notes: string;
  receiptName: string;
  sourceType: 'direct' | 'planned_purchase' | 'bill';
  sourceId: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InternalTransfer {
  id: string;
  familyId: string;
  fromAccountId: string;
  toAccountId: string;
  amountPaise: number;
  date: string;
  notes: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomCategory {
  id: string;
  familyId: string;
  name: string;
  subcategories: string[];
  color: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonthlyBudget {
  id: string; // monthKey e.g. 2026-11
  familyId: string;
  monthKey: string;
  totalBudgetPaise: number;
  dailyLimitPaise: number;
  categoryLimits: Record<string, number>;
  memberLimits: Record<string, number>;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavingsGoal {
  id: string;
  familyId: string;
  name: string;
  category: string;
  targetAmountPaise: number;
  currentAmountPaise: number;
  startDate: string;
  targetDate: string;
  notes: string;
  status: 'active' | 'completed' | 'archived';
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavingsContribution {
  id: string;
  familyId: string;
  goalId: string;
  amountPaise: number;
  date: string;
  isInternalTransfer: boolean;
  fromAccountId: string;
  notes: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Bill {
  id: string;
  familyId: string;
  name: string;
  amountPaise: number;
  category: string;
  dueDate: string;
  frequency: BillFrequency;
  reminderDate: string;
  reminderTime: string;
  paidById: string;
  paidByName: string;
  status: 'unpaid' | 'paid';
  paidDate: string;
  linkedExpenseId: string;
  notes: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlannedPurchase {
  id: string;
  familyId: string;
  name: string;
  category: string;
  estimatedPaise: number;
  actualPaise: number;
  plannedDate: string;
  priority: PriorityLevel;
  memberId: string;
  memberName: string;
  status: 'planned' | 'purchased' | 'cancelled';
  linkedExpenseId: string;
  notes: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyNeed {
  id: string;
  familyId: string;
  name: string;
  description: string;
  category: string;
  estimatedPaise: number;
  priority: PriorityLevel;
  addedById: string;
  addedByName: string;
  plannedDate: string;
  reminderDate: string;
  reminderTime: string;
  notes: string;
  status: NeedStatus;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reminder {
  id: string;
  familyId: string;
  title: string;
  description: string;
  category: string;
  date: string;
  time: string;
  assignedToId: string;
  assignedToName: string;
  priority: PriorityLevel;
  repeatFrequency: RepeatFrequency;
  notifyOffset: NotifyOffset;
  relatedNeedId: string;
  relatedBillId: string;
  status: 'pending' | 'completed' | 'snoozed';
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyNotification {
  id: string;
  familyId: string;
  title: string;
  body: string;
  type: 'reminder' | 'bill' | 'budget' | 'month_end' | 'system';
  isRead: boolean;
  triggerDate: string;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonthlyReportSnapshot {
  id: string;
  familyId: string;
  monthKey: string;
  totalIncomePaise: number;
  totalExpensePaise: number;
  netSavingsPaise: number;
  budgetPaise: number;
  topCategory: string;
  transactionCount: number;
  isClosed: boolean;
  memberUids: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyFinanceState {
  family: Family | null;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  transfers: InternalTransfer[];
  customCategories: CustomCategory[];
  budgets: MonthlyBudget[];
  savingsGoals: SavingsGoal[];
  savingsContributions: SavingsContribution[];
  bills: Bill[];
  plannedPurchases: PlannedPurchase[];
  familyNeeds: FamilyNeed[];
  reminders: Reminder[];
  notifications: FamilyNotification[];
  monthlyReports: MonthlyReportSnapshot[];
}
