import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { NavTab } from '../../types/finance';
import { computeDailySummary } from '../../utils/calculations';
import { formatDateIN, formatINR, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';

interface DailyMonitorViewProps {
  onNavigate: (tab: NavTab) => void;
}

export const DailyMonitorView: React.FC<DailyMonitorViewProps> = ({ onNavigate }) => {
  const { state, isOwner, updateFamilySettings, showToast, canEditFinance } = useFinance();
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateStr(state.family?.timezone));
  const daily = useMemo(() => computeDailySummary(state, selectedDate), [state, selectedDate]);
  const [limitInput, setLimitInput] = useState(() => String(paiseToRupees(daily.dailyLimitPaise)));

  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateFamilySettings({ dailyLimitPaise: rupeesToPaise(limitInput) });
    showToast('Daily spending limit updated.', 'success');
  };

  const pct = daily.dailyLimitPaise > 0 ? Math.min(100, (daily.todayExpensePaise / daily.dailyLimitPaise) * 100) : 0;
  const exceeded = daily.dailyLimitPaise > 0 && daily.todayExpensePaise > daily.dailyLimitPaise;
  const nearLimit = daily.dailyLimitPaise > 0 && !exceeded && pct >= 80;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Daily Expense Monitor</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{formatDateIN(selectedDate)}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          {canEditFinance && (
            <button
              onClick={() => onNavigate('add-expense')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Expense
            </button>
          )}
        </div>
      </div>

      {(exceeded || nearLimit) && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${
            exceeded
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {exceeded
              ? `Daily spending limit exceeded by ${formatINR(daily.todayExpensePaise - daily.dailyLimitPaise)}!`
              : `Approaching daily spending limit (${pct.toFixed(0)}% used today).`}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Spending on Day</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {formatINR(daily.todayExpensePaise)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Previous Day</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{formatINR(daily.yesterdayExpensePaise)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Daily Limit</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{formatINR(daily.dailyLimitPaise)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Remaining Daily Budget</p>
          <p
            className={`mt-1.5 text-xl font-bold tabular-nums ${
              daily.dailyRemainingPaise >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(daily.dailyRemainingPaise)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Income on Day</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatINR(daily.todayIncomePaise)}
          </p>
        </div>
      </div>

      {isOwner && (
        <form
          onSubmit={handleSaveLimit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Set Daily Family Spending Limit (₹ INR)
            </label>
            <input
              type="number"
              min="0"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold"
          >
            Update Daily Limit
          </button>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h2 className="text-sm font-bold mb-3">Transactions on {formatDateIN(selectedDate)}</h2>
        {daily.expenses.length === 0 && daily.incomes.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">No income or expenses recorded on this day.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {daily.incomes.map((inc) => (
              <div key={inc.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{inc.title}</p>
                  <p className="text-xs text-slate-500">Income · {inc.category} · {inc.receivedByName}</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-emerald-600">+{formatINR(inc.amountPaise)}</span>
              </div>
            ))}
            {daily.expenses.map((exp) => (
              <div key={exp.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{exp.name}</p>
                  <p className="text-xs text-slate-500">Expense · {exp.category} · {exp.paidByName} · {exp.paymentMethod}</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-red-600">-{formatINR(exp.amountPaise)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
