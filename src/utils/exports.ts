import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ExpenseTransaction,
  FamilyFinanceState,
  FamilyNeed,
  IncomeTransaction,
  Reminder,
} from '../types/finance';
import { computeAnnualSummary, computeMonthlySummary } from './calculations';
import { formatINR, formatMonthLabel } from './inr';

function triggerDownload(filename: string, content: BlobPart, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportExpensesCSV(expenses: ExpenseTransaction[], label = 'all') {
  const headers = ['Date', 'Name', 'Category', 'Subcategory', 'Amount (INR)', 'Paid By', 'Payment Method', 'Merchant', 'Notes'];
  const rows = expenses.map((e) => [
    e.date,
    e.name,
    e.category,
    e.subcategory,
    (e.amountPaise / 100).toFixed(2),
    e.paidByName,
    e.paymentMethod,
    e.merchant,
    e.notes,
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  triggerDownload(`family-finance-expenses-${label}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

export function exportIncomesCSV(incomes: IncomeTransaction[], label = 'all') {
  const headers = ['Date', 'Title', 'Category', 'Amount (INR)', 'Received By', 'Payment Method', 'Notes'];
  const rows = incomes.map((i) => [
    i.date,
    i.title,
    i.category,
    (i.amountPaise / 100).toFixed(2),
    i.receivedByName,
    i.paymentMethod,
    i.notes,
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  triggerDownload(`family-finance-incomes-${label}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

export function exportAllTransactionsCSV(state: FamilyFinanceState, label = 'all') {
  const headers = ['Type', 'Date', 'Title / Name', 'Category', 'Amount (INR)', 'Member', 'Payment Method', 'Notes'];
  const rows: string[][] = [];
  for (const i of state.incomes) {
    rows.push([
      'Income',
      i.date,
      i.title,
      i.category,
      (i.amountPaise / 100).toFixed(2),
      i.receivedByName,
      i.paymentMethod,
      i.notes,
    ]);
  }
  for (const e of state.expenses) {
    rows.push([
      'Expense',
      e.date,
      e.name,
      e.category,
      (e.amountPaise / 100).toFixed(2),
      e.paidByName,
      e.paymentMethod,
      e.notes,
    ]);
  }
  rows.sort((a, b) => b[1].localeCompare(a[1]));
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  triggerDownload(`family-finance-transactions-${label}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

export function exportCategoryReportCSV(state: FamilyFinanceState, monthKey: string) {
  const summary = computeMonthlySummary(state, monthKey);
  const headers = ['Category', 'Amount (INR)', 'Share (%)'];
  const rows = summary.categoryBreakdown.map((c) => [
    c.category,
    (c.amountPaise / 100).toFixed(2),
    c.pct.toFixed(1),
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  triggerDownload(`family-finance-categories-${monthKey}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

export function exportFamilyNeedsCSV(needs: FamilyNeed[]) {
  const headers = ['Need', 'Category', 'Estimated (INR)', 'Priority', 'Status', 'Planned Date', 'Added By', 'Notes'];
  const rows = needs.map((n) => [
    n.name,
    n.category,
    (n.estimatedPaise / 100).toFixed(2),
    n.priority,
    n.status,
    n.plannedDate,
    n.addedByName,
    n.notes,
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  triggerDownload(`family-finance-needs.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

export function exportRemindersCSV(reminders: Reminder[]) {
  const headers = ['Title', 'Category', 'Date', 'Time', 'Assigned To', 'Priority', 'Repeat', 'Status'];
  const rows = reminders.map((r) => [
    r.title,
    r.category,
    r.date,
    r.time,
    r.assignedToName,
    r.priority,
    r.repeatFrequency,
    r.status,
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  triggerDownload(`family-finance-reminders.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

export function exportMonthlyPDFReport(state: FamilyFinanceState, monthKey: string) {
  const summary = computeMonthlySummary(state, monthKey);
  const doc = new jsPDF();
  const familyName = state.family?.name || 'Family Finance';
  const monthLabel = formatMonthLabel(monthKey);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(`${familyName} - Monthly Financial Report`, 14, 15);
  doc.setFontSize(11);
  doc.text(`${monthLabel}  |  Currency: INR (Rs.)`, 14, 24);

  doc.setTextColor(15, 23, 42);
  autoTable(doc, {
    startY: 38,
    head: [['Metric', 'Value']],
    body: [
      ['Total Income', formatINR(summary.totalIncomePaise, { pdfSafe: true })],
      ['Total Expenses', formatINR(summary.totalExpensePaise, { pdfSafe: true })],
      ['Net Savings', formatINR(summary.netSavingsPaise, { pdfSafe: true })],
      ['Savings Rate', `${summary.savingsPercentage.toFixed(2)}%`],
      ['Monthly Budget', formatINR(summary.monthlyBudgetPaise, { pdfSafe: true })],
      ['Budget Remaining', formatINR(summary.budgetRemainingPaise, { pdfSafe: true })],
      ['Top Spending Category', summary.highestExpenseCategory?.category ?? 'N/A'],
      ['Total Transactions', String(summary.transactionCount)],
      ['Average Daily Expense', formatINR(summary.averageDailyExpensePaise, { pdfSafe: true })],
      ['Previous Month Expenses', formatINR(summary.prevMonthExpensePaise, { pdfSafe: true })],
    ],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 110;
  doc.setFontSize(13);
  doc.text('Category-wise Expenses', 14, finalY + 10);

  autoTable(doc, {
    startY: finalY + 14,
    head: [['Category', 'Amount (INR)', 'Share (%)']],
    body:
      summary.categoryBreakdown.length > 0
        ? summary.categoryBreakdown.map((c) => [
            c.category,
            formatINR(c.amountPaise, { pdfSafe: true }),
            `${c.pct.toFixed(1)}%`,
          ])
        : [['No expenses recorded', 'Rs. 0', '0%']],
    theme: 'grid',
    headStyles: { fillColor: [13, 148, 136] },
  });

  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 180;
  if (summary.insights.length > 0) {
    doc.setFontSize(13);
    doc.text('Financial Insights', 14, Math.min(afterCatY + 10, 260));
    doc.setFontSize(10);
    summary.insights.slice(0, 5).forEach((line, idx) => {
      doc.text(`- ${line.replace(/₹/g, 'Rs. ')}`, 14, Math.min(afterCatY + 17 + idx * 6, 285));
    });
  }

  doc.save(`family-finance-report-${monthKey}.pdf`);
}

export function exportAnnualPDFReport(state: FamilyFinanceState, year: number) {
  const annual = computeAnnualSummary(state, year);
  const doc = new jsPDF();
  const familyName = state.family?.name || 'Family Finance';

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(`${familyName} - Annual Financial Report (${year})`, 14, 15);
  doc.setFontSize(11);
  doc.text(`Manage Expenses. Plan Needs. Grow Savings.  |  Currency: INR (Rs.)`, 14, 24);

  autoTable(doc, {
    startY: 38,
    head: [['Annual Summary', 'Amount / Detail']],
    body: [
      ['Annual Income', formatINR(annual.annualIncomePaise, { pdfSafe: true })],
      ['Annual Expenses', formatINR(annual.annualExpensePaise, { pdfSafe: true })],
      ['Annual Net Savings', formatINR(annual.annualSavingsPaise, { pdfSafe: true })],
      ['Monthly Average Income', formatINR(annual.monthlyAverageIncomePaise, { pdfSafe: true })],
      ['Monthly Average Expenses', formatINR(annual.monthlyAverageExpensePaise, { pdfSafe: true })],
      ['Monthly Average Savings', formatINR(annual.monthlyAverageSavingsPaise, { pdfSafe: true })],
      [
        'Best Saving Month',
        annual.bestSavingMonth
          ? `${annual.bestSavingMonth.label} (${formatINR(annual.bestSavingMonth.savingsPaise, { pdfSafe: true })})`
          : 'N/A',
      ],
      [
        'Highest Expense Month',
        annual.highestExpenseMonth
          ? `${annual.highestExpenseMonth.label} (${formatINR(annual.highestExpenseMonth.expensePaise, { pdfSafe: true })})`
          : 'N/A',
      ],
    ],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 110;
  autoTable(doc, {
    startY: finalY + 8,
    head: [['Month', 'Income', 'Expenses', 'Net Savings']],
    body: annual.monthlySeries.map((m) => [
      m.label,
      formatINR(m.incomePaise, { pdfSafe: true }),
      formatINR(m.expensePaise, { pdfSafe: true }),
      formatINR(m.savingsPaise, { pdfSafe: true }),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [13, 148, 136] },
  });

  doc.save(`family-finance-annual-${year}.pdf`);
}
