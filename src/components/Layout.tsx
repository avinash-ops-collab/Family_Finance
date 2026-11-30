import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  IndianRupee,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  PlusCircle,
  Receipt,
  Settings,
  ShoppingBag,
  Sun,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { NavTab } from '../types/finance';
import { formatMonthLabel, getNextMonthKey, getPreviousMonthKey } from '../utils/inr';

interface LayoutProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  children: React.ReactNode;
}

const DESKTOP_NAV: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'add-expense', label: 'Add Expense', icon: PlusCircle },
  { id: 'add-income', label: 'Add Income', icon: TrendingUp },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'needs', label: 'Family Needs', icon: ListChecks },
  { id: 'planned-purchases', label: 'Planned Purchases', icon: ShoppingBag },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'bills', label: 'Bills', icon: Receipt },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'savings', label: 'Savings Goals', icon: PiggyBank },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'members', label: 'Family Members', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({ activeTab, onNavigate, children }) => {
  const {
    state,
    currentMember,
    currentRole,
    isDemoMode,
    exitDemoMode,
    logout,
    selectedMonthKey,
    setSelectedMonthKey,
    theme,
    toggleTheme,
    toast,
    markNotificationRead,
    canEditFinance,
  } = useFinance();

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSInstall, setShowIOSInstall] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showMobileDrawer, setShowMobileDrawer] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  const unreadNotifs = state.notifications.filter((n) => !n.isRead);
  const activeLabel = DESKTOP_NAV.find((n) => n.id === activeTab)?.label ?? 'Daily Monitor';

  const handleMobileNav = (tab: NavTab) => {
    onNavigate(tab);
    setShowMobileDrawer(false);
    setShowQuickAdd(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0A1E3F] text-slate-100 border-r border-blue-900/70 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-blue-900/70 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5 text-teal-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white truncate">Family Finance</p>
            <p className="text-[11px] text-blue-200/75 truncate">{state.family?.name}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-blue-100/80 hover:text-white hover:bg-blue-900/50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-blue-900/70 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{currentMember?.name || 'Member'}</p>
              <p className="text-[11px] text-slate-400 capitalize">{currentRole} role</p>
            </div>
            <button
              onClick={isDemoMode ? exitDemoMode : logout}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title={isDemoMode ? 'Exit Demo Mode' : 'Sign Out'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Demo Mode Banner */}
        {isDemoMode && (
          <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between gap-4">
            <span>Demo Mode Active — Sample INR records are local only and never mixed with real family data.</span>
            <button
              onClick={exitDemoMode}
              className="underline whitespace-nowrap shrink-0 hover:opacity-80"
            >
              Exit Demo
            </button>
          </div>
        )}

        {/* Top Bar (Compact & Clean) */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setShowMobileDrawer(true)}
              aria-label="Open menu"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {activeLabel}
            </h2>
          </div>

          {/* Month Selector */}
          <div className="hidden sm:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 shrink-0">
            <button
              onClick={() => setSelectedMonthKey(getPreviousMonthKey(selectedMonthKey))}
              aria-label="Previous month"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold tabular-nums whitespace-nowrap">
              {formatMonthLabel(selectedMonthKey)}
            </span>
            <button
              onClick={() => setSelectedMonthKey(getNextMonthKey(selectedMonthKey))}
              aria-label="Next month"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && isInstallable && (
              <button
                onClick={install}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}
            {!isInstalled && isIOS && !isInstallable && (
              <button
                onClick={() => setShowIOSInstall(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium whitespace-nowrap"
              >
                Install iOS
              </button>
            )}

            <div className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                aria-label="Notifications"
                className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold">Notifications</span>
                    <button onClick={() => setShowNotifs(false)} className="text-xs text-slate-400 hover:text-slate-600">
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {state.notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">No notifications yet.</p>
                    ) : (
                      state.notifications.slice(0, 10).map((n) => (
                        <div key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className={`text-xs font-semibold ${n.isRead ? 'text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>
                              {n.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</p>
                          </div>
                          {!n.isRead && (
                            <button
                              onClick={() => markNotificationRead(n.id)}
                              className="text-[11px] text-teal-600 font-medium shrink-0"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Month Strip */}
        <div className="sm:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2 flex items-center justify-between">
          <button
            onClick={() => setSelectedMonthKey(getPreviousMonthKey(selectedMonthKey))}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold tabular-nums">{formatMonthLabel(selectedMonthKey)}</span>
          <button
            onClick={() => setSelectedMonthKey(getNextMonthKey(selectedMonthKey))}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 items per Section 22) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe">
        <div className="grid grid-cols-5 items-center h-16">
          <button
            onClick={() => handleMobileNav('dashboard')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'dashboard' ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1">Home</span>
          </button>
          <button
            onClick={() => handleMobileNav('calendar')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'calendar' ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <CalendarDays className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1">Calendar</span>
          </button>
          <button
            onClick={() => setShowQuickAdd(true)}
            aria-label="Quick Add"
            className="flex flex-col items-center justify-center h-full"
          >
            <div className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-teal-600 text-white flex items-center justify-center shadow-md">
              <Plus className="w-6 h-6" />
            </div>
          </button>
          <button
            onClick={() => handleMobileNav('needs')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'needs' ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ListChecks className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1">Needs</span>
          </button>
          <button
            onClick={() => handleMobileNav('reports')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'reports' ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1">Reports</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {showMobileDrawer && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setShowMobileDrawer(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#0A1E3F] text-white h-full flex flex-col z-10">
            <div className="p-4 flex items-center justify-between border-b border-blue-900/70">
              <div className="flex items-center gap-2.5">
                <IndianRupee className="w-5 h-5 text-teal-400" />
                <span className="font-bold text-sm">{state.family?.name || 'Family Finance'}</span>
              </div>
              <button onClick={() => setShowMobileDrawer(false)} className="p-2 text-blue-200/70">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {DESKTOP_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleMobileNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.id ? 'bg-teal-600 text-white' : 'text-blue-100/85 hover:bg-blue-900/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-blue-900/70 flex items-center justify-between">
              <div className="text-xs">
                <p className="font-semibold">{currentMember?.name}</p>
                <p className="text-slate-400 capitalize">{currentRole}</p>
              </div>
              <button onClick={isDemoMode ? exitDemoMode : logout} className="p-2 text-slate-400 hover:text-white">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Quick-Action (+) Sheet */}
      {showQuickAdd && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl p-6 pb-8 shadow-xl border-t border-slate-200 dark:border-slate-800">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Quick Actions</h3>
              <button onClick={() => setShowQuickAdd(false)} className="p-1.5 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {canEditFinance && (
                <>
                  <button
                    onClick={() => handleMobileNav('add-expense')}
                    className="min-h-[56px] p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-left"
                  >
                    <p className="text-sm font-semibold text-red-700 dark:text-red-300">Add Expense</p>
                    <p className="text-[11px] text-red-600/80 dark:text-red-400">Quick ₹ entry</p>
                  </button>
                  <button
                    onClick={() => handleMobileNav('add-income')}
                    className="min-h-[56px] p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-left"
                  >
                    <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Add Income</p>
                    <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400">Salary / receipt</p>
                  </button>
                  <button
                    onClick={() => handleMobileNav('reminders')}
                    className="min-h-[56px] p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-left"
                  >
                    <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">Add Reminder</p>
                    <p className="text-[11px] text-blue-600/80 dark:text-blue-400">Tasks & alerts</p>
                  </button>
                  <button
                    onClick={() => handleMobileNav('needs')}
                    className="min-h-[56px] p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-left"
                  >
                    <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">Add Family Need</p>
                    <p className="text-[11px] text-amber-600/80 dark:text-amber-400">Shopping / repair</p>
                  </button>
                  <button
                    onClick={() => handleMobileNav('planned-purchases')}
                    className="col-span-2 min-h-[52px] p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 text-left"
                  >
                    <p className="text-sm font-semibold text-purple-700 dark:text-purple-300">Add Planned Purchase</p>
                    <p className="text-[11px] text-purple-600/80 dark:text-purple-400">Future buy without reducing balance</p>
                  </button>
                </>
              )}
              <button
                onClick={() => handleMobileNav('bills')}
                className="min-h-[48px] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-left"
              >
                Bills & Recurring
              </button>
              <button
                onClick={() => handleMobileNav('budget')}
                className="min-h-[48px] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-left"
              >
                Monthly Budget
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Install Guide */}
      {showIOSInstall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-200 dark:border-slate-800">
            <h3 className="text-lg font-bold">Install Family Finance</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              1. Tap the <strong>Share</strong> icon in Safari.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              onClick={() => setShowIOSInstall(false)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Offline Status Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-4 left-4 z-40 px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold shadow-lg">
          Offline Mode — Changes will sync when internet returns.
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold border ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : toast.type === 'info'
                ? 'bg-slate-900 text-white border-slate-700'
                : 'bg-emerald-600 text-white border-emerald-700'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
