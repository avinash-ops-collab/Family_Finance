import React, { useMemo, useState } from 'react';
import { Check, Pencil, Search, Trash2 } from 'lucide-react';
import { INCOME_CATEGORIES, INCOME_PAYMENT_METHODS } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { IncomePaymentMethod, IncomeTransaction } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, formatShortDateIN, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';

interface AddIncomeViewProps {
  initialDate?: string;
  onSaved?: () => void;
}

export const AddIncomeView: React.FC<AddIncomeViewProps> = ({ initialDate, onSaved }) => {
  const { state, currentMember, addIncome, updateIncome, deleteIncome, showToast, canEditFinance } = useFinance();
  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState('Salary');
  const [date, setDate] = useState(() => initialDate || getTodayDateStr(state.family?.timezone));
  const [receivedById, setReceivedById] = useState(() => currentMember?.id || activeMembers[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState<IncomePaymentMethod>('Bank Transfer');
  const [accountId, setAccountId] = useState(() => state.accounts[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // History filters
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [filterMember, setFilterMember] = useState('All');
  const [filterDate, setFilterDate] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<IncomeTransaction | null>(null);

  const filteredIncomes = useMemo(() => {
    return state.incomes
      .filter((i) => {
        if (search && !i.title.toLowerCase().includes(search.toLowerCase()) && !i.notes.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        if (filterCat !== 'All' && i.category !== filterCat) return false;
        if (filterMember !== 'All' && i.receivedById !== filterMember) return false;
        if (filterDate && i.date !== filterDate) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.incomes, search, filterCat, filterMember, filterDate]);

  const startEdit = (inc: IncomeTransaction) => {
    setEditingId(inc.id);
    setTitle(inc.title);
    setAmountStr(String(paiseToRupees(inc.amountPaise)));
    setCategory(inc.category);
    setDate(inc.date);
    setReceivedById(inc.receivedById);
    setPaymentMethod(inc.paymentMethod);
    setAccountId(inc.accountId);
    setNotes(inc.notes);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAmountStr('');
    setNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFinance) {
      showToast('Viewer role cannot add or edit income.', 'error');
      return;
    }
    const paise = rupeesToPaise(amountStr);
    if (paise <= 0) {
      showToast('Enter an income amount greater than ₹0.', 'error');
      return;
    }
    const member = activeMembers.find((m) => m.id === receivedById) || currentMember || activeMembers[0];

    setSaving(true);
    try {
      if (editingId) {
        await updateIncome(editingId, {
          title: title.trim(),
          amountPaise: paise,
          category,
          date,
          receivedById: member?.id || 'owner',
          receivedByName: member?.name || 'Member',
          paymentMethod,
          accountId: accountId || state.accounts[0]?.id || '',
          notes: notes.trim(),
        });
        showToast('Income updated.', 'success');
      } else {
        await addIncome({
          title: title.trim(),
          amountPaise: paise,
          category,
          date,
          receivedById: member?.id || 'owner',
          receivedByName: member?.name || 'Member',
          paymentMethod,
          accountId: accountId || state.accounts[0]?.id || '',
          notes: notes.trim(),
        });
        showToast(`Recorded income: ${title.trim()} (${formatINR(paise)})`, 'success');
      }
      resetForm();
      if (onSaved && !editingId) onSaved();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save income.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Income Management</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Record household earnings in ₹ INR · Automatically updates dashboard savings & balances
        </p>
      </div>

      {canEditFinance && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{editingId ? 'Edit Income Entry' : 'Add Income'}</h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-slate-500 hover:underline">
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Income Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly Salary"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Amount (₹ INR) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="e.g. 80000"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Received By *</label>
              <select
                value={receivedById}
                onChange={(e) => setReceivedById(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as IncomePaymentMethod)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {INCOME_PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Deposit Account</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {state.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 transition disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : editingId ? 'Update Income' : 'Save Income'}
          </button>
        </form>
      )}

      {/* Income History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">Income History ({filteredIncomes.length})</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search income..."
                className="min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="All">All Categories</option>
              {INCOME_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={filterMember}
              onChange={(e) => setFilterMember(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="All">All Members</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>
        </div>

        {filteredIncomes.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">No income entries match your filters.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredIncomes.map((inc) => (
              <div key={inc.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{inc.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {inc.category} · {formatShortDateIN(inc.date)} · {inc.receivedByName} · {inc.paymentMethod}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatINR(inc.amountPaise)}
                  </span>
                  {canEditFinance && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEdit(inc)}
                        aria-label="Edit income"
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete(inc)}
                        aria-label="Delete income"
                        className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold">Delete Income Entry?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Remove <strong>{confirmDelete.title}</strong> ({formatINR(confirmDelete.amountPaise)})? Dashboard totals will recalculate automatically.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await deleteIncome(confirmDelete.id);
                  setConfirmDelete(null);
                  showToast('Income deleted.', 'info');
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
