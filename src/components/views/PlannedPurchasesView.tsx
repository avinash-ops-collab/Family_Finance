import React, { useMemo, useState } from 'react';
import { Check, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { DEFAULT_EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS, PRIORITY_LEVELS } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { ExpensePaymentMethod, PlannedPurchase, PriorityLevel } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, formatShortDateIN, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';

export const PlannedPurchasesView: React.FC = () => {
  const {
    state,
    currentMember,
    addPlannedPurchase,
    markPlannedPurchasePurchased,
    deletePlannedPurchase,
    showToast,
    canEditFinance,
  } = useFinance();
  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);
  const today = getTodayDateStr(state.family?.timezone);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Shopping');
  const [estimatedStr, setEstimatedStr] = useState('');
  const [plannedDate, setPlannedDate] = useState(today);
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [memberId, setMemberId] = useState(() => currentMember?.id || activeMembers[0]?.id || '');
  const [notes, setNotes] = useState('');

  // Mark as Purchased Modal
  const [completingItem, setCompletingItem] = useState<PlannedPurchase | null>(null);
  const [actualStr, setActualStr] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('UPI');
  const [accountId, setAccountId] = useState(() => state.accounts[1]?.id || state.accounts[0]?.id || '');
  const [purchaseCategory, setPurchaseCategory] = useState('');
  const [submittingPurchase, setSubmittingPurchase] = useState(false);

  const plannedTotalPaise = useMemo(
    () => state.plannedPurchases.filter((p) => p.status === 'planned').reduce((s, p) => s + p.estimatedPaise, 0),
    [state.plannedPurchases]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = activeMembers.find((m) => m.id === memberId) || currentMember || activeMembers[0];
    await addPlannedPurchase({
      name: name.trim(),
      category,
      estimatedPaise: rupeesToPaise(estimatedStr),
      plannedDate,
      priority,
      memberId: member?.id || 'owner',
      memberName: member?.name || 'Member',
      notes: notes.trim(),
    });
    showToast(`Added planned purchase: ${name.trim()}`, 'success');
    setName('');
    setEstimatedStr('');
    setNotes('');
    setShowForm(false);
  };

  const openMarkPurchased = (pp: PlannedPurchase) => {
    setCompletingItem(pp);
    setActualStr(String(paiseToRupees(pp.estimatedPaise)));
    setPurchaseDate(today);
    setPurchaseCategory(pp.category);
  };

  const handleConfirmPurchased = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingItem || submittingPurchase) return;
    const actualPaise = rupeesToPaise(actualStr);
    if (actualPaise <= 0) {
      showToast('Enter the actual amount paid in ₹.', 'error');
      return;
    }
    const member = currentMember || activeMembers[0];
    setSubmittingPurchase(true);
    try {
      await markPlannedPurchasePurchased({
        purchase: completingItem,
        actualPaise,
        purchaseDate,
        paymentMethod,
        accountId: accountId || state.accounts[0]?.id || '',
        category: purchaseCategory || completingItem.category,
        paidById: member?.id || 'owner',
        paidByName: member?.name || 'Member',
      });
      showToast(`Purchase confirmed! Created 1 actual expense of ${formatINR(actualPaise)}.`, 'success');
      setCompletingItem(null);
    } finally {
      setSubmittingPurchase(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Planned Purchases</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Estimated amounts ({formatINR(plannedTotalPaise)} pending) never affect actual expenses until marked purchased.
          </p>
        </div>
        {canEditFinance && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Plan Future Purchase'}
          </button>
        )}
      </div>

      {showForm && canEditFinance && (
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Purchase Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Buy school shoes"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Estimated Cost (₹) *</label>
              <input
                type="number"
                min="1"
                required
                value={estimatedStr}
                onChange={(e) => setEstimatedStr(e.target.value)}
                placeholder="e.g. 1500"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Planned Purchase Date *</label>
              <input
                type="date"
                required
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {PRIORITY_LEVELS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Family Member</label>
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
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
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-semibold">
            Save Planned Purchase
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.plannedPurchases.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
            No planned purchases yet. Plan upcoming purchases here without affecting your current balance.
          </div>
        ) : (
          state.plannedPurchases.map((pp) => (
            <div
              key={pp.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-purple-600 shrink-0" />
                    <h3 className="text-sm font-bold">{pp.name}</h3>
                  </div>
                  <span className="text-xs font-semibold capitalize text-slate-500">{pp.status}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {pp.category} · {pp.priority} · Planned {formatShortDateIN(pp.plannedDate)} · {pp.memberName}
                </p>
                {pp.notes && <p className="text-xs text-slate-400 mt-1">{pp.notes}</p>}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-400">{pp.status === 'purchased' ? 'Actual Paid' : 'Estimated Cost'}</p>
                  <p className="text-base font-bold tabular-nums text-purple-600 dark:text-purple-400">
                    {formatINR(pp.status === 'purchased' ? pp.actualPaise : pp.estimatedPaise)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {pp.status === 'planned' && canEditFinance && (
                    <button
                      onClick={() => openMarkPurchased(pp)}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Mark as Purchased
                    </button>
                  )}
                  {canEditFinance && (
                    <button
                      onClick={async () => {
                        await deletePlannedPurchase(pp.id);
                        showToast('Planned purchase removed.', 'info');
                      }}
                      className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Mark as Purchased Modal */}
      {completingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmPurchased}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Confirm Purchase: {completingItem.name}</h3>
            <p className="text-xs text-slate-500">
              Creates exactly one actual expense transaction and updates your monthly budget, calendar, and reports.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Actual Amount Paid (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={actualStr}
                  onChange={(e) => setActualStr(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Purchase Date *</label>
                <input
                  type="date"
                  required
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {EXPENSE_PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Account</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={purchaseCategory}
                onChange={(e) => setPurchaseCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCompletingItem(null)} className="px-4 py-2 rounded-xl border text-xs font-medium">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingPurchase}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold disabled:opacity-60"
              >
                {submittingPurchase ? 'Recording...' : 'Confirm Purchase'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
