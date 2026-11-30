import React, { useMemo, useState } from 'react';
import { Camera, Check, Delete, Sparkles, Upload } from 'lucide-react';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  QUICK_EXPENSE_AMOUNTS_INR,
} from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { ExpensePaymentMethod } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, getTodayDateStr, rupeesToPaise } from '../../utils/inr';
import { compressImageToDataUrl, saveLocalReceipt } from '../../utils/receiptStore';
import { getApiUrl } from '../../utils/capacitorBridge';

interface AddExpenseViewProps {
  initialDate?: string;
  onSaved?: () => void;
}

export const AddExpenseView: React.FC<AddExpenseViewProps> = ({ initialDate, onSaved }) => {
  const { state, currentMember, addExpense, showToast, canEditFinance } = useFinance();
  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);

  const allCategories = useMemo(() => {
    const custom = state.customCategories.map((c) => ({
      name: c.name,
      subcategories: c.subcategories,
    }));
    return [...DEFAULT_EXPENSE_CATEGORIES, ...custom];
  }, [state.customCategories]);

  const [mode, setMode] = useState<'quick' | 'detailed'>('quick');
  const [amountStr, setAmountStr] = useState('100');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [subcategory, setSubcategory] = useState('Staples & Grains');
  const [date, setDate] = useState(() => initialDate || getTodayDateStr(state.family?.timezone));
  const [paidById, setPaidById] = useState(() => currentMember?.id || activeMembers[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('UPI');
  const [accountId, setAccountId] = useState(() => state.accounts[1]?.id || state.accounts[0]?.id || '');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedCategoryObj = allCategories.find((c) => c.name === category);
  const subcategories = selectedCategoryObj?.subcategories ?? [];

  const handleCategoryChange = (catName: string) => {
    setCategory(catName);
    const found = allCategories.find((c) => c.name === catName);
    setSubcategory(found?.subcategories[0] ?? '');
  };

  const handleKeypad = (key: string) => {
    if (key === 'backspace') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === 'clear') {
      setAmountStr('0');
      return;
    }
    if (key === '.' && amountStr.includes('.')) return;
    setAmountStr((prev) => (prev === '0' && key !== '.' ? key : prev + key));
  };

  const handleReceiptSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setReceiptName(file.name);
      setReceiptDataUrl(compressed);
      showToast('Receipt attached locally.', 'info');
    } catch {
      showToast('Could not process receipt image.', 'error');
    }
  };

  const handleScanReceiptAI = async () => {
    if (!receiptDataUrl) return;
    setScanningReceipt(true);
    try {
      const resp = await fetch(getApiUrl('/api/ai/scan-receipt'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: receiptDataUrl, mimeType: 'image/jpeg' }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Receipt scan failed.');
      if (data.amountINR) setAmountStr(String(data.amountINR));
      if (data.name) setName(String(data.name));
      if (data.merchant) setMerchant(String(data.merchant));
      if (data.description) setDescription(String(data.description));
      if (data.date && /^\d{4}-\d{2}-\d{2}$/.test(data.date)) setDate(data.date);
      if (data.category && allCategories.some((c) => c.name === data.category)) {
        handleCategoryChange(data.category);
      }
      showToast('Receipt fields extracted! Review and save.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Receipt OCR unavailable.', 'error');
    } finally {
      setScanningReceipt(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEditFinance) {
      showToast('Viewer role cannot add expenses.', 'error');
      return;
    }
    const paise = rupeesToPaise(amountStr);
    if (paise <= 0) {
      showToast('Please enter a valid amount greater than ₹0.', 'error');
      return;
    }

    const member = activeMembers.find((m) => m.id === paidById) || currentMember || activeMembers[0];
    const expenseTitle = name.trim() || category;

    setSaving(true);
    try {
      const expenseId = await addExpense({
        name: expenseTitle,
        amountPaise: paise,
        category,
        subcategory,
        date,
        paidById: member?.id || 'owner',
        paidByName: member?.name || 'Member',
        paymentMethod,
        accountId: accountId || state.accounts[0]?.id || '',
        merchant: merchant.trim(),
        description: description.trim(),
        notes: notes.trim(),
        receiptName,
      });
      if (receiptDataUrl) {
        await saveLocalReceipt(expenseId, receiptDataUrl);
      }
      showToast(`Saved expense: ${expenseTitle} (${formatINR(paise)})`, 'success');
      setName('');
      setAmountStr('0');
      setMerchant('');
      setDescription('');
      setNotes('');
      setReceiptName('');
      setReceiptDataUrl(null);
      if (onSaved) onSaved();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save expense.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!canEditFinance) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center">
        <h2 className="text-lg font-bold">View-Only Access</h2>
        <p className="mt-2 text-sm text-slate-500">Child / Viewer members cannot record new expense transactions.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Record Household Expense</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All amounts in Indian Rupees (₹ INR) · Automatically updates dashboard & budgets
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setMode('quick')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'quick' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Quick Entry
          </button>
          <button
            type="button"
            onClick={() => setMode('detailed')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'detailed' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Full Form
          </button>
        </div>
      </div>

      {mode === 'quick' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Amount + Keypad */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Amount (INR ₹)</p>
              <div className="mt-1 flex items-baseline gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="text-2xl font-bold text-slate-400">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value.replace(/[^\d.]/g, ''))}
                  className="w-full bg-transparent text-3xl font-bold tabular-nums focus:outline-none"
                />
              </div>
            </div>

            {/* Suggested Amount Buttons */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {QUICK_EXPENSE_AMOUNTS_INR.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountStr(String(amt))}
                  className={`min-h-[40px] rounded-xl border text-xs font-bold tabular-nums transition ${
                    amountStr === String(amt)
                      ? 'bg-slate-900 dark:bg-teal-600 text-white border-transparent'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  ₹{amt.toLocaleString('en-IN')}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmountStr('0')}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Custom
              </button>
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKeypad(k)}
                  className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-base font-bold flex items-center justify-center transition active:scale-[0.98]"
                >
                  {k === 'backspace' ? <Delete className="w-5 h-5" /> : k}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Category & One-Tap Save */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Expense Name (Optional — defaults to category)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`e.g. ${category}`}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Quick Category Selection
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-1">
                  {allCategories.slice(0, 15).map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => handleCategoryChange(cat.name)}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-medium text-left truncate transition ${
                        category === cat.name
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Paid By</label>
                  <select
                    value={paidById}
                    onChange={(e) => setPaidById(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    {activeMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Method</label>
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
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Account</label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    {state.accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving...' : `Save Expense (${formatINR(rupeesToPaise(amountStr))})`}
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Expense Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Monthly Groceries at DMart"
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
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {allCategories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Subcategory</label>
              <input
                type="text"
                list="subcat-suggestions"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Optional subcategory"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <datalist id="subcat-suggestions">
                {subcategories.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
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
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Paid By *</label>
              <select
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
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
                onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {EXPENSE_PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Account</label>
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

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Shop / Merchant Name</label>
              <input
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g. Reliance Fresh, Apollo Pharmacy"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief details"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          {/* Optional Receipt Upload + AI Scanner */}
          <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Optional Receipt Photo</p>
                <p className="text-[11px] text-slate-500">Saved locally on device. Camera or gallery supported.</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  Gallery
                  <input type="file" accept="image/*" onChange={handleReceiptSelect} className="hidden" />
                </label>
                <label className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Camera className="w-3.5 h-3.5" />
                  Camera
                  <input type="file" accept="image/*" capture="environment" onChange={handleReceiptSelect} className="hidden" />
                </label>
              </div>
            </div>
            {receiptDataUrl && (
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <img src={receiptDataUrl} alt="Receipt preview" className="w-12 h-12 rounded-lg object-cover border" />
                  <span className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[180px]">{receiptName}</span>
                </div>
                <button
                  type="button"
                  disabled={scanningReceipt}
                  onClick={handleScanReceiptAI}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {scanningReceipt ? 'Scanning...' : 'Extract Details with AI'}
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition disabled:opacity-60"
          >
            {saving ? 'Saving Expense...' : 'Save Expense'}
          </button>
        </form>
      )}
    </div>
  );
};
