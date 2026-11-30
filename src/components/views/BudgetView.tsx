import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Save, ShieldAlert } from 'lucide-react';
import { DEFAULT_EXPENSE_CATEGORIES } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import { computeMonthlySummary, getActiveMembers, getEffectiveBudget } from '../../utils/calculations';
import { formatINR, formatMonthLabel, getPreviousMonthKey, paiseToRupees, rupeesToPaise } from '../../utils/inr';

export const BudgetView: React.FC = () => {
  const { state, selectedMonthKey, isOwner, upsertMonthlyBudget, showToast } = useFinance();
  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);
  const summary = useMemo(() => computeMonthlySummary(state, selectedMonthKey), [state, selectedMonthKey]);
  const effectiveBudget = useMemo(() => getEffectiveBudget(state, selectedMonthKey), [state, selectedMonthKey]);

  const allCategories = useMemo(() => {
    const base = DEFAULT_EXPENSE_CATEGORIES.map((c) => c.name);
    const custom = state.customCategories.map((c) => c.name);
    return Array.from(new Set([...base, ...custom]));
  }, [state.customCategories]);

  const [totalBudgetStr, setTotalBudgetStr] = useState('');
  const [dailyLimitStr, setDailyLimitStr] = useState('');
  const [catLimitsStr, setCatLimitsStr] = useState<Record<string, string>>({});
  const [memberLimitsStr, setMemberLimitsStr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTotalBudgetStr(effectiveBudget ? String(paiseToRupees(effectiveBudget.totalBudgetPaise)) : '50000');
    setDailyLimitStr(effectiveBudget ? String(paiseToRupees(effectiveBudget.dailyLimitPaise)) : '2000');

    const cMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(effectiveBudget?.categoryLimits ?? {})) {
      if (v > 0) cMap[k] = String(paiseToRupees(v));
    }
    setCatLimitsStr(cMap);

    const mMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(effectiveBudget?.memberLimits ?? {})) {
      if (v > 0) mMap[k] = String(paiseToRupees(v));
    }
    setMemberLimitsStr(mMap);
  }, [effectiveBudget, selectedMonthKey]);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of summary.categoryBreakdown) {
      map.set(item.category, item.amountPaise);
    }
    return map;
  }, [summary.categoryBreakdown]);

  const spentByMember = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of summary.memberBreakdown) {
      map.set(item.memberId, item.amountPaise);
    }
    return map;
  }, [summary.memberBreakdown]);

  const getBarColor = (pct: number) => {
    if (pct > 100) return 'bg-red-600';
    if (pct >= 75) return 'bg-amber-500';
    return 'bg-emerald-600';
  };

  const handleCopyPrevMonth = () => {
    const prevKey = getPreviousMonthKey(selectedMonthKey);
    const prevBudget = state.budgets.find((b) => b.monthKey === prevKey);
    if (!prevBudget) {
      showToast(`No saved custom budget found for ${formatMonthLabel(prevKey)}.`, 'info');
      return;
    }
    setTotalBudgetStr(String(paiseToRupees(prevBudget.totalBudgetPaise)));
    setDailyLimitStr(String(paiseToRupees(prevBudget.dailyLimitPaise)));
    const nextCats: Record<string, string> = {};
    for (const [k, v] of Object.entries(prevBudget.categoryLimits ?? {})) {
      if (v > 0) nextCats[k] = String(paiseToRupees(v));
    }
    setCatLimitsStr(nextCats);
    const nextMems: Record<string, string> = {};
    for (const [k, v] of Object.entries(prevBudget.memberLimits ?? {})) {
      if (v > 0) nextMems[k] = String(paiseToRupees(v));
    }
    setMemberLimitsStr(nextMems);
    showToast(`Copied limits from ${formatMonthLabel(prevKey)}. Click Save Budget to apply.`, 'info');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      const categoryLimits: Record<string, number> = {};
      for (const [cat, val] of Object.entries(catLimitsStr)) {
        const p = rupeesToPaise(val);
        if (p > 0) categoryLimits[cat] = p;
      }
      const memberLimits: Record<string, number> = {};
      for (const [mid, val] of Object.entries(memberLimitsStr)) {
        const p = rupeesToPaise(val);
        if (p > 0) memberLimits[mid] = p;
      }
      await upsertMonthlyBudget({
        monthKey: selectedMonthKey,
        totalBudgetPaise: rupeesToPaise(totalBudgetStr),
        dailyLimitPaise: rupeesToPaise(dailyLimitStr),
        categoryLimits,
        memberLimits,
      });
      showToast(`Budget saved for ${formatMonthLabel(selectedMonthKey)}.`, 'success');
    } finally {
      setSaving(false);
    }
  };

  const overallPct = summary.budgetUtilizationPct;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Monthly Budget & Limits</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatMonthLabel(selectedMonthKey)} · Track family, category, and member limits in ₹
          </p>
        </div>
        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPrevMonth}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Previous Month
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        )}
      </div>

      {!isOwner && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-2xl p-4 flex items-center gap-3 text-xs text-amber-800 dark:text-amber-300">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          Only the Family Owner can edit monthly budgets. You have read-only access.
        </div>
      )}

      {/* Overall Monthly & Daily Limits */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Total Monthly Family Budget (₹)</label>
            <input
              type="number"
              min="0"
              disabled={!isOwner}
              value={totalBudgetStr}
              onChange={(e) => setTotalBudgetStr(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold tabular-nums disabled:opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily Spending Limit (₹)</label>
            <input
              type="number"
              min="0"
              disabled={!isOwner}
              value={dailyLimitStr}
              onChange={(e) => setDailyLimitStr(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold tabular-nums disabled:opacity-70"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium">
              Spent {formatINR(summary.totalExpensePaise)} of {formatINR(summary.monthlyBudgetPaise)}
            </span>
            <span className={`font-bold tabular-nums ${overallPct > 100 ? 'text-red-600' : 'text-slate-600 dark:text-slate-300'}`}>
              {overallPct.toFixed(0)}%
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all ${getBarColor(overallPct)}`}
              style={{ width: `${Math.min(100, overallPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Member-wise Budgets */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-bold">Family Member Limits</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeMembers.map((m) => {
            const limitPaise = rupeesToPaise(memberLimitsStr[m.id] || '0');
            const spentPaise = spentByMember.get(m.id) ?? 0;
            const pct = limitPaise > 0 ? (spentPaise / limitPaise) * 100 : 0;
            return (
              <div key={m.id} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{m.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {m.relation} · Spent {formatINR(spentPaise)}
                    </p>
                  </div>
                  <div className="w-32">
                    <input
                      type="number"
                      min="0"
                      disabled={!isOwner}
                      placeholder="Limit ₹"
                      value={memberLimitsStr[m.id] || ''}
                      onChange={(e) => setMemberLimitsStr((p) => ({ ...p, [m.id]: e.target.value }))}
                      className="w-full min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums text-right"
                    />
                  </div>
                </div>
                {limitPaise > 0 && (
                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full ${getBarColor(pct)}`} style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                    <p className="text-[11px] text-slate-500 text-right tabular-nums">{pct.toFixed(0)}% of {formatINR(limitPaise)}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Category-wise Budgets */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Category-wise Budgets</h2>
          <span className="text-[11px] text-slate-400">Green &lt;75% · Orange 75–100% · Red &gt;100%</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {allCategories.map((cat) => {
            const limitPaise = rupeesToPaise(catLimitsStr[cat] || '0');
            const spentPaise = spentByCategory.get(cat) ?? 0;
            const pct = limitPaise > 0 ? (spentPaise / limitPaise) * 100 : 0;
            return (
              <div key={cat} className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{cat}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">Spent: {formatINR(spentPaise)}</p>
                  </div>
                  <div className="w-28 shrink-0">
                    <input
                      type="number"
                      min="0"
                      disabled={!isOwner}
                      placeholder="Limit ₹"
                      value={catLimitsStr[cat] || ''}
                      onChange={(e) => setCatLimitsStr((p) => ({ ...p, [cat]: e.target.value }))}
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums text-right"
                    />
                  </div>
                </div>
                {limitPaise > 0 && (
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full ${getBarColor(pct)}`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </form>
  );
};
