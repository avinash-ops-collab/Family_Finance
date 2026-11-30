import React, { useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DEFAULT_EXPENSE_CATEGORIES, PRIORITY_LEVELS } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { FamilyNeed, NeedStatus, PriorityLevel } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, formatShortDateIN, getTodayDateStr, paiseToRupees, rupeesToPaise } from '../../utils/inr';

interface FamilyNeedsViewProps {
  initialDate?: string;
}

export const FamilyNeedsView: React.FC<FamilyNeedsViewProps> = ({ initialDate }) => {
  const { state, currentMember, addFamilyNeed, updateFamilyNeed, deleteFamilyNeed, showToast, canEditFinance } = useFinance();
  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);
  const today = getTodayDateStr(state.family?.timezone);

  const [showForm, setShowForm] = useState(Boolean(initialDate));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [estimatedStr, setEstimatedStr] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [plannedDate, setPlannedDate] = useState(() => initialDate || today);
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<NeedStatus>('Pending');

  // Filters
  const [filterPriority, setFilterPriority] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterMember, setFilterMember] = useState('All');
  const [filterStatus, setFilterStatus] = useState('Pending');

  const stats = useMemo(() => {
    const pending = state.familyNeeds.filter((n) => n.status === 'Pending');
    const urgent = pending.filter((n) => n.priority === 'Urgent');
    const completed = state.familyNeeds.filter((n) => n.status === 'Completed' || n.status === 'Purchased');
    const overdue = pending.filter((n) => n.plannedDate < today);
    const estTotal = pending.reduce((s, n) => s + n.estimatedPaise, 0);
    return {
      pendingCount: pending.length,
      urgentCount: urgent.length,
      estTotal,
      completedCount: completed.length,
      overdueCount: overdue.length,
    };
  }, [state.familyNeeds, today]);

  const filtered = useMemo(() => {
    return state.familyNeeds
      .filter((n) => {
        if (filterStatus !== 'All' && n.status !== filterStatus) return false;
        if (filterPriority !== 'All' && n.priority !== filterPriority) return false;
        if (filterCategory !== 'All' && n.category !== filterCategory) return false;
        if (filterMember !== 'All' && n.addedById !== filterMember) return false;
        return true;
      })
      .sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));
  }, [state.familyNeeds, filterStatus, filterPriority, filterCategory, filterMember]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setEstimatedStr('');
    setPriority('Medium');
    setPlannedDate(today);
    setReminderDate('');
    setReminderTime('');
    setNotes('');
    setStatus('Pending');
    setShowForm(false);
  };

  const startEdit = (n: FamilyNeed) => {
    setEditingId(n.id);
    setName(n.name);
    setDescription(n.description);
    setCategory(n.category);
    setEstimatedStr(String(paiseToRupees(n.estimatedPaise)));
    setPriority(n.priority);
    setPlannedDate(n.plannedDate);
    setReminderDate(n.reminderDate);
    setReminderTime(n.reminderTime);
    setNotes(n.notes);
    setStatus(n.status);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const estPaise = rupeesToPaise(estimatedStr || '0');
    const member = currentMember || activeMembers[0];
    if (editingId) {
      await updateFamilyNeed(editingId, {
        name: name.trim(),
        description: description.trim(),
        category,
        estimatedPaise: estPaise,
        priority,
        plannedDate,
        reminderDate,
        reminderTime,
        notes: notes.trim(),
        status,
      });
      showToast('Family need updated.', 'success');
    } else {
      await addFamilyNeed({
        name: name.trim(),
        description: description.trim(),
        category,
        estimatedPaise: estPaise,
        priority,
        addedById: member?.id || 'owner',
        addedByName: member?.name || 'Member',
        plannedDate,
        reminderDate,
        reminderTime,
        notes: notes.trim(),
        status,
      });
      showToast(`Added family need: ${name.trim()}`, 'success');
    }
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">FAMILY NEEDS</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Household shopping list, repairs, refills, and upcoming arrangements
          </p>
        </div>
        {canEditFinance && (
          <button
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Add Family Need'}
          </button>
        )}
      </div>

      {/* Dashboard Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Total Pending Needs</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{stats.pendingCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Urgent Needs</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-red-600">{stats.urgentCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Estimated Total Cost</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-600">{formatINR(stats.estTotal)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Completed Needs</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600">{stats.completedCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Overdue Needs</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-orange-600">{stats.overdueCount}</p>
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && canEditFinance && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{editingId ? 'Edit Family Need' : 'Add Family Need'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Item / Need Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Refill gas cylinder, Buy medicines"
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
                {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Estimated Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={estimatedStr}
                onChange={(e) => setEstimatedStr(e.target.value)}
                placeholder="e.g. 900"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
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
              <label className="block text-xs font-medium mb-1">Planned Date *</label>
              <input
                type="date"
                required
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Reminder Date</label>
                <input
                  type="date"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  className="w-full min-h-[42px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Time</label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full min-h-[42px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Description / Notes</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Details or shop preference"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as NeedStatus)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {(['Pending', 'Purchased', 'Completed', 'Cancelled'] as NeedStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold">
              {editingId ? 'Update Need' : 'Save Family Need'}
            </button>
            <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-xs font-medium">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="All">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Purchased">Purchased</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="All">All Priorities</option>
          {PRIORITY_LEVELS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="All">All Categories</option>
          {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={filterMember}
          onChange={(e) => setFilterMember(e.target.value)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="All">All Members</option>
          {activeMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {/* Needs List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">No family needs match the selected filters.</p>
        ) : (
          filtered.map((n) => {
            const isOverdue = n.status === 'Pending' && n.plannedDate < today;
            return (
              <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm font-semibold ${n.status !== 'Pending' ? 'line-through text-slate-400' : ''}`}>
                      {n.name}
                    </p>
                    {isOverdue && <span className="text-[11px] font-semibold text-red-600">Overdue</span>}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {n.priority} Priority · {n.category} · Planned {formatShortDateIN(n.plannedDate)} · {n.addedByName} · {n.status}
                  </p>
                  {n.description && <p className="text-xs text-slate-400 mt-0.5">{n.description}</p>}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold tabular-nums">{formatINR(n.estimatedPaise)}</span>
                  {n.status === 'Pending' && (
                    <button
                      onClick={async () => {
                        await updateFamilyNeed(n.id, { status: 'Completed' });
                        showToast(`Marked "${n.name}" completed.`, 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </button>
                  )}
                  {canEditFinance && (
                    <>
                      <button onClick={() => startEdit(n)} className="p-2 text-slate-400 hover:text-slate-700">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteFamilyNeed(n.id);
                          showToast('Family need removed.', 'info');
                        }}
                        className="p-2 text-red-500 hover:text-red-700"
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
    </div>
  );
};
