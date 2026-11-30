import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronRight,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { NavTab } from '../../types/finance';
import { computeDailySummary, computeMonthlySummary } from '../../utils/calculations';
import { formatINR, formatMonthLabel, formatShortDateIN, getTodayDateStr } from '../../utils/inr';

interface DashboardViewProps {
  onNavigate: (tab: NavTab, options?: { date?: string }) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { state, selectedMonthKey, canEditFinance } = useFinance();
  const summary = useMemo(() => computeMonthlySummary(state, selectedMonthKey), [state, selectedMonthKey]);
  const today = getTodayDateStr(state.family?.timezone);
  const daily = useMemo(() => computeDailySummary(state, today), [state, today]);

  const [aiConsent, setAiConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<{
    headline?: string;
    observations?: string[];
    savingsTip?: string;
  } | null>(null);

  const recentTransactions = useMemo(() => {
    const combined = [
      ...state.incomes
        .filter((i) => i.monthKey === selectedMonthKey)
        .map((i) => ({
          id: i.id,
          type: 'income' as const,
          title: i.title,
          category: i.category,
          date: i.date,
          member: i.receivedByName,
          method: i.paymentMethod,
          amountPaise: i.amountPaise,
        })),
      ...state.expenses
        .filter((e) => e.monthKey === selectedMonthKey)
        .map((e) => ({
          id: e.id,
          type: 'expense' as const,
          title: e.name,
          category: e.category,
          date: e.date,
          member: e.paidByName,
          method: e.paymentMethod,
          amountPaise: e.amountPaise,
        })),
    ];
    return combined.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  }, [state.incomes, state.expenses, selectedMonthKey]);

  const comingUpItems = useMemo(() => {
    const items: { id: string; date: string; title: string; kind: 'Reminder' | 'Bill' | 'Planned' | 'Need'; amountPaise?: number; tab: NavTab }[] = [];
    for (const r of state.reminders) {
      if (r.status !== 'completed' && r.date >= today) {
        items.push({ id: `r_${r.id}`, date: r.date, title: r.title, kind: 'Reminder', tab: 'reminders' });
      }
    }
    for (const b of state.bills) {
      if (b.status === 'unpaid') {
        items.push({ id: `b_${b.id}`, date: b.dueDate, title: b.name, kind: 'Bill', amountPaise: b.amountPaise, tab: 'bills' });
      }
    }
    for (const p of state.plannedPurchases) {
      if (p.status === 'planned') {
        items.push({ id: `p_${p.id}`, date: p.plannedDate, title: p.name, kind: 'Planned', amountPaise: p.estimatedPaise, tab: 'planned-purchases' });
      }
    }
    for (const n of state.familyNeeds) {
      if (n.status === 'Pending') {
        items.push({ id: `n_${n.id}`, date: n.plannedDate, title: n.name, kind: 'Need', amountPaise: n.estimatedPaise, tab: 'needs' });
      }
    }
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  }, [state.reminders, state.bills, state.plannedPurchases, state.familyNeeds, today]);

  const budgetColor =
    summary.budgetUtilizationPct > 100
      ? 'bg-red-600'
      : summary.budgetUtilizationPct >= 75
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  const budgetStatusLabel =
    summary.budgetUtilizationPct > 100
      ? 'Budget Exceeded'
      : summary.budgetUtilizationPct >= 75
        ? 'Near Budget Limit'
        : 'Within Budget';

  const comparisonBarData = [
    {
      name: 'Previous Month',
      Income: summary.prevMonthIncomePaise / 100,
      Expenses: summary.prevMonthExpensePaise / 100,
      Savings: summary.prevMonthSavingsPaise / 100,
    },
    {
      name: formatMonthLabel(selectedMonthKey).split(' ')[0],
      Income: summary.totalIncomePaise / 100,
      Expenses: summary.totalExpensePaise / 100,
      Savings: summary.netSavingsPaise / 100,
    },
  ];

  const handleGenerateAiSummary = async () => {
    if (!aiConsent) return;
    setAiLoading(true);
    setAiError('');
    try {
      const resp = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent: true,
          summary: {
            monthLabel: formatMonthLabel(selectedMonthKey),
            totalIncomeINR: summary.totalIncomePaise / 100,
            totalExpenseINR: summary.totalExpensePaise / 100,
            netSavingsINR: summary.netSavingsPaise / 100,
            monthlyBudgetINR: summary.monthlyBudgetPaise / 100,
            previousMonthExpenseINR: summary.prevMonthExpensePaise / 100,
            topCategories: summary.categoryBreakdown.slice(0, 6).map((c) => ({
              category: c.category,
              amountINR: c.amountPaise / 100,
            })),
            upcomingBillsINR: summary.upcomingBillsAmountPaise / 100,
            pendingNeedsINR: summary.pendingNeedsEstimatedPaise / 100,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not generate AI insights.');
      setAiResult(data);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'AI summary unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatMonthLabel(selectedMonthKey)} Overview
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Today spent {formatINR(daily.todayExpensePaise)}
            {daily.dailyLimitPaise > 0 ? ` of ${formatINR(daily.dailyLimitPaise)} daily limit` : ''}
            {' · '}
            <button onClick={() => onNavigate('daily')} className="text-teal-600 dark:text-teal-400 font-medium hover:underline">
              Open Daily Monitor
            </button>
          </p>
        </div>

        {canEditFinance && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onNavigate('add-expense')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-95 transition whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Quick Expense
            </button>
            <button
              onClick={() => onNavigate('add-income')}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition whitespace-nowrap"
            >
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Add Income
            </button>
          </div>
        )}
      </div>

      {/* Daily Limit Warning if exceeded */}
      {daily.dailyLimitPaise > 0 && daily.todayExpensePaise >= daily.dailyLimitPaise && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-red-800 dark:text-red-200 font-medium">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              Daily spending limit reached: Today&apos;s expenses ({formatINR(daily.todayExpensePaise)}) meet or exceed your{' '}
              {formatINR(daily.dailyLimitPaise)} daily limit.
            </span>
          </div>
          <button onClick={() => onNavigate('daily')} className="text-xs font-semibold text-red-700 dark:text-red-300 underline shrink-0">
            Review
          </button>
        </div>
      )}

      {/* 10 Required Dashboard Cards (Section 4) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Monthly Income</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatINR(summary.totalIncomePaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Prev: {formatINR(summary.prevMonthIncomePaise)}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Monthly Expenses</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {formatINR(summary.totalExpensePaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Prev: {formatINR(summary.prevMonthExpensePaise)}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Monthly Savings</p>
          <p
            className={`mt-1.5 text-xl font-bold tabular-nums ${
              summary.netSavingsPaise >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(summary.netSavingsPaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Rate: {summary.savingsPercentage.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Available Balance</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatINR(summary.availableBalancePaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{summary.accountBalances.length} accounts</p>
        </div>

        <button
          onClick={() => onNavigate('budget')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-teal-500/50 transition"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Budget</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatINR(summary.monthlyBudgetPaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.budgetUtilizationPct.toFixed(0)}% used
          </p>
        </button>

        <button
          onClick={() => onNavigate('budget')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-teal-500/50 transition"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Budget Remaining</p>
          <p
            className={`mt-1.5 text-xl font-bold tabular-nums ${
              summary.budgetRemainingPaise >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(summary.budgetRemainingPaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{budgetStatusLabel}</p>
        </button>

        <button
          onClick={() => onNavigate('reminders')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-teal-500/50 transition"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming Reminders</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
            {summary.upcomingRemindersCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Active tasks & alerts</p>
        </button>

        <button
          onClick={() => onNavigate('needs')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-teal-500/50 transition"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Family Needs</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {summary.pendingNeedsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Est. {formatINR(summary.pendingNeedsEstimatedPaise)}
          </p>
        </button>

        <button
          onClick={() => onNavigate('planned-purchases')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-teal-500/50 transition"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Planned Purchase Amt</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-purple-600 dark:text-purple-400">
            {formatINR(summary.plannedPurchaseAmountPaise)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{summary.plannedPurchasesCount} planned (non-actual)</p>
        </button>

        <button
          onClick={() => onNavigate('bills')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-teal-500/50 transition"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming Bills</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-orange-600 dark:text-orange-400">
            {summary.upcomingBillsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Due: {formatINR(summary.upcomingBillsAmountPaise)}
          </p>
        </button>
      </div>

      {/* Budget Utilization Progress Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Budget Utilization</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatINR(summary.totalExpensePaise)} spent of {formatINR(summary.monthlyBudgetPaise)} budget · {budgetStatusLabel}
            </p>
          </div>
          <span className="text-sm font-bold tabular-nums">{summary.budgetUtilizationPct.toFixed(1)}%</span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${budgetColor}`}
            style={{ width: `${Math.min(summary.budgetUtilizationPct, 100)}%` }}
          />
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Income vs Expenses & Previous Month Comparison */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold">Income vs Expenses & Month Comparison</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Current vs previous month (₹)</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                <Tooltip formatter={(val: unknown) => formatINR(Math.round(Number(val) * 100))} />
                <Bar dataKey="Income" fill="#16A34A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Expenses" fill="#DC2626" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Savings" fill="#0D9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category-wise Expense Pie Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold">Category-wise Expenses</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Where your household money went</p>
          {summary.categoryBreakdown.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-xs text-slate-400">
              <p>No expenses recorded for {formatMonthLabel(selectedMonthKey)}.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.categoryBreakdown.slice(0, 7).map((c) => ({
                        name: c.category,
                        value: c.amountPaise / 100,
                        color: c.color,
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {summary.categoryBreakdown.slice(0, 7).map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: unknown) => formatINR(Math.round(Number(val) * 100))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {summary.categoryBreakdown.slice(0, 7).map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: c.color }} />
                      <span className="truncate">{c.category}</span>
                    </span>
                    <span className="font-semibold tabular-nums shrink-0 ml-2">{formatINR(c.amountPaise)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Daily Spending Line Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold">Daily Spending Curve</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Day-by-day expenditure in ₹</p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.dailySpendingSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                <Tooltip
                  labelFormatter={(day) => `Day ${day}`}
                  formatter={(val: unknown) => formatINR(Math.round(Number(val) * 100))}
                />
                <Line type="monotone" dataKey="expenseRupees" name="Expenses" stroke="#DC2626" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Savings Trend */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold">6-Month Savings Trend</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Net monthly savings trajectory</p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.sixMonthTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                <Tooltip formatter={(val: unknown) => formatINR(Math.round(Number(val) * 100))} />
                <Area type="monotone" dataKey="savingsRupees" name="Net Savings" stroke="#0D9488" fill="#14B8A6" fillOpacity={0.18} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent 10 Transactions, Coming Up, Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent 10 Transactions */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold">Recent Transactions</h2>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-0.5 hover:underline"
            >
              View All <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No transactions yet this month. Tap Quick Expense or Add Income to record one.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
                          : 'bg-red-50 dark:bg-red-950/40 text-red-600'
                      }`}
                    >
                      {tx.type === 'income' ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{tx.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tx.category} · {formatShortDateIN(tx.date)} · {tx.member} · {tx.method}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatINR(tx.amountPaise)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coming Up & Insights */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold">Coming Up</h2>
              <button
                onClick={() => onNavigate('calendar')}
                className="text-xs text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1 hover:underline"
              >
                <Calendar className="w-3.5 h-3.5" /> Calendar
              </button>
            </div>
            {comingUpItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No upcoming reminders, bills, or needs.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {comingUpItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => onNavigate(item.tab)}
                    className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.kind} · {formatShortDateIN(item.date)}
                      </p>
                    </div>
                    {item.amountPaise !== undefined && item.amountPaise > 0 && (
                      <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                        {formatINR(item.amountPaise)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Financial Insights + Consented AI Summary */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-sm font-bold">Financial Insights</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Computed from actual family records</p>

            {summary.insights.length === 0 ? (
              <p className="text-xs text-slate-400">Add transactions to unlock spending and savings insights.</p>
            ) : (
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {summary.insights.map((insight, i) => (
                  <li key={i} className="leading-relaxed">
                    • {insight}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <label className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiConsent}
                  onChange={(e) => setAiConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  I consent to send anonymized monthly category totals (no names, emails, or account IDs) to Gemini AI for a savings summary.
                </span>
              </label>

              <button
                type="button"
                disabled={!aiConsent || aiLoading}
                onClick={handleGenerateAiSummary}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiLoading ? 'Analyzing Totals...' : 'Generate AI Savings Summary'}
              </button>

              {aiError && <p className="text-[11px] text-red-600 dark:text-red-400">{aiError}</p>}

              {aiResult && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1.5 text-xs">
                  {aiResult.headline && <p className="font-semibold text-slate-900 dark:text-slate-100">{aiResult.headline}</p>}
                  {aiResult.observations?.map((obs, idx) => (
                    <p key={idx} className="text-slate-600 dark:text-slate-300">
                      • {obs}
                    </p>
                  ))}
                  {aiResult.savingsTip && (
                    <p className="pt-1 font-medium text-teal-700 dark:text-teal-300">Tip: {aiResult.savingsTip}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
