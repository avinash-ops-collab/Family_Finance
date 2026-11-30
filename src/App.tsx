import React, { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyOnboarding } from './components/FamilyOnboarding';
import { Layout } from './components/Layout';
import { AddExpenseView } from './components/views/AddExpenseView';
import { AddIncomeView } from './components/views/AddIncomeView';
import { BillsView } from './components/views/BillsView';
import { BudgetView } from './components/views/BudgetView';
import { CalendarView } from './components/views/CalendarView';
import { DailyMonitorView } from './components/views/DailyMonitorView';
import { DashboardView } from './components/views/DashboardView';
import { FamilyMembersView } from './components/views/FamilyMembersView';
import { FamilyNeedsView } from './components/views/FamilyNeedsView';
import { PlannedPurchasesView } from './components/views/PlannedPurchasesView';
import { RemindersView } from './components/views/RemindersView';
import { ReportsView } from './components/views/ReportsView';
import { SavingsGoalsView } from './components/views/SavingsGoalsView';
import { SettingsView } from './components/views/SettingsView';
import { TransactionsView } from './components/views/TransactionsView';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import type { NavTab } from './types/finance';
import { initNativeAndroidShell } from './utils/capacitorBridge';

const AppShell: React.FC = () => {
  const { authReady, firebaseUser, userProfile, isDemoMode, state } = useFinance();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [preselectedDate, setPreselectedDate] = useState<string | undefined>(undefined);

  useEffect(() => {
    void initNativeAndroidShell(() => {
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }
      return false;
    });
  }, [activeTab]);

  const handleNavigate = (tab: NavTab, options?: { date?: string }) => {
    setPreselectedDate(options?.date);
    setActiveTab(tab);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-9 h-9 rounded-full border-2 border-teal-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Loading Family Finance...</p>
        </div>
      </div>
    );
  }

  if (!isDemoMode && (!firebaseUser || !firebaseUser.emailVerified)) {
    return <AuthScreen />;
  }

  // Wait briefly for active family snapshot to arrive before showing onboarding
  if (!isDemoMode && userProfile?.activeFamilyId && !state.family) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-9 h-9 rounded-full border-2 border-teal-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Syncing your family workspace...</p>
        </div>
      </div>
    );
  }

  if (!isDemoMode && !state.family) {
    return <FamilyOnboarding />;
  }

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView onNavigate={handleNavigate} />;
      case 'calendar':
        return <CalendarView onQuickActionFromDate={(tab, dateStr) => handleNavigate(tab, { date: dateStr })} />;
      case 'add-expense':
        return (
          <AddExpenseView
            key={`exp-${preselectedDate || 'today'}`}
            initialDate={preselectedDate}
            onSaved={() => handleNavigate('dashboard')}
          />
        );
      case 'add-income':
        return (
          <AddIncomeView
            key={`inc-${preselectedDate || 'today'}`}
            initialDate={preselectedDate}
            onSaved={() => handleNavigate('dashboard')}
          />
        );
      case 'daily':
        return <DailyMonitorView onNavigate={(tab) => handleNavigate(tab)} />;
      case 'transactions':
        return <TransactionsView />;
      case 'needs':
        return <FamilyNeedsView key={`need-${preselectedDate || 'today'}`} initialDate={preselectedDate} />;
      case 'planned-purchases':
        return <PlannedPurchasesView />;
      case 'reminders':
        return <RemindersView key={`rem-${preselectedDate || 'today'}`} initialDate={preselectedDate} />;
      case 'bills':
        return <BillsView />;
      case 'budget':
        return <BudgetView />;
      case 'savings':
        return <SavingsGoalsView />;
      case 'reports':
        return <ReportsView />;
      case 'members':
        return <FamilyMembersView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView onNavigate={handleNavigate} />;
    }
  };

  return (
    <Layout activeTab={activeTab} onNavigate={(tab) => handleNavigate(tab)}>
      {renderView()}
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <AppShell />
      </FinanceProvider>
    </ErrorBoundary>
  );
}
