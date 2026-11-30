import React, { useMemo, useState } from 'react';
import { PiggyBank, Plus, Trash2, TrendingUp } from 'lucide-react';
import { SAVINGS_GOAL_CATEGORIES } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { SavingsGoal } from '../../types/finance';
import { formatINR, formatShortDateIN, getTodayDateStr, rupeesToPaise } from '../../utils/inr';

export const SavingsGoalsView: React.FC = () => {
  const {
    state,
    addSavingsGoal,
    contributeSavingsGoal,
    deleteSavingsGoal,
    canEditFinance,
    isOwner,
    showToast,
  } = useFinance();

  const today = getTodayDateStr(state.family?.timezone);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(SAVINGS_GOAL_CATEGORIES[0]);
  const [targetStr, setTargetStr] = useState('');
  const [currentStr, setCurrentStr] = useState('0');
  const [startDate, setStartDate] = useState(today);
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Contribution Modal
  const [activeGoal, setActiveGoal] = useState<SavingsGoal | null>(null);
  const [contribAmountStr, setContribAmountStr] = useState('');
  const [contribDate, setContribDate] = useState(today);
  const [isInternalTransfer, setIsInternalTransfer] = useState(true);
  const [fromAccountId, setFromAccountId] = useState(() => state.accounts[0]?.id || '');
  const [contribNotes, setContribNotes] = useState('');
  const [submittingContrib, setSubmittingContrib] = useState(false);

  const totals = useMemo(() => {
    const target = state.savingsGoals.reduce((s, g) => s + g.targetAmountPaise, 0);
    const saved = state.savingsGoals.reduce((s, g) => s + g.currentAmountPaise, 0);
    return { target, saved };
  }, [state.savingsGoals]);

  const estimateCompletion = (goal: SavingsGoal): string | null => {
    if (goal.currentAmountPaise >= goal.targetAmountPaise) return 'Goal achieved';
    const contribs = state.savingsContributions.filter((c) => c.goalId === goal.id);
    if (contribs.length === 0) return null;
    const totalContributed = contribs.reduce((s, c) => s + c.amountPaise, 0);
    if (totalContributed <= 0) return null;
    const distinctMonths = new Set(contribs.map((c) => c.date.slice(0, 7))).size || 1;
    const avgMonthlyPaise = totalContributed / distinctMonths;
    if (avgMonthlyPaise <= 0) return null;
    const remaining = goal.targetAmountPaise - goal.currentAmountPaise;
    const monthsLeft = Math.ceil(remaining / avgMonthlyPaise);
    const estDate = new Date();
    estDate.setMonth(estDate.getMonth() + monthsLeft);
    return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(estDate);
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPaise = rupeesToPaise(targetStr);
    if (!name.trim() || targetPaise <= 0 || saving) {
      showToast('Enter a valid goal name and target amount in ₹.', 'error');
      return;
    }
    setSaving(true);
    try {
      const currentPaise = rupeesToPaise(currentStr || '0');
      await addSavingsGoal({
        name: name.trim(),
        category,
        targetAmountPaise: targetPaise,
        currentAmountPaise: currentPaise,
        startDate,
        targetDate,
        notes: notes.trim(),
        status: currentPaise >= targetPaise ? 'completed' : 'active',
      });
      showToast(`Created savings goal: ${name.trim()}`, 'success');
      setName('');
      setTargetStr('');
      setCurrentStr('0');
      setTargetDate('');
      setNotes('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGoal || submittingContrib) return;
    const amountPaise = rupeesToPaise(contribAmountStr);
    if (amountPaise <= 0) {
      showToast('Enter a valid contribution amount in ₹.', 'error');
      return;
    }
    setSubmittingContrib(true);
    try {
      await contributeSavingsGoal({
        goal: activeGoal,
        amountPaise,
        date: contribDate,
        isInternalTransfer,
        fromAccountId: fromAccountId || state.accounts[0]?.id || '',
        notes: contribNotes.trim(),
      });
      showToast(`Added ${formatINR(amountPaise)} toward ${activeGoal.name}.`, 'success');
      setActiveGoal(null);
      setContribAmountStr('');
      setContribNotes('');
    } finally {
      setSubmittingContrib(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Savings Goals</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Saved <span className="font-semibold tabular-nums">{formatINR(totals.saved)}</span> of{' '}
            <span className="font-semibold tabular-nums">{formatINR(totals.target)}</span> total family goals
          </p>
        </div>
        {canEditFinance && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'New Savings Goal'}
          </button>
        )}
      </div>

      {showForm && canEditFinance && (
        <form
          onSubmit={handleAddGoal}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">Create Savings Goal</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Goal Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Family Emergency Fund"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {SAVINGS_GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Target Amount (₹) *</label>
              <input
                type="number"
                min="1"
                required
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                placeholder="e.g. 300000"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Initial Saved Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={currentStr}
                onChange={(e) => setCurrentStr(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Target Date</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold"
          >
            {saving ? 'Saving...' : 'Save Goal'}
          </button>
        </form>
      )}

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.savingsGoals.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
            <PiggyBank className="w-7 h-7 mx-auto mb-2 opacity-40" />
            No savings goals yet. Start tracking your emergency fund, education, or family milestones in ₹.
          </div>
        ) : (
          state.savingsGoals.map((goal) => {
            const pct =
              goal.targetAmountPaise > 0
                ? Math.min(100, (goal.currentAmountPaise / goal.targetAmountPaise) * 100)
                : 0;
            const remaining = Math.max(0, goal.targetAmountPaise - goal.currentAmountPaise);
            const estText = estimateCompletion(goal);

            return (
              <div
                key={goal.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold">{goal.name}</h3>
                      <p className="text-xs text-slate-500">
                        {goal.category}
                        {goal.targetDate ? ` · Target ${formatShortDateIN(goal.targetDate)}` : ''}
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-teal-600 dark:text-teal-400">
                      {pct.toFixed(0)}%
                    </span>
                  </div>

                  <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold tabular-nums">Saved: {formatINR(goal.currentAmountPaise)}</span>
                    <span className="text-slate-500 tabular-nums">Remaining: {formatINR(remaining)}</span>
                  </div>

                  {estText && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      {estText === 'Goal achieved'
                        ? 'Target reached!'
                        : `Est. completion based on contribution rate: ${estText}`}
                    </p>
                  )}
                  {goal.notes && <p className="text-xs text-slate-400">{goal.notes}</p>}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    Goal: {formatINR(goal.targetAmountPaise)}
                  </span>
                  <div className="flex items-center gap-2">
                    {canEditFinance && (
                      <button
                        onClick={() => {
                          setActiveGoal(goal);
                          setContribDate(today);
                          setFromAccountId(state.accounts[0]?.id || '');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold"
                      >
                        + Add Contribution
                      </button>
                    )}
                    {isOwner && (
                      <button
                        onClick={async () => {
                          await deleteSavingsGoal(goal.id);
                          showToast('Savings goal deleted.', 'info');
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                        aria-label="Delete savings goal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Contribution Modal */}
      {activeGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleContribute}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Add Contribution: {activeGoal.name}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={contribAmountStr}
                  onChange={(e) => setContribAmountStr(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={contribDate}
                  onChange={(e) => setContribDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">From Account</label>
              <select
                value={fromAccountId}
                onChange={(e) => setFromAccountId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isInternalTransfer}
                onChange={(e) => setIsInternalTransfer(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded text-teal-600"
              />
              <span>
                Internal account transfer (moves funds from selected account to goal without counting as a new expense or income)
              </span>
            </label>
            <div>
              <label className="block text-xs font-medium mb-1">Notes</label>
              <input
                type="text"
                value={contribNotes}
                onChange={(e) => setContribNotes(e.target.value)}
                placeholder="Optional note"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setActiveGoal(null)} className="px-4 py-2 rounded-xl border text-xs font-medium">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingContrib}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold disabled:opacity-60"
              >
                {submittingContrib ? 'Saving...' : 'Save Contribution'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
