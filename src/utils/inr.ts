import type { BillFrequency, RepeatFrequency } from '../types/finance';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Converts a rupees number or input string safely to integer paise (₹1 = 100 paise).
 */
export function rupeesToPaise(value: number | string): number {
  const cleaned = typeof value === 'string' ? value.replace(/[^\d.-]/g, '') : String(value);
  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

/**
 * Converts integer paise back to numeric rupees.
 */
export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Formats integer paise in Indian Rupee numbering system (e.g., ₹1,25,000 or ₹1,250.50).
 */
export function formatINR(paise: number, options?: { compact?: boolean; includeDecimals?: boolean; pdfSafe?: boolean }): string {
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const negative = safePaise < 0;
  const absPaise = Math.abs(safePaise);
  const rupees = absPaise / 100;
  const hasRemainder = absPaise % 100 !== 0;

  const prefix = options?.pdfSafe ? 'Rs. ' : '₹';

  if (options?.compact) {
    if (rupees >= 10000000) {
      return `${negative ? '-' : ''}${prefix}${(rupees / 10000000).toFixed(2)} Cr`;
    }
    if (rupees >= 100000) {
      return `${negative ? '-' : ''}${prefix}${(rupees / 100000).toFixed(2)} L`;
    }
    if (rupees >= 1000) {
      return `${negative ? '-' : ''}${prefix}${(rupees / 1000).toFixed(1)}k`;
    }
  }

  const showDecimals = options?.includeDecimals ?? hasRemainder;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);

  return `${negative ? '-' : ''}${prefix}${formatted}`;
}

/**
 * Returns today's date as YYYY-MM-DD in the configured local timezone (default Asia/Kolkata).
 */
export function getTodayDateStr(timezone = DEFAULT_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getMonthKeyFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getCurrentMonthKey(timezone = DEFAULT_TIMEZONE): string {
  return getTodayDateStr(timezone).slice(0, 7);
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m === 0) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getNextMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = Number(yStr);
  let m = Number(mStr) + 1;
  if (m === 13) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(d);
}

export function formatShortMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(d);
}

export function formatDateIN(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatShortDateIN(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(dt);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function addMonthsToDateStr(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetMonth = m - 1 + months;
  const dt = new Date(y, targetMonth, 1);
  const lastDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDay);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function getNextBillDueDate(dueDate: string, frequency: BillFrequency): string | null {
  switch (frequency) {
    case 'Weekly':
      return addDaysToDateStr(dueDate, 7);
    case 'Monthly':
      return addMonthsToDateStr(dueDate, 1);
    case 'Quarterly':
      return addMonthsToDateStr(dueDate, 3);
    case 'Half-yearly':
      return addMonthsToDateStr(dueDate, 6);
    case 'Yearly':
      return addMonthsToDateStr(dueDate, 12);
    default:
      return null;
  }
}

export function getNextReminderDate(dateStr: string, repeat: RepeatFrequency): string | null {
  switch (repeat) {
    case 'Daily':
      return addDaysToDateStr(dateStr, 1);
    case 'Weekly':
      return addDaysToDateStr(dateStr, 7);
    case 'Monthly':
      return addMonthsToDateStr(dateStr, 1);
    case 'Yearly':
      return addMonthsToDateStr(dateStr, 12);
    default:
      return null;
  }
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function getLastNMonthKeys(anchorMonthKey: string, count: number): string[] {
  const result: string[] = [];
  let cursor = anchorMonthKey;
  for (let i = 0; i < count; i++) {
    result.unshift(cursor);
    cursor = getPreviousMonthKey(cursor);
  }
  return result;
}
