import React, { useState } from 'react';
import { Home, KeyRound, LogOut, Users } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { rupeesToPaise } from '../utils/inr';

export const FamilyOnboarding: React.FC = () => {
  const { firebaseUser, createFamily, joinFamilyByCode, logout, enterDemoMode } = useFinance();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [familyName, setFamilyName] = useState('');
  const [ownerName, setOwnerName] = useState(firebaseUser?.displayName || '');
  const [monthlyBudget, setMonthlyBudget] = useState('60000');
  const [dailyLimit, setDailyLimit] = useState('2500');
  const [inviteCode, setInviteCode] = useState('');
  const [relation, setRelation] = useState('Spouse');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await createFamily({
        familyName: familyName.trim() || 'My Family',
        ownerName: ownerName.trim() || 'Family Owner',
        monthlyBudgetPaise: rupeesToPaise(monthlyBudget),
        dailyLimitPaise: rupeesToPaise(dailyLimit),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create family.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await joinFamilyByCode(
        inviteCode.trim().toUpperCase(),
        ownerName.trim() || firebaseUser?.displayName || 'Family Member',
        relation.trim() || 'Member'
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid or expired invite code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Set up your Family</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Signed in as {firebaseUser?.email}
            </p>
          </div>
          <button
            onClick={logout}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`min-h-[42px] flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition ${
              tab === 'create'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Home className="w-4 h-4" />
            Create Family
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`min-h-[42px] flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition ${
              tab === 'join'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            Join with Invite
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Family / Household Name
              </label>
              <input
                type="text"
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="e.g. Sharma Household"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Your Name in Family
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Rajesh"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Monthly Budget (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Daily Limit (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:opacity-95 transition disabled:opacity-60"
            >
              {loading ? 'Creating Household...' : 'Create Family Workspace'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Family Invite Code
              </label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="e.g. INV_A1B2C3"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono uppercase"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Your display name"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Relation</label>
                <input
                  type="text"
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                  placeholder="Spouse, Parent, Child"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-teal-600 text-white text-sm font-semibold hover:opacity-95 transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4" />
              {loading ? 'Joining Family...' : 'Join Family'}
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
          <button
            type="button"
            onClick={enterDemoMode}
            className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
          >
            Or preview with isolated Demo Mode first
          </button>
        </div>
      </div>
    </div>
  );
};
