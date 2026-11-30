import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BellRing,
  Download,
  Moon,
  Plus,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { downloadFamilyBackupJSON } from '../../firebase/firestoreService';
import type { FamilyAccount } from '../../types/finance';
import { computeAccountBalances } from '../../utils/calculations';
import { formatINR, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';

export const SettingsView: React.FC = () => {
  const {
    state,
    isOwner,
    canEditFinance,
    theme,
    toggleTheme,
    notificationPermission,
    requestNotificationPermission,
    updateFamilySettings,
    addAccount,
    addInternalTransfer,
    addCustomCategory,
    deleteCustomCategory,
    restoreBackup,
    showToast,
  } = useFinance();

  const today = getTodayDateStr(state.family?.timezone);
  const accountBalances = useMemo(() => computeAccountBalances(state), [state]);

  // Family settings form
  const [familyName, setFamilyName] = useState(state.family?.name || '');
  const [timezone, setTimezone] = useState(state.family?.timezone || 'Asia/Kolkata');
  const [monthlyBudgetStr, setMonthlyBudgetStr] = useState('');
  const [dailyLimitStr, setDailyLimitStr] = useState('');

  useEffect(() => {
    if (state.family) {
      setFamilyName(state.family.name);
      setTimezone(state.family.timezone || 'Asia/Kolkata');
      setMonthlyBudgetStr(String(paiseToRupees(state.family.monthlyBudgetPaise)));
      setDailyLimitStr(String(paiseToRupees(state.family.dailyLimitPaise)));
    }
  }, [state.family]);

  // New Account form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<FamilyAccount['type']>('bank');
  const [accOpeningStr, setAccOpeningStr] = useState('0');

  // Internal Account Transfer form
  const [fromAccId, setFromAccId] = useState(() => state.accounts[0]?.id || '');
  const [toAccId, setToAccId] = useState(() => state.accounts[1]?.id || state.accounts[0]?.id || '');
  const [trAmountStr, setTrAmountStr] = useState('');
  const [trDate, setTrDate] = useState(today);
  const [trNotes, setTrNotes] = useState('');

  // Custom Category form
  const [catName, setCatName] = useState('');
  const [catSubs, setCatSubs] = useState('');
  const [catColor, setCatColor] = useState('#0D9488');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    await updateFamilySettings({
      name: familyName.trim(),
      timezone: timezone.trim() || 'Asia/Kolkata',
      monthlyBudgetPaise: rupeesToPaise(monthlyBudgetStr || '0'),
      dailyLimitPaise: rupeesToPaise(dailyLimitStr || '0'),
    });
    showToast('Family settings updated.', 'success');
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFinance || !accName.trim()) return;
    await addAccount({
      name: accName.trim(),
      type: accType,
      openingBalancePaise: rupeesToPaise(accOpeningStr || '0'),
    });
    showToast(`Added account: ${accName.trim()}`, 'success');
    setAccName('');
    setAccOpeningStr('0');
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = rupeesToPaise(trAmountStr);
    if (!canEditFinance || !fromAccId || !toAccId || fromAccId === toAccId || amountPaise <= 0) {
      showToast('Select two different accounts and a valid ₹ amount.', 'error');
      return;
    }
    await addInternalTransfer({
      fromAccountId: fromAccId,
      toAccountId: toAccId,
      amountPaise,
      date: trDate,
      notes: trNotes.trim(),
    });
    showToast(`Transferred ${formatINR(amountPaise)} internally (not counted as expense/income).`, 'success');
    setTrAmountStr('');
    setTrNotes('');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFinance || !catName.trim()) return;
    await addCustomCategory({
      name: catName.trim(),
      subcategories: catSubs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      color: catColor,
    });
    showToast(`Added custom category: ${catName.trim()}`, 'success');
    setCatName('');
    setCatSubs('');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await restoreBackup(text);
      showToast(`Backup restored (${count} records synced).`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to restore backup file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings, Accounts & Backup</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Household preferences, Indian Rupee (₹) accounts, custom categories, JSON backup & Android build guide
        </p>
      </div>

      {/* Household Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <h2 className="text-sm font-bold">Family Profile & Defaults</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Family Name</label>
            <input
              type="text"
              disabled={!isOwner}
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm disabled:opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Timezone</label>
            <input
              type="text"
              disabled={!isOwner}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm disabled:opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Monthly Budget (₹)</label>
            <input
              type="number"
              min="0"
              disabled={!isOwner}
              value={monthlyBudgetStr}
              onChange={(e) => setMonthlyBudgetStr(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums disabled:opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Daily Limit (₹)</label>
            <input
              type="number"
              min="0"
              disabled={!isOwner}
              value={dailyLimitStr}
              onChange={(e) => setDailyLimitStr(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums disabled:opacity-70"
            />
          </div>
        </div>
        {isOwner && (
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold">
            Save Family Settings
          </button>
        )}
      </form>

      {/* Appearance & Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Theme Preference</h3>
            <p className="text-xs text-slate-500">Current: {theme === 'light' ? 'Light Mode' : 'Dark Mode'}</p>
          </div>
          <button
            onClick={toggleTheme}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-2"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            Switch to {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Notifications</h3>
            <p className="text-xs text-slate-500 capitalize">Browser status: {notificationPermission}</p>
          </div>
          <button
            onClick={requestNotificationPermission}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-2"
          >
            <BellRing className="w-4 h-4 text-teal-600" /> Test / Enable
          </button>
        </div>
      </div>

      {/* Accounts & Balances + Internal Transfers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Wallet className="w-4 h-4 text-teal-600" /> Family Accounts (INR)
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {accountBalances.map(({ account, balancePaise }) => (
              <div key={account.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">{account.name}</p>
                  <p className="text-[11px] text-slate-400 uppercase">{account.type}</p>
                </div>
                <span className="text-sm font-bold tabular-nums">{formatINR(balancePaise)}</span>
              </div>
            ))}
          </div>

          {canEditFinance && (
            <form onSubmit={handleAddAccount} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold">Add Account</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Account name"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as FamilyAccount['type'])}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option value="bank">Bank</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="savings">Savings</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={accOpeningStr}
                  onChange={(e) => setAccOpeningStr(e.target.value)}
                  placeholder="Opening ₹"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold">
                Add Account
              </button>
            </form>
          )}
        </div>

        {/* Internal Account Transfer */}
        {canEditFinance && (
          <form
            onSubmit={handleTransfer}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-teal-600" /> Internal Account Transfer
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Move funds between Cash, Bank, and UPI without inflating income or expenses.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">From Account</label>
                <select
                  value={fromAccId}
                  onChange={(e) => setFromAccId(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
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
                  value={toAccId}
                  onChange={(e) => setToAccId(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={trAmountStr}
                  onChange={(e) => setTrAmountStr(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={trDate}
                  onChange={(e) => setTrDate(e.target.value)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
            </div>
            <input
              type="text"
              value={trNotes}
              onChange={(e) => setTrNotes(e.target.value)}
              placeholder="Transfer note (e.g. ATM cash withdrawal)"
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold">
              Record Transfer
            </button>
          </form>
        )}
      </div>

      {/* Custom Expense Categories */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-bold">Custom Expense Categories</h2>
        {state.customCategories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {state.customCategories.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="font-semibold">{c.name}</span>
                {canEditFinance && (
                  <button
                    onClick={() => deleteCustomCategory(c.id)}
                    className="text-red-500 hover:text-red-700"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {canEditFinance && (
          <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Pet Care"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Subcategories (comma-separated)</label>
              <input
                type="text"
                value={catSubs}
                onChange={(e) => setCatSubs(e.target.value)}
                placeholder="Food, Vet, Grooming"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Color</label>
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="w-full h-[38px] px-1 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="min-h-[38px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Category
            </button>
          </form>
        )}
      </div>

      {/* Backup & Restore */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-bold">JSON Backup & Restore</h2>
        <p className="text-xs text-slate-500">
          Download a complete snapshot of your family&apos;s finances or restore records from a previous JSON backup.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => downloadFamilyBackupJSON(state)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Download Full JSON Backup
          </button>
          {isOwner && (
            <label className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="w-4 h-4" /> Restore from JSON Backup
              <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
            </label>
          )}
        </div>
      </div>

      {/* Android APK Packaging Guide */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-teal-600" /> Android App &amp; PWA Packaging
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          This web app runs identically on Android inside the pre-configured Capacitor project in{' '}
          <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">android/</code>{' '}
          (<code className="font-mono text-[11px]">in.familyfinance.app</code>) with navy blue StatusBar, adaptive ₹ icon, native Local Notifications, and hardware back-button support. After web changes, run{' '}
          <code className="font-mono text-[11px]">npm run cap:sync</code> and compile the APK via Android Studio or{' '}
          <code className="font-mono text-[11px]">cd android &amp;&amp; ./gradlew assembleDebug</code> (see <code className="font-mono text-[11px]">README.md</code>).
        </p>
      </div>
    </div>
  );
};
