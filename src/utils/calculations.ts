import { DEFAULT_EXPENSE_CATEGORIES } from '../constants/categories';
import type {
  Bill,
  ExpenseTransaction,
  FamilyAccount,
  FamilyFinanceState,
  FamilyMember,
  FamilyNeed,
  IncomeTransaction,
  MonthlyBudget,
  PlannedPurchase,
  Reminder,
} from '../types/finance';
import {
  addDaysToDateStr,
  formatINR,
  getDaysInMonth,
  getLastNMonthKeys,
  getPreviousMonthKey,
  getTodayDateStr,
} from './inr';

export interface MonthlySummary {
  monthKey: string;
  totalIncomePaise: number;
  totalExpensePaise: number;
  netSavingsPaise: number;
  savingsPercentage: number;
  monthlyBudgetPaise: number;
  budgetRemainingPaise: number;
  budgetUtilizationPct: number;
  dailyLimitPaise: number;
  availableBalancePaise: number;
  upcomingRemindersCount: number;
  pendingNeedsCount: number;
  pendingNeedsEstimatedPaise: number;
  plannedPurchasesCount: number;
  plannedPurchaseAmountPaise: number;
  upcomingBillsCount: number;
  upcomingBillsAmountPaise: number;
  transactionCount: number;
  averageDailyExpensePaise: number;
  highestExpense: ExpenseTransaction | null;
  highestSpendingDay: { date: string; amountPaise: number } | null;
  highestExpenseCategory: { category: string; amountPaise: number } | null;
  lowestExpenseCategory: { category: string; amountPaise: number } | null;
  prevMonthIncomePaise: number;
  prevMonthExpensePaise: number;
  prevMonthSavingsPaise: number;
  categoryBreakdown: { category: string; amountPaise: number; pct: number; color: string }[];
  memberBreakdown: { memberId: string; name: string; amountPaise: number }[];
  paymentMethodBreakdown: { method: string; amountPaise: number }[];
  dailySpendingSeries: { day: string; date: string; expenseRupees: number; incomeRupees: number; expensePaise: number; incomePaise: number }[];
  sixMonthTrend: { monthKey: string; label: string; incomeRupees: number; expenseRupees: number; savingsRupees: number; incomePaise: number; expensePaise: number; savingsPaise: number }[];
  accountBalances: { account: FamilyAccount; balancePaise: number }[];
  insights: string[];
}

export function getCategoryColor(category: string, state: FamilyFinanceState): string {
  const custom = state.customCategories.find((c) => c.name.toLowerCase() === category.toLowerCase());
  if (custom?.color) return custom.color;
  const def = DEFAULT_EXPENSE_CATEGORIES.find((c) => c.name.toLowerCase() === category.toLowerCase());
  return def?.color ?? '#64748B';
}

export function getEffectiveBudget(state: FamilyFinanceState, monthKey: string): MonthlyBudget | null {
  const exact = state.budgets.find((b) => b.monthKey === monthKey);
  if (exact) return exact;
  if (!state.family) return null;
  return {
    id: monthKey,
    familyId: state.family.id,
    monthKey,
    totalBudgetPaise: state.family.monthlyBudgetPaise ?? 0,
    dailyLimitPaise: state.family.dailyLimitPaise ?? 0,
    categoryLimits: {},
    memberLimits: {},
    memberUids: state.family.memberUids,
    createdBy: state.family.ownerId,
  };
}

export function computeAccountBalances(state: FamilyFinanceState): { account: FamilyAccount; balancePaise: number }[] {
  return state.accounts.map((acc) => {
    let bal = acc.openingBalancePaise;
    for (const inc of state.incomes) {
      if (inc.accountId === acc.id) bal += inc.amountPaise;
    }
    for (const exp of state.expenses) {
      if (exp.accountId === acc.id) bal -= exp.amountPaise;
    }
    for (const tr of state.transfers) {
      if (tr.fromAccountId === acc.id) bal -= tr.amountPaise;
      if (tr.toAccountId === acc.id) bal += tr.amountPaise;
    }
    for (const sc of state.savingsContributions) {
      if (sc.isInternalTransfer && sc.fromAccountId === acc.id) {
        bal -= sc.amountPaise;
      }
    }
    return { account: acc, balancePaise: bal };
  });
}

