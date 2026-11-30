import React, { useMemo, useState } from 'react';
import { Bell, BellRing, CheckCircle2, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  NOTIFY_OFFSETS,
  PRIORITY_LEVELS,
  REMINDER_CATEGORIES,
  REPEAT_FREQUENCIES,
} from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { NotifyOffset, PriorityLevel, Reminder, RepeatFrequency } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { addDaysToDateStr, formatShortDateIN, getTodayDateStr } from '../../utils/inr';

interface RemindersViewProps {
  initialDate?: string;
}

type ReminderTab = 'today' | 'tomorrow' | 'upcoming' | 'overdue' | 'completed';

export const RemindersView: React.FC<RemindersViewProps> = ({ initialDate }) => {
  const {
    state,
    currentMember,
    addReminder,
    updateReminder,
    completeReminder,
    deleteReminder,
    notificationPermission,
    requestNotificationPermission,
    showToast,
    canEditFinance,
  } = useFinance();

  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);
  const today = getTodayDateStr(state.family?.timezone);
  const tomorrow = addDaysToDateStr(today, 1);

  const [activeTab, setActiveTab] = useState<ReminderTab>('today');
  const [showForm, setShowForm] = useState(Boolean(initialDate));
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(REMINDER_CATEGORIES[0]);
  const [date, setDate] = useState(() => initialDate || today);
  const [time, setTime] = useState('09:00');
  const [assignedToId, setAssignedToId] = useState(() => currentMember?.id || activeMembers[0]?.id || '');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [repeatFrequency, setRepeatFrequency] = useState<RepeatFrequency>('Does not repeat');
  const [notifyOffset, setNotifyOffset] = useState<NotifyOffset>('At time');
  const [relatedNeedId, setRelatedNeedId] = useState('');
  const [relatedBillId, setRelatedBillId] = useState('');
  const [saving, setSaving] = useState(false);

  const categorized = useMemo(() => {
    const pending = state.reminders.filter((r) => r.status !== 'completed');
    const todayList = pending.filter((r) => r.date === today).sort((a, b) => a.time.localeCompare(b.time));
    const tomorrowList = pending.filter((r) => r.date === tomorrow).sort((a, b) => a.time.localeCompare(b.time));
    const upcomingList = pending
      .filter((r) => r.date > tomorrow)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const overdueList = pending
      .filter((r) => r.date < today)
      .sort((a, b) => b.date.localeCompare(a.date));
    const completedList = state.reminders
      .filter((r) => r.status === 'completed')
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      today: todayList,
      tomorrow: tomorrowList,
      upcoming: upcomingList,
      overdue: overdueList,
      completed: completedList,
    };
  }, [state.reminders, today, tomorrow]);

  const currentList = categorized[activeTab];

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory(REMINDER_CATEGORIES[0]);
    setDate(today);
    setTime('09:00');
    setAssignedToId(currentMember?.id || activeMembers[0]?.id || '');
    setPriority('Medium');
    setRepeatFrequency('Does not repeat');
    setNotifyOffset('At time');
    setRelatedNeedId('');
    setRelatedBillId('');
    setShowForm(false);
  };

  const startEdit = (rem: Reminder) => {
    setEditingId(rem.id);
    setTitle(rem.title);
    setDescription(rem.description);
    setCategory(rem.category);
    setDate(rem.date);
    setTime(rem.time || '09:00');
    setAssignedToId(rem.assignedToId);
    setPriority(rem.priority);
    setRepeatFrequency(rem.repeatFrequency);
    setNotifyOffset(rem.notifyOffset);
    setRelatedNeedId(rem.relatedNeedId || '');
    setRelatedBillId(rem.relatedBillId || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    const member = activeMembers.find((m) => m.id === assignedToId) || currentMember || activeMembers[0];
    setSaving(true);
    try {
      if (editingId) {
        await updateReminder(editingId, {
          title: title.trim(),
          description: description.trim(),
          category,
          date,
          time,
          assignedToId: member?.id || 'owner',
          assignedToName: member?.name || 'Member',
          priority,
          repeatFrequency,
          notifyOffset,
          relatedNeedId,
          relatedBillId,
        });
        showToast('Reminder updated.', 'success');
      } else {
        await addReminder({
          title: title.trim(),
          description: description.trim(),
          category,
          date,
          time,
          assignedToId: member?.id || 'owner',
          assignedToName: member?.name || 'Member',
          priority,
          repeatFrequency,
          notifyOffset,
          relatedNeedId,
          relatedBillId,
          status: 'pending',
        });
        showToast(`Reminder saved for ${formatShortDateIN(date)}.`, 'success');
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleSnooze = async (rem: Reminder) => {
    const nextDate = addDaysToDateStr(today, 1);
    await updateReminder(rem.id, { date: nextDate, status: 'pending' });
    showToast(`Snoozed "${rem.title}" to tomorrow (${formatShortDateIN(nextDate)}).`, 'info');
  };

  const tabs: { id: ReminderTab; label: string; count: number; alert?: boolean }[] = [
    { id: 'today', label: "Today's", count: categorized.today.length },
    { id: 'tomorrow', label: "Tomorrow's", count: categorized.tomorrow.length },
    { id: 'upcoming', label: 'Upcoming', count: categorized.upcoming.length },
    { id: 'overdue', label: 'Overdue', count: categorized.overdue.length, alert: categorized.overdue.length > 0 },
    { id: 'completed', label: 'Completed', count: categorized.completed.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reminders & Tasks</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Household tasks, school fees, bills, refills, and family events
          </p>
        </div>
        {canEditFinance && (
          <button
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Add Reminder'}
          </button>
        )}
      </div>

      {/* Browser / Device Notification Permission Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <BellRing className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Reminder Alerts:{' '}
              {notificationPermission === 'granted'
                ? 'Enabled for this browser'
                : notificationPermission === 'denied'
                  ? 'Blocked in browser settings'
                  : notificationPermission === 'unsupported'
                    ? 'In-app alerts active'
                    : 'Permission not requested yet'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Web alerts trigger when the app is open. Full background push notifications on Android require Capacitor LocalNotifications / FCM setup (see README).
            </p>
          </div>
        </div>
        {notificationPermission === 'default' && (
          <button
            onClick={requestNotificationPermission}
            className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold shrink-0"
          >
            Enable Alerts
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && canEditFinance && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{editingId ? 'Edit Reminder' : 'Create Family Reminder'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Reminder Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pay school tuition fees"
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
                {REMINDER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Family Member</label>
              <select
                value={assignedToId}
                onChange={(e) => setAssignedToId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relation})
                  </option>
                ))}
              </select>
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
              <label className="block text-xs font-medium mb-1">Repeat Frequency</label>
              <select
                value={repeatFrequency}
                onChange={(e) => setRepeatFrequency(e.target.value as RepeatFrequency)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {REPEAT_FREQUENCIES.map((rf) => (
                  <option key={rf} value={rf}>
                    {rf}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Notification Timing</label>
              <select
                value={notifyOffset}
                onChange={(e) => setNotifyOffset(e.target.value as NotifyOffset)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {NOTIFY_OFFSETS.map((no) => (
                  <option key={no} value={no}>
                    {no}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Related Family Need (Optional)</label>
              <select
                value={relatedNeedId}
                onChange={(e) => setRelatedNeedId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">None</option>
                {state.familyNeeds
                  .filter((n) => n.status === 'Pending')
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Related Bill (Optional)</label>
              <select
                value={relatedBillId}
                onChange={(e) => setRelatedBillId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">None</option>
                {state.bills
                  .filter((b) => b.status === 'unpaid')
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description / Notes</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional checklist or instructions"
              className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Update Reminder' : 'Save Reminder'}
            </button>
            <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-xs font-medium">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Reminder Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === t.id
                ? 'bg-slate-900 dark:bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <span>{t.label}</span>
            <span className={`tabular-nums ${t.alert && activeTab !== t.id ? 'text-red-600 font-bold' : 'opacity-75'}`}>
              ({t.count})
            </span>
          </button>
        ))}
      </div>

      {/* Reminder List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
        {currentList.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            <Bell className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No reminders in this section.
          </div>
        ) : (
          currentList.map((rem) => {
            const linkedNeed = rem.relatedNeedId
              ? state.familyNeeds.find((n) => n.id === rem.relatedNeedId)?.name
              : '';
            const linkedBill = rem.relatedBillId
              ? state.bills.find((b) => b.id === rem.relatedBillId)?.name
              : '';

            return (
              <div key={rem.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${
                        rem.status === 'completed' ? 'line-through text-slate-400' : ''
                      }`}
                    >
                      {rem.title}
                    </p>
                    {rem.priority === 'Urgent' && rem.status !== 'completed' && (
                      <span className="text-[11px] font-semibold text-red-600">Urgent</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatShortDateIN(rem.date)} {rem.time ? `at ${rem.time}` : ''} · {rem.category} · Assigned to{' '}
                    {rem.assignedToName} · {rem.repeatFrequency} · Notify: {rem.notifyOffset}
                  </p>
                  {rem.description && <p className="text-xs text-slate-400 mt-0.5">{rem.description}</p>}
                  {(linkedNeed || linkedBill) && (
                    <p className="text-[11px] text-teal-600 dark:text-teal-400 mt-0.5">
                      {linkedNeed ? `Linked Need: ${linkedNeed}` : ''}
                      {linkedNeed && linkedBill ? ' · ' : ''}
                      {linkedBill ? `Linked Bill: ${linkedBill}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rem.status !== 'completed' && canEditFinance && (
                    <>
                      <button
                        onClick={async () => {
                          await completeReminder(rem);
                          showToast(
                            rem.repeatFrequency !== 'Does not repeat' && rem.repeatFrequency !== 'Custom'
                              ? `Completed "${rem.title}" and scheduled next occurrence.`
                              : `Completed "${rem.title}".`,
                            'success'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                      </button>
                      <button
                        onClick={() => handleSnooze(rem)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Clock className="w-3.5 h-3.5" /> +1 Day
                      </button>
                    </>
                  )}
                  {canEditFinance && (
                    <>
                      <button
                        onClick={() => startEdit(rem)}
                        className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label="Edit reminder"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteReminder(rem.id);
                          showToast('Reminder deleted.', 'info');
                        }}
                        className="p-2 text-red-500 hover:text-red-700"
                        aria-label="Delete reminder"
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
