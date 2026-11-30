import React, { useMemo, useState } from 'react';
import { Bell, Calendar as CalIcon, ChevronLeft, ChevronRight, ListChecks, Plus, ShoppingBag, TrendingUp } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { NavTab } from '../../types/finance';
import { computeDailySummary } from '../../utils/calculations';
import {
  addDaysToDateStr,
  formatDateIN,
  formatINR,
  formatMonthLabel,
  getDaysInMonth,
  getNextMonthKey,
  getPreviousMonthKey,
  getTodayDateStr,
} from '../../utils/inr';

interface CalendarViewProps {
  onQuickActionFromDate: (tab: NavTab, dateStr: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ onQuickActionFromDate }) => {
  const { state, selectedMonthKey, setSelectedMonthKey, canEditFinance } = useFinance();
  const today = getTodayDateStr(state.family?.timezone);
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const [yearNum, monthNum] = selectedMonthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(selectedMonthKey);
  const firstDayOfWeek = new Date(yearNum, monthNum - 1, 1).getDay(); // 0=Sun

  // Monthly planning summary (Section 19)
  const planningSummary = useMemo(() => {
    const monthPlanned = state.plannedPurchases.filter((p) => p.plannedDate.startsWith(selectedMonthKey));
    const totalPlanned = monthPlanned.length;
    const totalEstimatedPaise = monthPlanned.reduce((s, p) => s + p.estimatedPaise, 0);
    const actualPurchasedPaise = monthPlanned
      .filter((p) => p.status === 'purchased')
      .reduce((s, p) => s + p.actualPaise, 0);
    const pendingPurchasePaise = monthPlanned
      .filter((p) => p.status === 'planned')
      .reduce((s, p) => s + p.estimatedPaise, 0);
    const upcomingBills = state.bills.filter((b) => b.status === 'unpaid' && b.dueDate.startsWith(selectedMonthKey)).length;
    const upcomingReminders = state.reminders.filter((r) => r.status !== 'completed' && r.date.startsWith(selectedMonthKey)).length;
    return {
      totalPlanned,
      totalEstimatedPaise,
      actualPurchasedPaise,
      pendingPurchasePaise,
      upcomingBills,
      upcomingReminders,
    };
  }, [state.plannedPurchases, state.bills, state.reminders, selectedMonthKey]);

  const getDayIndicators = (dateStr: string) => {
    const dayIncome = state.incomes.filter((i) => i.date === dateStr).reduce((s, i) => s + i.amountPaise, 0);
    const dayExpense = state.expenses.filter((e) => e.date === dateStr).reduce((s, e) => s + e.amountPaise, 0);
    const hasBillDue = state.bills.some((b) => b.dueDate === dateStr && b.status === 'unpaid');
    const hasReminder = state.reminders.some((r) => r.date === dateStr && r.status !== 'completed');
    const hasPlanned = state.plannedPurchases.some((p) => p.plannedDate === dateStr && p.status === 'planned');
    const hasCompleted =
      state.reminders.some((r) => r.date === dateStr && r.status === 'completed') ||
      state.familyNeeds.some((n) => n.plannedDate === dateStr && (n.status === 'Completed' || n.status === 'Purchased')) ||
      state.bills.some((b) => b.dueDate === dateStr && b.status === 'paid');
    return { dayIncome, dayExpense, hasBillDue, hasReminder, hasPlanned, hasCompleted };
  };

  const monthCells = useMemo(() => {
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${selectedMonthKey}-${String(d).padStart(2, '0')}`);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [firstDayOfWeek, daysInMonth, selectedMonthKey]);

  const weekDates = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const startOffset = -dt.getDay();
    return Array.from({ length: 7 }, (_, i) => addDaysToDateStr(selectedDate, startOffset + i));
  }, [selectedDate]);

  const selectedDaily = useMemo(() => computeDailySummary(state, selectedDate), [state, selectedDate]);

  const handleJumpToday = () => {
    setSelectedMonthKey(today.slice(0, 7));
    setSelectedDate(today);
  };

  const handleMonthYearPick = (val: string) => {
    if (/^\d{4}-\d{2}$/.test(val)) {
      setSelectedMonthKey(val);
      setSelectedDate(`${val}-01`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Family Finance Calendar</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any date to inspect cashflow, bills, reminders, and add entries directly
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleJumpToday}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Today
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            {(['monthly', 'weekly', 'daily'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  viewMode === m ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <input
            type="month"
            value={selectedMonthKey}
            onChange={(e) => handleMonthYearPick(e.target.value)}
            className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
      </div>

      {/* Monthly Planning Summary (Section 19) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <p className="text-[11px] text-slate-500">Planned Purchases</p>
          <p className="text-base font-bold tabular-nums mt-0.5">{planningSummary.totalPlanned}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <p className="text-[11px] text-slate-500">Total Estimated</p>
          <p className="text-base font-bold tabular-nums text-purple-600 mt-0.5">
            {formatINR(planningSummary.totalEstimatedPaise)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <p className="text-[11px] text-slate-500">Actual Purchased</p>
          <p className="text-base font-bold tabular-nums text-emerald-600 mt-0.5">
            {formatINR(planningSummary.actualPurchasedPaise)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <p className="text-[11px] text-slate-500">Pending Purchase</p>
          <p className="text-base font-bold tabular-nums text-slate-800 dark:text-slate-100 mt-0.5">
            {formatINR(planningSummary.pendingPurchasePaise)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <p className="text-[11px] text-slate-500">Bills This Month</p>
          <p className="text-base font-bold tabular-nums text-orange-600 mt-0.5">{planningSummary.upcomingBills}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <p className="text-[11px] text-slate-500">Reminders</p>
          <p className="text-base font-bold tabular-nums text-blue-600 mt-0.5">{planningSummary.upcomingReminders}</p>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Income
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Expense
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> Bill Due
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Reminder
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Planned Purchase
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Completed Task
        </span>
      </div>

      {/* Calendar + Date Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setSelectedMonthKey(getPreviousMonthKey(selectedMonthKey))}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-bold">{formatMonthLabel(selectedMonthKey)}</h2>
            <button
              onClick={() => setSelectedMonthKey(getNextMonthKey(selectedMonthKey))}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {viewMode === 'monthly' && (
            <>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((dateStr, idx) => {
                  if (!dateStr) return <div key={`empty_${idx}`} className="min-h-[68px] sm:min-h-[82px]" />;
                  const dayNumber = Number(dateStr.slice(-2));
                  const ind = getDayIndicators(dateStr);
                  const isSelected = dateStr === selectedDate;
                  const isToday = dateStr === today;

                  return (
                    <button
                      key={dateStr}
                      onClick={() => setSelectedDate(dateStr)}
                      className={`min-h-[68px] sm:min-h-[82px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                        isSelected
                          ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-teal-600'
                          : isToday
                            ? 'border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50'
                            : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs font-bold tabular-nums ${isToday ? 'text-teal-600 dark:text-teal-400' : ''}`}>
                          {dayNumber}
                        </span>
                        <div className="flex items-center gap-0.5 flex-wrap justify-end">
                          {ind.dayIncome > 0 && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                          {ind.dayExpense > 0 && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                          {ind.hasBillDue && <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />}
                          {ind.hasReminder && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                          {ind.hasPlanned && <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />}
                          {ind.hasCompleted && <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />}
                        </div>
                      </div>

                      <div className="w-full space-y-0.5 overflow-hidden">
                        {ind.dayExpense > 0 && (
                          <p className="text-[10px] font-semibold text-red-600 dark:text-red-400 tabular-nums truncate">
                            -{formatINR(ind.dayExpense, { compact: true })}
                          </p>
                        )}
                        {ind.dayIncome > 0 && (
                          <p className="hidden sm:block text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
                            +{formatINR(ind.dayIncome, { compact: true })}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'weekly' && (
            <div className="space-y-2">
              {weekDates.map((dStr) => {
                const ind = getDayIndicators(dStr);
                const isSelected = dStr === selectedDate;
                return (
                  <button
                    key={dStr}
                    onClick={() => setSelectedDate(dStr)}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between transition ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="text-left">
                      <p className="text-sm font-bold">{formatDateIN(dStr)}</p>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                        {ind.hasBillDue && <span className="text-orange-600">Bill Due</span>}
                        {ind.hasReminder && <span className="text-blue-600">Reminder</span>}
                        {ind.hasPlanned && <span className="text-purple-600">Planned Purchase</span>}
                      </div>
                    </div>
                    <div className="text-right tabular-nums text-xs">
                      <p className="text-emerald-600 font-semibold">+{formatINR(ind.dayIncome)}</p>
                      <p className="text-red-600 font-semibold">-{formatINR(ind.dayExpense)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === 'daily' && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, -1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  Previous Day
                </button>
                <span className="text-sm font-bold">{formatDateIN(selectedDate)}</span>
                <button
                  onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  Next Day
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Income</p>
                  <p className="text-base font-bold text-emerald-600 tabular-nums">{formatINR(selectedDaily.todayIncomePaise)}</p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Expenses</p>
                  <p className="text-base font-bold text-red-600 tabular-nums">{formatINR(selectedDaily.todayExpensePaise)}</p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500">Daily Balance</p>
                  <p className="text-base font-bold tabular-nums">
                    {formatINR(selectedDaily.todayIncomePaise - selectedDaily.todayExpensePaise)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Date Detail Panel (Section 7) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <p className="text-xs text-slate-500">Selected Date</p>
              <h3 className="text-base font-bold">{formatDateIN(selectedDate)}</h3>
            </div>
            <CalIcon className="w-5 h-5 text-teal-600" />
          </div>

          {/* Daily Summary Figures */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30">
              <p className="text-[10px] text-emerald-700 dark:text-emerald-300">Total Income</p>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatINR(selectedDaily.todayIncomePaise)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-50/70 dark:bg-red-950/30">
              <p className="text-[10px] text-red-700 dark:text-red-300">Total Expenses</p>
              <p className="text-sm font-bold text-red-700 dark:text-red-300 tabular-nums">
                {formatINR(selectedDaily.todayExpensePaise)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Daily Balance</p>
              <p className="text-sm font-bold tabular-nums">
                {formatINR(selectedDaily.todayIncomePaise - selectedDaily.todayExpensePaise)}
              </p>
            </div>
          </div>

          {/* 4 Required Quick Action Buttons */}
          {canEditFinance && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onQuickActionFromDate('add-expense', selectedDate)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-red-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add Expense
              </button>
              <button
                onClick={() => onQuickActionFromDate('add-income', selectedDate)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
              >
                <TrendingUp className="w-3.5 h-3.5" /> Add Income
              </button>
              <button
                onClick={() => onQuickActionFromDate('reminders', selectedDate)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5" /> Add Reminder
              </button>
              <button
                onClick={() => onQuickActionFromDate('needs', selectedDate)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <ListChecks className="w-3.5 h-3.5" /> Add Family Need
              </button>
            </div>
          )}

          {/* Day Details Lists */}
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1 text-xs">
            {selectedDaily.incomes.length > 0 && (
              <div>
                <p className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">Income</p>
                {selectedDaily.incomes.map((i) => (
                  <div key={i.id} className="flex justify-between py-1">
                    <span className="truncate">{i.title}</span>
                    <span className="font-semibold tabular-nums">+{formatINR(i.amountPaise)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedDaily.expenses.length > 0 && (
              <div>
                <p className="font-bold text-red-700 dark:text-red-400 mb-1">Expenses</p>
                {selectedDaily.expenses.map((e) => (
                  <div key={e.id} className="flex justify-between py-1">
                    <span className="truncate">
                      {e.name} · {e.category}
                    </span>
                    <span className="font-semibold tabular-nums">-{formatINR(e.amountPaise)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedDaily.billsDue.length > 0 && (
              <div>
                <p className="font-bold text-orange-600 mb-1">Bills Due</p>
                {selectedDaily.billsDue.map((b) => (
                  <div key={b.id} className="flex justify-between py-1">
                    <span>
                      {b.name} ({b.status})
                    </span>
                    <span className="font-semibold tabular-nums">{formatINR(b.amountPaise)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedDaily.reminders.length > 0 && (
              <div>
                <p className="font-bold text-blue-600 mb-1">Reminders</p>
                {selectedDaily.reminders.map((r) => (
                  <div key={r.id} className="flex justify-between py-1">
                    <span>
                      {r.title} {r.time ? `(${r.time})` : ''}
                    </span>
                    <span className="capitalize text-slate-400">{r.status}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedDaily.plannedPurchases.length > 0 && (
              <div>
                <p className="font-bold text-purple-600 mb-1 flex items-center gap-1">
                  <ShoppingBag className="w-3 h-3" /> Planned Purchases
                </p>
                {selectedDaily.plannedPurchases.map((p) => (
                  <div key={p.id} className="flex justify-between py-1">
                    <span>
                      {p.name} ({p.status})
                    </span>
                    <span className="font-semibold tabular-nums">Est. {formatINR(p.estimatedPaise)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedDaily.needsPlanned.length > 0 && (
              <div>
                <p className="font-bold text-amber-600 mb-1">Family Needs</p>
                {selectedDaily.needsPlanned.map((n) => (
                  <div key={n.id} className="flex justify-between py-1">
                    <span>
                      {n.name} ({n.status})
                    </span>
                    <span className="font-semibold tabular-nums">{formatINR(n.estimatedPaise)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedDaily.incomes.length === 0 &&
              selectedDaily.expenses.length === 0 &&
              selectedDaily.billsDue.length === 0 &&
              selectedDaily.reminders.length === 0 &&
              selectedDaily.plannedPurchases.length === 0 &&
              selectedDaily.needsPlanned.length === 0 && (
                <p className="py-6 text-center text-slate-400">No financial events recorded on {formatDateIN(selectedDate)}.</p>
              )}

            {selectedDaily.completedTasksCount > 0 && (
              <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-slate-500">
                Completed tasks on this day: {selectedDaily.completedTasksCount}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