export function computeMonthlySummary(state: FamilyFinanceState, monthKey: string): MonthlySummary {
  const today = getTodayDateStr(state.family?.timezone);
  const monthIncomes = state.incomes.filter((i) => i.monthKey === monthKey);
  const monthExpenses = state.expenses.filter((e) => e.monthKey === monthKey);
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const prevIncomes = state.incomes.filter((i) => i.monthKey === prevMonthKey);
  const prevExpenses = state.expenses.filter((e) => e.monthKey === prevMonthKey);

  const totalIncomePaise = monthIncomes.reduce((s, i) => s + i.amountPaise, 0);
  const totalExpensePaise = monthExpenses.reduce((s, e) => s + e.amountPaise, 0);
  const netSavingsPaise = totalIncomePaise - totalExpensePaise;
  const savingsPercentage = totalIncomePaise > 0 ? (netSavingsPaise / totalIncomePaise) * 100 : 0;

  const prevMonthIncomePaise = prevIncomes.reduce((s, i) => s + i.amountPaise, 0);
  const prevMonthExpensePaise = prevExpenses.reduce((s, e) => s + e.amountPaise, 0);
  const prevMonthSavingsPaise = prevMonthIncomePaise - prevMonthExpensePaise;

  const budget = getEffectiveBudget(state, monthKey);
  const monthlyBudgetPaise = budget?.totalBudgetPaise ?? 0;
  const dailyLimitPaise = budget?.dailyLimitPaise ?? state.family?.dailyLimitPaise ?? 0;
  const budgetRemainingPaise = monthlyBudgetPaise - totalExpensePaise;
  const budgetUtilizationPct = monthlyBudgetPaise > 0 ? (totalExpensePaise / monthlyBudgetPaise) * 100 : 0;

  const accountBalances = computeAccountBalances(state);
  const availableBalancePaise =
    accountBalances.length > 0
      ? accountBalances.reduce((s, a) => s + a.balancePaise, 0)
      : state.incomes.reduce((s, i) => s + i.amountPaise, 0) - state.expenses.reduce((s, e) => s + e.amountPaise, 0);

  const upcomingReminders = state.reminders.filter((r) => r.status !== 'completed' && r.date >= today);
  const pendingNeeds = state.familyNeeds.filter((n) => n.status === 'Pending');
  const plannedPurchases = state.plannedPurchases.filter((p) => p.status === 'planned');
  const unpaidBills = state.bills.filter((b) => b.status === 'unpaid');

  // Category aggregation
  const catMap = new Map<string, number>();
  const memberMap = new Map<string, { name: string; amountPaise: number }>();
  const methodMap = new Map<string, number>();
  const dayExpenseMap = new Map<string, number>();
  const dayIncomeMap = new Map<string, number>();

  for (const inc of monthIncomes) {
    dayIncomeMap.set(inc.date, (dayIncomeMap.get(inc.date) ?? 0) + inc.amountPaise);
  }

  let highestExpense: ExpenseTransaction | null = null;
  for (const exp of monthExpenses) {
    catMap.set(exp.category, (catMap.get(exp.category) ?? 0) + exp.amountPaise);
    const existingMember = memberMap.get(exp.paidById) ?? { name: exp.paidByName, amountPaise: 0 };
    existingMember.amountPaise += exp.amountPaise;
    memberMap.set(exp.paidById, existingMember);
    methodMap.set(exp.paymentMethod, (methodMap.get(exp.paymentMethod) ?? 0) + exp.amountPaise);
    dayExpenseMap.set(exp.date, (dayExpenseMap.get(exp.date) ?? 0) + exp.amountPaise);
    if (!highestExpense || exp.amountPaise > highestExpense.amountPaise) {
      highestExpense = exp;
    }
  }

  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, amountPaise]) => ({
      category,
      amountPaise,
      pct: totalExpensePaise > 0 ? (amountPaise / totalExpensePaise) * 100 : 0,
      color: getCategoryColor(category, state),
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const memberBreakdown = Array.from(memberMap.entries())
    .map(([memberId, val]) => ({ memberId, ...val }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const paymentMethodBreakdown = Array.from(methodMap.entries())
    .map(([method, amountPaise]) => ({ method, amountPaise }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  let highestSpendingDay: { date: string; amountPaise: number } | null = null;
  for (const [date, amountPaise] of dayExpenseMap.entries()) {
    if (!highestSpendingDay || amountPaise > highestSpendingDay.amountPaise) {
      highestSpendingDay = { date, amountPaise };
    }
  }

  const daysCount = getDaysInMonth(monthKey);
  const dailySpendingSeries = Array.from({ length: daysCount }, (_, idx) => {
    const dayNum = String(idx + 1).padStart(2, '0');
    const date = `${monthKey}-${dayNum}`;
    const expP = dayExpenseMap.get(date) ?? 0;
    const incP = dayIncomeMap.get(date) ?? 0;
    return {
      day: String(idx + 1),
      date,
      expensePaise: expP,
      incomePaise: incP,
      expenseRupees: expP / 100,
      incomeRupees: incP / 100,
    };
  });

  const activeDaysInMonth = dayExpenseMap.size || 1;
  const averageDailyExpensePaise = monthExpenses.length > 0 ? Math.round(totalExpensePaise / activeDaysInMonth) : 0;

  const last6 = getLastNMonthKeys(monthKey, 6);
  const sixMonthTrend = last6.map((mk) => {
    const incP = state.incomes.filter((i) => i.monthKey === mk).reduce((s, i) => s + i.amountPaise, 0);
    const expP = state.expenses.filter((e) => e.monthKey === mk).reduce((s, e) => s + e.amountPaise, 0);
    const savP = incP - expP;
    const [y, m] = mk.split('-').map(Number);
    const label = new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(y, m - 1, 1));
    return {
      monthKey: mk,
      label,
      incomePaise: incP,
      expensePaise: expP,
      savingsPaise: savP,
      incomeRupees: incP / 100,
      expenseRupees: expP / 100,
      savingsRupees: savP / 100,
    };
  });

  const highestExpenseCategory = categoryBreakdown[0]
    ? { category: categoryBreakdown[0].category, amountPaise: categoryBreakdown[0].amountPaise }
    : null;
  const lowestExpenseCategory = categoryBreakdown.length > 1
    ? {
        category: categoryBreakdown[categoryBreakdown.length - 1].category,
        amountPaise: categoryBreakdown[categoryBreakdown.length - 1].amountPaise,
      }
    : null;

  // Rule-based factual financial insights
  const insights: string[] = [];
  if (highestExpenseCategory) {
    insights.push(
      `Your highest expense category is ${highestExpenseCategory.category} (${formatINR(highestExpenseCategory.amountPaise)}).`
    );
  }
  if (totalIncomePaise > 0) {
    insights.push(
      netSavingsPaise >= 0
        ? `Your net savings are ${formatINR(netSavingsPaise)} (${savingsPercentage.toFixed(1)}% of income) this month.`
        : `Your expenses exceeded income by ${formatINR(Math.abs(netSavingsPaise))} this month.`
    );
  }
  if (monthlyBudgetPaise > 0) {
    insights.push(
      `Your family budget is ${budgetUtilizationPct.toFixed(0)}% utilized (${
        budgetRemainingPaise >= 0
          ? `${formatINR(budgetRemainingPaise)} remaining`
          : `exceeded by ${formatINR(Math.abs(budgetRemainingPaise))}`
      }).`
    );
  }
  if (prevMonthExpensePaise > 0 && monthExpenses.length > 0) {
    const diff = totalExpensePaise - prevMonthExpensePaise;
    const pct = Math.abs((diff / prevMonthExpensePaise) * 100).toFixed(0);
    if (diff > 0) {
      insights.push(`Total spending is ${pct}% higher (+${formatINR(diff)}) compared to last month.`);
    } else if (diff < 0) {
      insights.push(`Total spending decreased by ${pct}% (${formatINR(Math.abs(diff))}) compared to last month.`);
    }
  }
  // Category-level delta insight (e.g. Groceries or Electricity)
  for (const cat of categoryBreakdown.slice(0, 4)) {
    const prevCatPaise = prevExpenses
      .filter((e) => e.category === cat.category)
      .reduce((s, e) => s + e.amountPaise, 0);
    if (prevCatPaise > 0) {
      const catDiff = cat.amountPaise - prevCatPaise;
      const catPct = Math.round((Math.abs(catDiff) / prevCatPaise) * 100);
      if (catPct >= 10) {
        insights.push(
          catDiff > 0
            ? `You spent ${catPct}% more on ${cat.category} (+${formatINR(catDiff)}) than last month.`
            : `Your ${cat.category} spending decreased by ${formatINR(Math.abs(catDiff))} (${catPct}%).`
        );
        break;
      }
    }
  }
  if (unpaidBills.length > 0) {
    insights.push(
      `You have ${unpaidBills.length} unpaid bill${unpaidBills.length > 1 ? 's' : ''} totaling ${formatINR(
        unpaidBills.reduce((s, b) => s + b.amountPaise, 0)
      )}.`
    );
  }
  if (budget?.categoryLimits) {
    for (const [cat, limitPaise] of Object.entries(budget.categoryLimits)) {
      if (limitPaise > 0) {
        const spent = catMap.get(cat) ?? 0;
        if (spent > limitPaise) {
          insights.push(`${cat} budget overrun: spent ${formatINR(spent)} against ${formatINR(limitPaise)} limit.`);
          break;
        }
      }
    }
  }

  return {
    monthKey,
    totalIncomePaise,
    totalExpensePaise,
    netSavingsPaise,
    savingsPercentage,
    monthlyBudgetPaise,
    budgetRemainingPaise,
    budgetUtilizationPct,
    dailyLimitPaise,
    availableBalancePaise,
    upcomingRemindersCount: upcomingReminders.length,
    pendingNeedsCount: pendingNeeds.length,
    pendingNeedsEstimatedPaise: pendingNeeds.reduce((s, n) => s + n.estimatedPaise, 0),
    plannedPurchasesCount: plannedPurchases.length,
    plannedPurchaseAmountPaise: plannedPurchases.reduce((s, p) => s + p.estimatedPaise, 0),
    upcomingBillsCount: unpaidBills.length,
    upcomingBillsAmountPaise: unpaidBills.reduce((s, b) => s + b.amountPaise, 0),
    transactionCount: monthIncomes.length + monthExpenses.length,
    averageDailyExpensePaise,
    highestExpense,
    highestSpendingDay,
    highestExpenseCategory,
    lowestExpenseCategory,
    prevMonthIncomePaise,
    prevMonthExpensePaise,
    prevMonthSavingsPaise,
    categoryBreakdown,
    memberBreakdown,
    paymentMethodBreakdown,
    dailySpendingSeries,
    sixMonthTrend,
    accountBalances,
    insights,
  };
}

export interface DailySummary {
  date: string;
  yesterday: string;
  todayIncomePaise: number;
  todayExpensePaise: number;
  yesterdayExpensePaise: number;
  dailyLimitPaise: number;
  dailyRemainingPaise: number;
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  billsDue: Bill[];
  reminders: Reminder[];
  plannedPurchases: PlannedPurchase[];
  needsPlanned: FamilyNeed[];
  completedTasksCount: number;
}

export function computeDailySummary(state: FamilyFinanceState, dateStr: string): DailySummary {
  const yesterday = addDaysToDateStr(dateStr, -1);
  const monthKey = dateStr.slice(0, 7);
  const budget = getEffectiveBudget(state, monthKey);
  const dailyLimitPaise = budget?.dailyLimitPaise ?? state.family?.dailyLimitPaise ?? 0;

  const incomes = state.incomes.filter((i) => i.date === dateStr);
  const expenses = state.expenses.filter((e) => e.date === dateStr);
  const yesterdayExpenses = state.expenses.filter((e) => e.date === yesterday);

  const todayIncomePaise = incomes.reduce((s, i) => s + i.amountPaise, 0);
  const todayExpensePaise = expenses.reduce((s, e) => s + e.amountPaise, 0);
  const yesterdayExpensePaise = yesterdayExpenses.reduce((s, e) => s + e.amountPaise, 0);

  const billsDue = state.bills.filter((b) => b.dueDate === dateStr);
  const reminders = state.reminders.filter((r) => r.date === dateStr);
  const plannedPurchases = state.plannedPurchases.filter((p) => p.plannedDate === dateStr);
  const needsPlanned = state.familyNeeds.filter((n) => n.plannedDate === dateStr);

  const completedTasksCount =
    reminders.filter((r) => r.status === 'completed').length +
    needsPlanned.filter((n) => n.status === 'Completed' || n.status === 'Purchased').length +
    billsDue.filter((b) => b.status === 'paid').length +
    plannedPurchases.filter((p) => p.status === 'purchased').length;

  return {
    date: dateStr,
    yesterday,
    todayIncomePaise,
    todayExpensePaise,
    yesterdayExpensePaise,
    dailyLimitPaise,
    dailyRemainingPaise: dailyLimitPaise > 0 ? dailyLimitPaise - todayExpensePaise : 0,
    incomes,
    expenses,
    billsDue,
    reminders,
    plannedPurchases,
    needsPlanned,
    completedTasksCount,
  };
}

export interface AnnualSummary {
  year: number;
  annualIncomePaise: number;
  annualExpensePaise: number;
  annualSavingsPaise: number;
  monthlyAverageIncomePaise: number;
  monthlyAverageExpensePaise: number;
  monthlyAverageSavingsPaise: number;
  bestSavingMonth: { monthKey: string; label: string; savingsPaise: number } | null;
  highestExpenseMonth: { monthKey: string; label: string; expensePaise: number } | null;
  monthlySeries: {
    monthKey: string;
    label: string;
    incomePaise: number;
    expensePaise: number;
    savingsPaise: number;
    incomeRupees: number;
    expenseRupees: number;
    savingsRupees: number;
  }[];
  categoryAnnual: { category: string; amountPaise: number; pct: number; color: string }[];
}

export function computeAnnualSummary(state: FamilyFinanceState, year: number): AnnualSummary {
  const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
    const mk = `${year}-${String(idx + 1).padStart(2, '0')}`;
    const incP = state.incomes.filter((i) => i.monthKey === mk).reduce((s, i) => s + i.amountPaise, 0);
    const expP = state.expenses.filter((e) => e.monthKey === mk).reduce((s, e) => s + e.amountPaise, 0);
    const savP = incP - expP;
    const label = new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(year, idx, 1));
    return {
      monthKey: mk,
      label,
      incomePaise: incP,
      expensePaise: expP,
      savingsPaise: savP,
      incomeRupees: incP / 100,
      expenseRupees: expP / 100,
      savingsRupees: savP / 100,
    };
  });

  const annualIncomePaise = monthlySeries.reduce((s, m) => s + m.incomePaise, 0);
  const annualExpensePaise = monthlySeries.reduce((s, m) => s + m.expensePaise, 0);
  const annualSavingsPaise = annualIncomePaise - annualExpensePaise;

  const activeMonths = monthlySeries.filter((m) => m.incomePaise > 0 || m.expensePaise > 0).length || 1;
  const monthlyAverageIncomePaise = Math.round(annualIncomePaise / activeMonths);
  const monthlyAverageExpensePaise = Math.round(annualExpensePaise / activeMonths);
  const monthlyAverageSavingsPaise = Math.round(annualSavingsPaise / activeMonths);

  let bestSavingMonth: AnnualSummary['bestSavingMonth'] = null;
  let highestExpenseMonth: AnnualSummary['highestExpenseMonth'] = null;

  for (const m of monthlySeries) {
    if (m.incomePaise === 0 && m.expensePaise === 0) continue;
    if (!bestSavingMonth || m.savingsPaise > bestSavingMonth.savingsPaise) {
      bestSavingMonth = { monthKey: m.monthKey, label: m.label, savingsPaise: m.savingsPaise };
    }
    if (!highestExpenseMonth || m.expensePaise > highestExpenseMonth.expensePaise) {
      highestExpenseMonth = { monthKey: m.monthKey, label: m.label, expensePaise: m.expensePaise };
    }
  }

  const catMap = new Map<string, number>();
  const prefix = `${year}-`;
  for (const exp of state.expenses) {
    if (exp.monthKey.startsWith(prefix)) {
      catMap.set(exp.category, (catMap.get(exp.category) ?? 0) + exp.amountPaise);
    }
  }
  const categoryAnnual = Array.from(catMap.entries())
    .map(([category, amountPaise]) => ({
      category,
      amountPaise,
      pct: annualExpensePaise > 0 ? (amountPaise / annualExpensePaise) * 100 : 0,
      color: getCategoryColor(category, state),
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  return {
    year,
    annualIncomePaise,
    annualExpensePaise,
    annualSavingsPaise,
    monthlyAverageIncomePaise,
    monthlyAverageExpensePaise,
    monthlyAverageSavingsPaise,
    bestSavingMonth,
    highestExpenseMonth,
    monthlySeries,
    categoryAnnual,
  };
}

export function getActiveMembers(members: FamilyMember[]): FamilyMember[] {
  return members.filter((m) => m.status === 'active');
}
