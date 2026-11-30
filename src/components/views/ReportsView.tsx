import React, { useMemo, useState } from 'react';
import { Archive, Download, FileSpreadsheet, FileText, Sparkles } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFinance } from '../../context/FinanceContext';
import { computeAnnualSummary, computeMonthlySummary, getCategoryColor } from '../../utils/calculations';
import {
  exportAllTransactionsCSV,
  exportAnnualPDFReport,
  exportCategoryReportCSV,
  exportExpensesCSV,
  exportFamilyNeedsCSV,
  exportIncomesCSV,
  exportMonthlyPDFReport,
  exportRemindersCSV,
} from '../../utils/exports';
import { formatINR, formatMonthLabel, formatShortDateIN, getPreviousMonthKey } from '../../utils/inr';
import { getApiUrl } from '../../utils/capacitorBridge';

type ReportTab = 'monthly' | 'compare' | 'annual';

export const ReportsView: React.FC = () => {
  const {
    state,
    selectedMonthKey,
    closeMonthlyReport,
    addNotification,
    canEditFinance,
    showToast,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<ReportTab>('monthly');
  const [closingMonth, setClosingMonth] = useState(false);

  // Comparison state
  const [compareMode, setCompareMode] = useState<'months' | 'years'>('months');
  const [monthA, setMonthA] = useState(() => getPreviousMonthKey(selectedMonthKey));
  const [monthB, setMonthB] = useState(() => selectedMonthKey);
  const currentYear = Number(selectedMonthKey.slice(0, 4)) || 2026;
  const [annualYear, setAnnualYear] = useState(currentYear);
  const [yearA, setYearA] = useState(currentYear - 1);
  const [yearB, setYearB] = useState(currentYear);

  // Consented AI insights state
  const [aiConsentOpen, setAiConsentOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    headline?: string;
    observations?: string[];
    savingsTip?: string;
  } | null>(null);
  const [aiError, setAiError] = useState('');

  const summary = useMemo(() => computeMonthlySummary(state, selectedMonthKey), [state, selectedMonthKey]);
  const annualSummary = useMemo(() => computeAnnualSummary(state, annualYear), [state, annualYear]);

  const nextMonthKey = useMemo(() => {
    const [y, m] = selectedMonthKey.split('-').map(Number);
    const nm = m === 12 ? 1 : m + 1;
    const ny = m === 12 ? y + 1 : y;
    return `${ny}-${String(nm).padStart(2, '0')}`;
  }, [selectedMonthKey]);

  const nextMonthReminders = useMemo(
    () => state.reminders.filter((r) => r.status !== 'completed' && r.date.startsWith(nextMonthKey)),
    [state.reminders, nextMonthKey]
  );

  // Comparison computation
  const comparisonData = useMemo(() => {
    if (compareMode === 'months') {
      const sumA = computeMonthlySummary(state, monthA);
      const sumB = computeMonthlySummary(state, monthB);
      const cats = Array.from(
        new Set([...sumA.categoryBreakdown.map((c) => c.category), ...sumB.categoryBreakdown.map((c) => c.category)])
      );
      const categoryRows = cats.map((cat) => {
        const aP = sumA.categoryBreakdown.find((c) => c.category === cat)?.amountPaise ?? 0;
        const bP = sumB.categoryBreakdown.find((c) => c.category === cat)?.amountPaise ?? 0;
        const diff = bP - aP;
        const pct = aP > 0 ? (diff / aP) * 100 : bP > 0 ? 100 : 0;
        return {
          category: cat,
          color: getCategoryColor(cat, state),
          aPaise: aP,
          bPaise: bP,
          diffPaise: diff,
          pct,
          aRupees: aP / 100,
          bRupees: bP / 100,
        };
      });
      return {
        labelA: formatMonthLabel(monthA),
        labelB: formatMonthLabel(monthB),
        incomeA: sumA.totalIncomePaise,
        incomeB: sumB.totalIncomePaise,
        expenseA: sumA.totalExpensePaise,
        expenseB: sumB.totalExpensePaise,
        savingsA: sumA.netSavingsPaise,
        savingsB: sumB.netSavingsPaise,
        categoryRows: categoryRows.sort((a, b) => Math.max(b.aPaise, b.bPaise) - Math.max(a.aPaise, a.bPaise)),
      };
    }

    const annA = computeAnnualSummary(state, yearA);
    const annB = computeAnnualSummary(state, yearB);
    const cats = Array.from(
      new Set([...annA.categoryAnnual.map((c) => c.category), ...annB.categoryAnnual.map((c) => c.category)])
    );
    const categoryRows = cats.map((cat) => {
      const aP = annA.categoryAnnual.find((c) => c.category === cat)?.amountPaise ?? 0;
      const bP = annB.categoryAnnual.find((c) => c.category === cat)?.amountPaise ?? 0;
      const diff = bP - aP;
      const pct = aP > 0 ? (diff / aP) * 100 : bP > 0 ? 100 : 0;
      return {
        category: cat,
        color: getCategoryColor(cat, state),
        aPaise: aP,
        bPaise: bP,
        diffPaise: diff,
        pct,
        aRupees: aP / 100,
        bRupees: bP / 100,
      };
    });
    return {
      labelA: String(yearA),
      labelB: String(yearB),
      incomeA: annA.annualIncomePaise,
      incomeB: annB.annualIncomePaise,
      expenseA: annA.annualExpensePaise,
      expenseB: annB.annualExpensePaise,
      savingsA: annA.annualSavingsPaise,
      savingsB: annB.annualSavingsPaise,
      categoryRows: categoryRows.sort((a, b) => Math.max(b.aPaise, b.bPaise) - Math.max(a.aPaise, a.bPaise)),
    };
  }, [compareMode, state, monthA, monthB, yearA, yearB]);

  const handleCloseMonth = async () => {
    if (!canEditFinance || closingMonth) return;
    setClosingMonth(true);
    try {
      await closeMonthlyReport(selectedMonthKey, {
        totalIncomePaise: summary.totalIncomePaise,
        totalExpensePaise: summary.totalExpensePaise,
        netSavingsPaise: summary.netSavingsPaise,
        budgetPaise: summary.monthlyBudgetPaise,
        topCategory: summary.highestExpenseCategory?.category ?? 'None',
        transactionCount: summary.transactionCount,
      });
      await addNotification({
        id: `month_end_${selectedMonthKey}`,
        title: `Month-End Summary: ${formatMonthLabel(selectedMonthKey)}`,
        body: `Income ${formatINR(summary.totalIncomePaise)}, Expenses ${formatINR(
          summary.totalExpensePaise
        )}, Net Savings ${formatINR(summary.netSavingsPaise)}.`,
        type: 'month_end',
      });
      showToast(`Closed ${formatMonthLabel(selectedMonthKey)} and archived snapshot.`, 'success');
    } finally {
      setClosingMonth(false);
    }
  };

  const handleGenerateAiInsights = async () => {
    setAiConsentOpen(false);
    setAiLoading(true);
    setAiError('');
    try {
      const resp = await fetch(getApiUrl('/api/ai/insights'), {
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
            topCategories: summary.categoryBreakdown.slice(0, 8).map((c) => ({
              category: c.category,
              amountINR: c.amountPaise / 100,
            })),
            upcomingBillsINR: summary.upcomingBillsAmountPaise / 100,
            pendingNeedsINR: summary.pendingNeedsEstimatedPaise / 100,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'Could not generate AI insights.');
      } else {
        setAiResult(data);
      }
    } catch {
      setAiError('Network error reaching AI insights endpoint.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Financial Reports & Exports</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monthly closing snapshots, period comparisons, annual summary, PDF & CSV exports
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'monthly', label: 'Monthly Report' },
              { id: 'compare', label: 'Compare Periods' },
              { id: 'annual', label: 'Annual Report' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-slate-900 dark:bg-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: MONTHLY REPORT & MONTH-END CLOSING */}
      {activeTab === 'monthly' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div>
              <h2 className="text-base font-bold">{formatMonthLabel(selectedMonthKey)}</h2>
              <p className="text-xs text-slate-500">
                {summary.transactionCount} transactions · Avg daily spend {formatINR(summary.averageDailyExpensePaise)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEditFinance && (
                <button
                  onClick={handleCloseMonth}
                  disabled={closingMonth}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Archive className="w-3.5 h-3.5" />
                  {closingMonth ? 'Closing...' : 'Close Month & Archive'}
                </button>
              )}
              <button
                onClick={() => exportMonthlyPDFReport(state, selectedMonthKey)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <FileText className="w-3.5 h-3.5" /> Monthly PDF
              </button>
              <button
                onClick={() => setAiConsentOpen(true)}
                disabled={aiLoading}
                className="px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiLoading ? 'Analyzing...' : 'AI Insights'}
              </button>
            </div>
          </div>

          {/* Key Monthly Totals */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Total Income</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600">{formatINR(summary.totalIncomePaise)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Total Expenses</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-red-600">{formatINR(summary.totalExpensePaise)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Net Savings</p>
              <p className={`mt-1 text-lg font-bold tabular-nums ${summary.netSavingsPaise >= 0 ? 'text-teal-600' : 'text-red-600'}`}>
                {formatINR(summary.netSavingsPaise)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Savings %</p>
              <p className="mt-1 text-lg font-bold tabular-nums">{summary.savingsPercentage.toFixed(1)}%</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Budget Remaining</p>
              <p className={`mt-1 text-lg font-bold tabular-nums ${summary.budgetRemainingPaise >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatINR(summary.budgetRemainingPaise)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Pending Needs / Bills</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {summary.pendingNeedsCount} / {summary.upcomingBillsCount}
              </p>
            </div>
          </div>

          {/* Daily Spending Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-bold mb-4">Daily Spending Pattern (₹)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.dailySpendingSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: unknown) => `₹${Number(val).toLocaleString('en-IN')}`} />
                  <Bar dataKey="expenseRupees" name="Expenses (₹)" fill="#0F172A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Breakdowns Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Category Breakdown</h3>
              {summary.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400">No expenses recorded.</p>
              ) : (
                summary.categoryBreakdown.map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-xs">
                    <span className="truncate">{c.category}</span>
                    <span className="font-semibold tabular-nums">
                      {formatINR(c.amountPaise)} ({c.pct.toFixed(0)}%)
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Member Breakdown</h3>
              {summary.memberBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400">No member expenses recorded.</p>
              ) : (
                summary.memberBreakdown.map((m) => (
                  <div key={m.memberId} className="flex items-center justify-between text-xs">
                    <span>{m.name}</span>
                    <span className="font-semibold tabular-nums">{formatINR(m.amountPaise)}</span>
                  </div>
                ))
              )}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <h4 className="text-xs font-bold text-slate-500">Payment Methods</h4>
                {summary.paymentMethodBreakdown.map((pm) => (
                  <div key={pm.method} className="flex items-center justify-between text-xs">
                    <span>{pm.method}</span>
                    <span className="font-semibold tabular-nums">{formatINR(pm.amountPaise)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Highlights & Insights</h3>
              <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                <p>
                  Highest Expense:{' '}
                  <strong>
                    {summary.highestExpense
                      ? `${summary.highestExpense.name} (${formatINR(summary.highestExpense.amountPaise)})`
                      : 'N/A'}
                  </strong>
                </p>
                <p>
                  Highest Day:{' '}
                  <strong>
                    {summary.highestSpendingDay
                      ? `${formatShortDateIN(summary.highestSpendingDay.date)} (${formatINR(
                          summary.highestSpendingDay.amountPaise
                        )})`
                      : 'N/A'}
                  </strong>
                </p>
                <p>
                  Prev Month Spend: <strong className="tabular-nums">{formatINR(summary.prevMonthExpensePaise)}</strong>
                </p>
                <p>
                  Next Month Reminders: <strong>{nextMonthReminders.length}</strong>
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                {summary.insights.map((ins, i) => (
                  <p key={i} className="text-xs text-slate-600 dark:text-slate-400">
                    • {ins}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* Consented AI Insights Output */}
          {(aiResult || aiError) && (
            <div className="bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300 font-bold text-sm">
                <Sparkles className="w-4 h-4" /> AI Financial Insights ({formatMonthLabel(selectedMonthKey)})
              </div>
              {aiError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>
              ) : (
                <>
                  {aiResult?.headline && <p className="text-xs font-semibold">{aiResult.headline}</p>}
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {(aiResult?.observations ?? []).map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                  {aiResult?.savingsTip && (
                    <p className="text-xs font-medium text-teal-800 dark:text-teal-300 pt-1">
                      Tip: {aiResult.savingsTip}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* CSV Export Suite */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-teal-600" /> Export Spreadsheets (CSV)
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => exportExpensesCSV(state.expenses.filter((e) => e.monthKey === selectedMonthKey), selectedMonthKey)}
                className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> Month Expenses CSV
              </button>
              <button
                onClick={() => exportIncomesCSV(state.incomes.filter((i) => i.monthKey === selectedMonthKey), selectedMonthKey)}
                className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> Month Incomes CSV
              </button>
              <button
                onClick={() => exportAllTransactionsCSV(state, selectedMonthKey)}
                className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> All Transactions CSV
              </button>
              <button
                onClick={() => exportCategoryReportCSV(state, selectedMonthKey)}
                className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> Category Report CSV
              </button>
              <button
                onClick={() => exportFamilyNeedsCSV(state.familyNeeds)}
                className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> Family Needs CSV
              </button>
              <button
                onClick={() => exportRemindersCSV(state.reminders)}
                className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> Reminders CSV
              </button>
            </div>
          </div>

          {/* Archived Closed Monthly Reports */}
          {state.monthlyReports.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Closed Monthly Report Archives</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.monthlyReports
                  .slice()
                  .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
                  .map((rep) => (
                    <div key={rep.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold">{formatMonthLabel(rep.monthKey)}</span>
                        <span className="text-slate-400 ml-2">Top: {rep.topCategory}</span>
                      </div>
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="text-emerald-600">In: {formatINR(rep.totalIncomePaise)}</span>
                        <span className="text-red-600">Out: {formatINR(rep.totalExpensePaise)}</span>
                        <span className="font-bold">Saved: {formatINR(rep.netSavingsPaise)}</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMPARISON */}
      {activeTab === 'compare' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Comparison Mode</label>
              <select
                value={compareMode}
                onChange={(e) => setCompareMode(e.target.value as 'months' | 'years')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="months">Compare Two Months</option>
                <option value="years">Compare Two Years</option>
              </select>
            </div>
            {compareMode === 'months' ? (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Month A (Baseline)</label>
                  <input
                    type="month"
                    value={monthA}
                    onChange={(e) => setMonthA(e.target.value)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Month B (Target)</label>
                  <input
                    type="month"
                    value={monthB}
                    onChange={(e) => setMonthB(e.target.value)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Year A</label>
                  <input
                    type="number"
                    value={yearA}
                    onChange={(e) => setYearA(Number(e.target.value) || currentYear - 1)}
                    className="w-28 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Year B</label>
                  <input
                    type="number"
                    value={yearB}
                    onChange={(e) => setYearB(Number(e.target.value) || currentYear)}
                    className="w-28 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </>
            )}
          </div>

          {/* Summary Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Income', a: comparisonData.incomeA, b: comparisonData.incomeB },
              { label: 'Expenses', a: comparisonData.expenseA, b: comparisonData.expenseB },
              { label: 'Net Savings', a: comparisonData.savingsA, b: comparisonData.savingsB },
            ].map((row) => {
              const diff = row.b - row.a;
              const pct = row.a !== 0 ? (diff / Math.abs(row.a)) * 100 : row.b !== 0 ? 100 : 0;
              return (
                <div key={row.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1">
                  <p className="text-xs text-slate-500">{row.label}</p>
                  <p className="text-sm font-bold tabular-nums">
                    {comparisonData.labelA}: {formatINR(row.a)}
                  </p>
                  <p className="text-sm font-bold tabular-nums text-teal-600">
                    {comparisonData.labelB}: {formatINR(row.b)}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Delta: {diff >= 0 ? '+' : ''}
                    {formatINR(diff)} ({pct >= 0 ? '+' : ''}
                    {pct.toFixed(1)}%)
                  </p>
                </div>
              );
            })}
          </div>

          {/* Grouped Bar Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-bold mb-4">Category Comparison ({comparisonData.labelA} vs {comparisonData.labelB})</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData.categoryRows.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: unknown) => `₹${Number(val).toLocaleString('en-IN')}`} />
                  <Legend />
                  <Bar dataKey="aRupees" name={comparisonData.labelA} fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="bRupees" name={comparisonData.labelB} fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Delta Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3 font-semibold">Category</th>
                  <th className="p-3 font-semibold text-right">{comparisonData.labelA}</th>
                  <th className="p-3 font-semibold text-right">{comparisonData.labelB}</th>
                  <th className="p-3 font-semibold text-right">Change (₹ / %)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {comparisonData.categoryRows.map((r) => (
                  <tr key={r.category}>
                    <td className="p-3 font-medium">{r.category}</td>
                    <td className="p-3 text-right tabular-nums">{formatINR(r.aPaise)}</td>
                    <td className="p-3 text-right tabular-nums">{formatINR(r.bPaise)}</td>
                    <td
                      className={`p-3 text-right font-semibold tabular-nums ${
                        r.diffPaise > 0 ? 'text-red-600' : r.diffPaise < 0 ? 'text-emerald-600' : 'text-slate-500'
                      }`}
                    >
                      {r.diffPaise >= 0 ? '+' : ''}
                      {formatINR(r.diffPaise)} ({r.pct >= 0 ? '+' : ''}
                      {r.pct.toFixed(0)}%)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ANNUAL REPORT */}
      {activeTab === 'annual' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold">Financial Year:</label>
              <input
                type="number"
                value={annualYear}
                onChange={(e) => setAnnualYear(Number(e.target.value) || currentYear)}
                className="w-28 min-h-[38px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold"
              />
            </div>
            <button
              onClick={() => exportAnnualPDFReport(state, annualYear)}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" /> Download Annual PDF
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Annual Income</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600">{formatINR(annualSummary.annualIncomePaise)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Annual Expenses</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-red-600">{formatINR(annualSummary.annualExpensePaise)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Annual Net Savings</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-teal-600">{formatINR(annualSummary.annualSavingsPaise)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] text-slate-500">Avg Monthly Savings</p>
              <p className="mt-1 text-lg font-bold tabular-nums">{formatINR(annualSummary.monthlyAverageSavingsPaise)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs">
              <span className="text-slate-500">Best Saving Month: </span>
              <strong>
                {annualSummary.bestSavingMonth
                  ? `${annualSummary.bestSavingMonth.label} (${formatINR(annualSummary.bestSavingMonth.savingsPaise)})`
                  : 'N/A'}
              </strong>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs">
              <span className="text-slate-500">Highest Expense Month: </span>
              <strong>
                {annualSummary.highestExpenseMonth
                  ? `${annualSummary.highestExpenseMonth.label} (${formatINR(annualSummary.highestExpenseMonth.expensePaise)})`
                  : 'N/A'}
              </strong>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-bold mb-4">12-Month Income, Expenses & Savings ({annualYear})</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={annualSummary.monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: unknown) => `₹${Number(val).toLocaleString('en-IN')}`} />
                  <Legend />
                  <Bar dataKey="incomeRupees" name="Income (₹)" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenseRupees" name="Expenses (₹)" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="savingsRupees" name="Savings (₹)" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-bold mb-2">Annual Category Breakdown ({annualYear})</h3>
            {annualSummary.categoryAnnual.length === 0 ? (
              <p className="text-xs text-slate-400">No expenses recorded in {annualYear}.</p>
            ) : (
              annualSummary.categoryAnnual.map((c) => (
                <div key={c.category} className="flex items-center justify-between text-xs py-1">
                  <span>{c.category}</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(c.amountPaise)} ({c.pct.toFixed(1)}%)
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* AI Consent Confirmation Modal */}
      {aiConsentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" /> AI Financial Insights Consent
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Only anonymized monthly totals and category spending aggregates in INR (₹) for{' '}
              <strong>{formatMonthLabel(selectedMonthKey)}</strong> will be analyzed. Personal names, account numbers, and individual notes are never sent.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAiConsentOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleGenerateAiInsights}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
              >
                Agree & Generate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
