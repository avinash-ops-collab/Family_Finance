import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Image as ImageIcon, Pencil, Search, Trash2 } from 'lucide-react';
import { DEFAULT_EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS, INCOME_CATEGORIES } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { ExpensePaymentMethod, ExpenseTransaction, IncomeTransaction } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, formatShortDateIN, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';
import { getLocalReceipt } from '../../utils/receiptStore';

type UnifiedRow =
  | { kind: 'income'; id: string; date: string; title: string; category: string; memberId: string; memberName: string; method: string; amountPaise: number; notes: string; raw: IncomeTransaction }
  | { kind: 'expense'; id: string; date: string; title: string; category: string; memberId: string; memberName: string; method: string; amountPaise: number; notes: string; raw: ExpenseTransaction };

export const TransactionsView: React.FC = () => {
  const {
    state,
    selectedMonthKey,
    canEditFinance,
    updateExpense,
    deleteExpense,
    updateIncome,
    deleteIncome,
    addInternalTransfer,
    showToast,
  } = useFinance();

  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [scopeFilter, setScopeFilter] = useState<'month' | 'year' | 'all'>('month');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [memberFilter, setMemberFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amt-desc' | 'amt-asc'>('date-desc');

  const [editingRow, setEditingRow] = useState<UnifiedRow | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMethod, setEditMethod] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<UnifiedRow | null>(null);
  const [receiptModalUrl, setReceiptModalUrl] = useState<string | null>(null);

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [fromAcc, setFromAcc] = useState(() => state.accounts[0]?.id || '');
  const [toAcc, setToAcc] = useState(() => state.accounts[1]?.id || '');
  const [transferAmt, setTransferAmt] = useState('');
  const [transferDate, setTransferDate] = useState(() => getTodayDateStr(state.family?.timezone));
  const [transferNotes, setTransferNotes] = useState('');

  const rows = useMemo<UnifiedRow[]>(() => {
    const yearPrefix = selectedMonthKey.slice(0, 4);
    const list: UnifiedRow[] = [];

    if (typeFilter === 'all' || typeFilter === 'income') {
      for (const i of state.incomes) {
        list.push({
          kind: 'income',
          id: i.id,
          date: i.date,
          title: i.title,
          category: i.category,
          memberId: i.receivedById,
          memberName: i.receivedByName,
          method: i.paymentMethod,
          amountPaise: i.amountPaise,
          notes: i.notes,
          raw: i,
        });
      }
    }

    if (typeFilter === 'all' || typeFilter === 'expense') {
      for (const e of state.expenses) {
        list.push({
          kind: 'expense',
          id: e.id,
          date: e.date,
          title: e.name,
          category: e.category,
          memberId: e.paidById,
          memberName: e.paidByName,
          method: e.paymentMethod,
          amountPaise: e.amountPaise,
          notes: e.notes,
          raw: e,
        });
      }
    }

    const filtered = list.filter((r) => {
      if (scopeFilter === 'month' && !r.date.startsWith(selectedMonthKey)) return false;
      if (scopeFilter === 'year' && !r.date.startsWith(yearPrefix)) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (memberFilter !== 'All' && r.memberId !== memberFilter) return false;
      if (methodFilter !== 'All' && r.method !== methodFilter) return false;
      if (
        search &&
        !r.title.toLowerCase().includes(search.toLowerCase()) &&
        !r.category.toLowerCase().includes(search.toLowerCase()) &&
        !r.notes.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'date-desc') return b.date.localeCompare(a.date);
      if (sortBy === 'date-asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amt-desc') return b.amountPaise - a.amountPaise;
      return a.amountPaise - b.amountPaise;
    });

    return filtered;
  }, [state.incomes, state.expenses, typeFilter, scopeFilter, selectedMonthKey, dateFilter, categoryFilter, memberFilter, methodFilter, search, sortBy]);

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>([
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => c.name),
      ...state.customCategories.map((c) => c.name),
      ...INCOME_CATEGORIES,
    ]);
    return Array.from(set);
  }, [state.customCategories]);

  const openEdit = (row: UnifiedRow) => {
    setEditingRow(row);
    setEditTitle(row.title);
    setEditAmount(String(paiseToRupees(row.amountPaise)));
    setEditCategory(row.category);
    setEditDate(row.date);
    setEditMethod(row.method);
    setEditNotes(row.notes);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const paise = rupeesToPaise(editAmount);
    if (paise <= 0) {
      showToast('Amount must be greater than ₹0.', 'error');
      return;
    }
    if (editingRow.kind === 'expense') {
      await updateExpense(editingRow.id, {
        name: editTitle.trim(),
        amountPaise: paise,
        category: editCategory,
        date: editDate,
        paymentMethod: editMethod as ExpensePaymentMethod,
        notes: editNotes.trim(),
      });
    } else {
      await updateIncome(editingRow.id, {
        title: editTitle.trim(),
        amountPaise: paise,
        category: editCategory,
        date: editDate,
        notes: editNotes.trim(),
      });
    }
    setEditingRow(null);
    showToast('Transaction updated.', 'success');
  };

  const handleViewReceipt = async (expenseId: string) => {
    const url = await getLocalReceipt(expenseId);
    if (!url) {
      showToast('Receipt image is stored on the original device that uploaded it.', 'info');
      return;
    }
    setReceiptModalUrl(url);
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fromAcc === toAcc) {
      showToast('Choose two different accounts.', 'error');
      return;
    }
    const paise = rupeesToPaise(transferAmt);
    if (paise <= 0) {
      showToast('Enter a valid transfer amount.', 'error');
      return;
    }
    await addInternalTransfer({
      fromAccountId: fromAcc,
      toAccountId: toAcc,
      amountPaise: paise,
      date: transferDate,
      notes: transferNotes.trim() || 'Internal account transfer',
    });
    setShowTransferModal(false);
    setTransferAmt('');
    setTransferNotes('');
    showToast('Internal transfer recorded (does not count as income or expense).', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Transaction History</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Search, filter, edit, or audit all family incomes, expenses, and internal transfers
          </p>
        </div>

        {canEditFinance && state.accounts.length >= 2 && (
          <button
            onClick={() => setShowTransferModal(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeftRight className="w-4 h-4 text-teal-600" />
            Internal Account Transfer
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transactions..."
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </div>
        <select
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value as 'month' | 'year' | 'all')}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        >
          <option value="month">Selected Month ({selectedMonthKey})</option>
          <option value="year">Selected Year ({selectedMonthKey.slice(0, 4)})</option>
          <option value="all">All Time</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        >
          <option value="all">Income & Expenses</option>
          <option value="expense">Expenses Only</option>
          <option value="income">Income Only</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        >
          <option value="date-desc">Newest First</option>
          <option value="date-asc">Oldest First</option>
          <option value="amt-desc">Highest Amount</option>
          <option value="amt-asc">Lowest Amount</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        >
          <option value="All">All Categories</option>
          {allCategoryNames.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        >
          <option value="All">All Members</option>
          {activeMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        >
          <option value="All">All Payment Methods</option>
          {EXPENSE_PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        />
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold text-slate-500">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Description</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Member</th>
              <th className="py-3 px-4">Method</th>
              <th className="py-3 px-4 text-right">Amount</th>
              {canEditFinance && <th className="py-3 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  No transactions match your filters.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={`${r.kind}_${r.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 tabular-nums whitespace-nowrap">{formatShortDateIN(r.date)}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                    {r.title}
                    {r.kind === 'expense' && r.raw.receiptName && (
                      <button
                        onClick={() => handleViewReceipt(r.id)}
                        className="ml-2 inline-flex items-center gap-1 text-[11px] text-teal-600 font-normal hover:underline"
                      >
                        <ImageIcon className="w-3 h-3" /> Receipt
                      </button>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{r.category}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{r.memberName}</td>
                  <td className="py-3 px-4 text-slate-500">{r.method}</td>
                  <td
                    className={`py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                      r.kind === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {r.kind === 'income' ? '+' : '-'}
                    {formatINR(r.amountPaise)}
                  </td>
                  {canEditFinance && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(r)}
                        aria-label="Edit transaction"
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 mr-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete(r)}
                        aria-label="Delete transaction"
                        className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {rows.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
            No transactions match your filters.
          </div>
        ) : (
          rows.map((r) => (
            <div
              key={`mob_${r.kind}_${r.id}`}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{r.title}</p>
                <p className="text-xs text-slate-500 truncate">
                  {r.category} · {formatShortDateIN(r.date)} · {r.memberName}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-sm font-bold tabular-nums ${
                    r.kind === 'income' ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {r.kind === 'income' ? '+' : '-'}
                  {formatINR(r.amountPaise)}
                </span>
                {canEditFinance && (
                  <button onClick={() => openEdit(r)} className="p-2 text-slate-400">
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Internal Transfers History */}
      {state.transfers.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold mb-3">Internal Account Transfers (Excluded from Income & Expenses)</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {state.transfers.map((tr) => {
              const fromName = state.accounts.find((a) => a.id === tr.fromAccountId)?.name || 'Account';
              const toName = state.accounts.find((a) => a.id === tr.toAccountId)?.name || 'Account';
              return (
                <div key={tr.id} className="py-2.5 flex items-center justify-between">
                  <span>
                    <strong>{fromName}</strong> → <strong>{toName}</strong> · {formatShortDateIN(tr.date)}
                    {tr.notes ? ` · ${tr.notes}` : ''}
                  </span>
                  <span className="font-bold tabular-nums">{formatINR(tr.amountPaise)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Edit {editingRow.kind === 'income' ? 'Income' : 'Expense'}</h3>
            <div>
              <label className="block text-xs font-medium mb-1">Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {(editingRow.kind === 'income' ? INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES.map((c) => c.name)).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Notes</label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingRow(null)} className="px-4 py-2 rounded-xl border text-xs font-medium">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold">Delete Transaction?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Delete <strong>{confirmDelete.title}</strong> ({formatINR(confirmDelete.amountPaise)})? All reports and balances will recalculate.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-xl border text-xs font-medium">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (confirmDelete.kind === 'expense') await deleteExpense(confirmDelete.id);
                  else await deleteIncome(confirmDelete.id);
                  setConfirmDelete(null);
                  showToast('Transaction deleted.', 'info');
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Internal Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleTransferSubmit}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Internal Account Transfer</h3>
            <p className="text-xs text-slate-500">Moves balance between family accounts without counting as income or expense.</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">From Account</label>
                <select
                  value={fromAcc}
                  onChange={(e) => setFromAcc(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">To Account</label>
                <select
                  value={toAcc}
                  onChange={(e) => setToAcc(e.target.value)}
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={transferAmt}
                  onChange={(e) => setTransferAmt(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Notes</label>
              <input
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="e.g. ATM cash withdrawal"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowTransferModal(false)} className="px-4 py-2 rounded-xl border text-xs font-medium">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold">
                Transfer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt Preview */}
      {receiptModalUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setReceiptModalUrl(null)}>
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-2xl p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <img src={receiptModalUrl} alt="Expense receipt" className="w-full max-h-[70vh] object-contain rounded-xl" />
            <button onClick={() => setReceiptModalUrl(null)} className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
