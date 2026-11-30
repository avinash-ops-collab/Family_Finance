import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import { BILL_CATEGORIES, BILL_FREQUENCIES, EXPENSE_PAYMENT_METHODS } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { Bill, BillFrequency, ExpensePaymentMethod } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, formatShortDateIN, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';

type BillTab = 'unpaid' | 'overdue' | 'paid';

export const BillsView: React.FC = () => {
  const {
    state,
    currentMember,
    addBill,
    updateBill,
    payBill,
    deleteBill,
    showToast,
    canEditFinance,
  } = useFinance();

  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);
  const today = getTodayDateStr(state.family?.timezone);

  const [activeTab, setActiveTab] = useState<BillTab>('unpaid');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState(BILL_CATEGORIES[0]);
  const [dueDate, setDueDate] = useState(today);
  const [frequency, setFrequency] = useState<BillFrequency>('Monthly');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('09:00');
  const [paidById, setPaidById] = useState(() => currentMember?.id || activeMembers[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Mark as Paid modal
  const [payingBill, setPayingBill] = useState<Bill | null>(null);
  const [paidDate, setPaidDate] = useState(today);
  const [createExpense, setCreateExpense] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('UPI');
  const [accountId, setAccountId] = useState(() => state.accounts[1]?.id || state.accounts[0]?.id || '');
  const [payerId, setPayerId] = useState(() => currentMember?.id || activeMembers[0]?.id || '');
  const [payingSubmitting, setPayingSubmitting] = useState(false);

  const lists = useMemo(() => {
    const unpaid = state.bills
      .filter((b) => b.status === 'unpaid' && b.dueDate >= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const overdue = state.bills
      .filter((b) => b.status === 'unpaid' && b.dueDate < today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const paid = state.bills
      .filter((b) => b.status === 'paid')
      .sort((a, b) => (b.paidDate || b.dueDate).localeCompare(a.paidDate || a.dueDate));
    const totalPendingPaise = state.bills
      .filter((b) => b.status === 'unpaid')
      .reduce((s, b) => s + b.amountPaise, 0);
    return { unpaid, overdue, paid, totalPendingPaise };
  }, [state.bills, today]);

  const visibleBills = lists[activeTab];

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAmountStr('');
    setCategory(BILL_CATEGORIES[0]);
    setDueDate(today);
    setFrequency('Monthly');
    setReminderDate('');
    setReminderTime('09:00');
    setPaidById(currentMember?.id || activeMembers[0]?.id || '');
    setNotes('');
    setShowForm(false);
  };

  const startEdit = (b: Bill) => {
    setEditingId(b.id);
    setName(b.name);
    setAmountStr(String(paiseToRupees(b.amountPaise)));
    setCategory(b.category);
    setDueDate(b.dueDate);
    setFrequency(b.frequency);
    setReminderDate(b.reminderDate);
    setReminderTime(b.reminderTime || '09:00');
    setPaidById(b.paidById);
    setNotes(b.notes);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = rupeesToPaise(amountStr);
    if (!name.trim() || amountPaise <= 0 || saving) {
      showToast('Enter a valid bill name and amount in ₹.', 'error');
      return;
    }
    const member = activeMembers.find((m) => m.id === paidById) || currentMember || activeMembers[0];
    setSaving(true);
    try {
      if (editingId) {
        await updateBill(editingId, {
          name: name.trim(),
          amountPaise,
          category,
          dueDate,
          frequency,
          reminderDate,
          reminderTime,
          paidById: member?.id || 'owner',
          paidByName: member?.name || 'Member',
          notes: notes.trim(),
        });
        showToast('Bill updated.', 'success');
      } else {
        await addBill({
          name: name.trim(),
          amountPaise,
          category,
          dueDate,
          frequency,
          reminderDate,
          reminderTime,
          paidById: member?.id || 'owner',
          paidByName: member?.name || 'Member',
          notes: notes.trim(),
        });
        showToast(`Added bill: ${name.trim()} (${formatINR(amountPaise)})`, 'success');
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const openPayModal = (bill: Bill) => {
    setPayingBill(bill);
    setPaidDate(today);
    setCreateExpense(true);
    setPayerId(bill.paidById || currentMember?.id || activeMembers[0]?.id || '');
    setAccountId(state.accounts[1]?.id || state.accounts[0]?.id || '');
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBill || payingSubmitting) return;
    const member = activeMembers.find((m) => m.id === payerId) || currentMember || activeMembers[0];
    setPayingSubmitting(true);
    try {
      await payBill({
        bill: payingBill,
        paidDate,
        createExpense,
        paymentMethod,
        accountId: accountId || state.accounts[0]?.id || '',
        paidById: member?.id || 'owner',
        paidByName: member?.name || 'Member',
      });
      showToast(
        createExpense
          ? `Paid "${payingBill.name}" and recorded 1 expense (${formatINR(payingBill.amountPaise)}).`
          : `Marked "${payingBill.name}" as paid.`,
        'success'
      );
      setPayingBill(null);
    } finally {
      setPayingSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Bills & Recurring Payments</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total unpaid & overdue: <span className="font-semibold tabular-nums">{formatINR(lists.totalPendingPaise)}</span>
          </p>
        </div>
        {canEditFinance && (
          <button
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Add Bill'}
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && canEditFinance && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{editingId ? 'Edit Bill' : 'Add Bill / Recurring Payment'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Bill Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. BESCOM Electricity Bill"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="e.g. 2400"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {BILL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as BillFrequency)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {BILL_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Paid By</label>
              <select
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Reminder Date</label>
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Reminder Time</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Consumer number or autopay note"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold"
            >
              {saving ? 'Saving...' : editingId ? 'Update Bill' : 'Save Bill'}
            </button>
            <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-xs font-medium">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'unpaid', label: 'Upcoming Unpaid', count: lists.unpaid.length },
            { id: 'overdue', label: 'Overdue', count: lists.overdue.length, alert: lists.overdue.length > 0 },
            { id: 'paid', label: 'Paid History', count: lists.paid.length },
          ] as { id: BillTab; label: string; count: number; alert?: boolean }[]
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
            {tab.label}{' '}
            <span className={tab.alert && activeTab !== tab.id ? 'text-red-600 font-bold' : 'opacity-75'}>
              ({tab.count})
            </span>
          </button>
        ))}
      </div>

      {/* Bills List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
        {visibleBills.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            <Receipt className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No bills in this view.
          </div>
        ) : (
          visibleBills.map((bill) => {
            const isOverdue = bill.status === 'unpaid' && bill.dueDate < today;
            return (
              <div key={bill.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{bill.name}</p>
                    {isOverdue && <span className="text-[11px] font-semibold text-red-600">Overdue</span>}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {bill.category} · {bill.frequency} ·{' '}
                    {bill.status === 'paid'
                      ? `Paid ${formatShortDateIN(bill.paidDate || bill.dueDate)}`
                      : `Due ${formatShortDateIN(bill.dueDate)}`}{' '}
                    · {bill.paidByName}
                  </p>
                  {bill.notes && <p className="text-xs text-slate-400 mt-0.5">{bill.notes}</p>}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-base font-bold tabular-nums">{formatINR(bill.amountPaise)}</span>
                  {bill.status === 'unpaid' && canEditFinance && (
                    <button
                      onClick={() => openPayModal(bill)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Mark as Paid
                    </button>
                  )}
                  {canEditFinance && (
                    <>
                      {bill.status === 'unpaid' && (
                        <button
                          onClick={() => startEdit(bill)}
                          className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          aria-label="Edit bill"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          await deleteBill(bill.id);
                          showToast('Bill removed.', 'info');
                        }}
                        className="p-2 text-red-500 hover:text-red-700"
                        aria-label="Delete bill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Mark as Paid Modal */}
      {payingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmPay}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Pay Bill: {payingBill.name}</h3>
            <p className="text-xs text-slate-500">
              Amount: <strong className="tabular-nums text-slate-900 dark:text-slate-100">{formatINR(payingBill.amountPaise)}</strong>
              {payingBill.frequency !== 'One-time' && ` · Next ${payingBill.frequency.toLowerCase()} cycle will be auto-scheduled.`}
            </p>

            <div>
              <label className="block text-xs font-medium mb-1">Paid Date *</label>
              <input
                type="date"
                required
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={createExpense}
                onChange={(e) => setCreateExpense(e.target.checked)}
                className="w-4 h-4 rounded text-teal-600"
              />
              Record as Expense Transaction (prevents duplicate entry)
            </label>

            {createExpense && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                    className="w-full min-h-[40px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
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
                    className="w-full min-h-[40px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    {state.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Paid By</label>
                  <select
                    value={payerId}
                    onChange={(e) => setPayerId(e.target.value)}
                    className="w-full min-h-[40px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    {activeMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayingBill(null)} className="px-4 py-2 rounded-xl border text-xs font-medium">
                Cancel
              </button>
              <button
                type="submit"
                disabled={payingSubmitting}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold disabled:opacity-60"
              >
                {payingSubmitting ? 'Saving...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
