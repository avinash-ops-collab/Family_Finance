import React, { useMemo, useState } from 'react';
import { Check, Copy, KeyRound, Pencil, Shield, Trash2, UserPlus } from 'lucide-react';
import { MEMBER_AVATAR_COLORS } from '../../constants/categories';
import { useFinance } from '../../context/FinanceContext';
import type { FamilyInvite, FamilyMember } from '../../types/finance';
import { getActiveMembers } from '../../utils/calculations';
import { formatINR, paiseToRupees, rupeesToPaise } from '../../utils/inr';

export const FamilyMembersView: React.FC = () => {
  const {
    state,
    isOwner,
    createInvite,
    addDependentMember,
    updateMember,
    removeMember,
    showToast,
  } = useFinance();

  const activeMembers = useMemo(() => getActiveMembers(state.members), [state.members]);

  // Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'adult' | 'viewer'>('adult');
  const [latestInvite, setLatestInvite] = useState<FamilyInvite | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Add household member profile form
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Spouse');
  const [role, setRole] = useState<'adult' | 'viewer'>('adult');
  const [allowanceStr, setAllowanceStr] = useState('0');
  const [avatarColor, setAvatarColor] = useState(MEMBER_AVATAR_COLORS[1]);

  // Edit member
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editRelation, setEditRelation] = useState('');
  const [editAllowanceStr, setEditAllowanceStr] = useState('0');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    const inv = await createInvite(inviteEmail.trim(), inviteRole);
    setLatestInvite(inv);
    setInviteEmail('');
    showToast(`Generated invite code: ${inv.inviteCode}`, 'success');
  };

  const copyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      showToast('Invite code copied!', 'success');
    } catch {
      showToast(`Invite code: ${code}`, 'info');
    }
  };

  const handleAddDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !name.trim()) return;
    await addDependentMember({
      name: name.trim(),
      relation: relation.trim() || 'Family Member',
      role,
      avatarColor,
      monthlyAllowancePaise: rupeesToPaise(allowanceStr || '0'),
    });
    showToast(`Added household member: ${name.trim()}`, 'success');
    setName('');
    setAllowanceStr('0');
    setShowAddForm(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || !isOwner) return;
    await updateMember(editingMember.id, {
      name: editName.trim(),
      relation: editRelation.trim(),
      monthlyAllowancePaise: rupeesToPaise(editAllowanceStr || '0'),
    });
    showToast('Member profile updated.', 'success');
    setEditingMember(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Family Members & Permissions</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage household profiles, invite family members by code, and review role access
          </p>
        </div>
        {isOwner && (
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            {showAddForm ? 'Close Form' : 'Add Member Profile'}
          </button>
        )}
      </div>

      {/* Role Permissions Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal-600" /> Role Permissions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="font-bold text-slate-900 dark:text-white">Owner (Admin)</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1">
              Full control: budgets, family settings, member invites/removal, closing months, and restoring backups.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="font-bold text-slate-900 dark:text-white">Adult Member</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1">
              Add/edit expenses, incomes, needs, planned purchases, reminders, bills, and savings contributions.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="font-bold text-slate-900 dark:text-white">Viewer (Child / Elder)</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1">
              Read-only visibility across dashboard, calendar, needs, reminders, and reports; can mark needs completed.
            </p>
          </div>
        </div>
      </div>

      {/* Generate Invite Code (Owner Only) */}
      {isOwner && (
        <form
          onSubmit={handleGenerateInvite}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-teal-600" /> Invite Family Member with Login
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Optional email (leave blank for any email)"
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'adult' | 'viewer')}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
            >
              <option value="adult">Adult Member (Can edit entries)</option>
              <option value="viewer">Viewer (Read-only + complete needs)</option>
            </select>
            <button
              type="submit"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              Generate Invite Code
            </button>
          </div>

          {latestInvite && (
            <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-slate-600 dark:text-slate-300">Share this single-use code: </span>
                <strong className="font-mono text-sm text-teal-700 dark:text-teal-300">{latestInvite.inviteCode}</strong>
                <span className="text-slate-500 ml-2 capitalize">({latestInvite.role})</span>
              </div>
              <button
                type="button"
                onClick={() => copyInviteCode(latestInvite.inviteCode)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-semibold flex items-center gap-1"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Add Household Member Profile Form */}
      {showAddForm && isOwner && (
        <form
          onSubmit={handleAddDependent}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">Add Household Member Profile (No separate login needed)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananya, Grandfather"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Relation</label>
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Spouse, Child, Parent"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'adult' | 'viewer')}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="adult">Adult</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Monthly Allowance (₹)</label>
              <input
                type="number"
                min="0"
                value={allowanceStr}
                onChange={(e) => setAllowanceStr(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium">Avatar Color:</span>
            {MEMBER_AVATAR_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setAvatarColor(col)}
                className={`w-6 h-6 rounded-full border-2 ${avatarColor === col ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                style={{ backgroundColor: col }}
              />
            ))}
          </div>
          <button type="submit" className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold">
            Save Member Profile
          </button>
        </form>
      )}

      {/* Member Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activeMembers.map((m) => (
          <div
            key={m.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-2xl text-white font-bold text-sm flex items-center justify-center shrink-0"
                style={{ backgroundColor: m.avatarColor || '#0F172A' }}
              >
                {m.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{m.name}</p>
                <p className="text-xs text-slate-500 capitalize">
                  {m.relation} · {m.role} {m.uid ? '· Linked account' : '· Household profile'}
                </p>
                {m.monthlyAllowancePaise > 0 && (
                  <p className="text-[11px] text-teal-600 dark:text-teal-400 tabular-nums mt-0.5">
                    Monthly Allowance: {formatINR(m.monthlyAllowancePaise)}
                  </p>
                )}
              </div>
            </div>

            {isOwner && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    setEditingMember(m);
                    setEditName(m.name);
                    setEditRelation(m.relation);
                    setEditAllowanceStr(String(paiseToRupees(m.monthlyAllowancePaise)));
                  }}
                  className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Edit member"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                {m.role !== 'owner' && (
                  confirmRemoveId === m.id ? (
                    <button
                      onClick={async () => {
                        await removeMember(m);
                        setConfirmRemoveId(null);
                        showToast(`Removed ${m.name} from family.`, 'info');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmRemoveId(m.id)}
                      className="p-2 text-red-500 hover:text-red-700"
                      aria-label="Remove member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Edit Member Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Edit Member: {editingMember.name}</h3>
            <div>
              <label className="block text-xs font-medium mb-1">Display Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Relation</label>
              <input
                type="text"
                required
                value={editRelation}
                onChange={(e) => setEditRelation(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Monthly Allowance (₹)</label>
              <input
                type="number"
                min="0"
                value={editAllowanceStr}
                onChange={(e) => setEditAllowanceStr(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingMember(null)} className="px-4 py-2 rounded-xl border text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
