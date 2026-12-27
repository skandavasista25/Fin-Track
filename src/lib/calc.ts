import type { Bill, Contribution, Debt, FinData, Repayment, Transaction } from './types';

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const todayKey = () => {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Calcutta' }));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const inMonth = (date: string, month: string) => date.startsWith(month);
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const txSum = (txs: Transaction[], type: 'income' | 'expense', month?: string) =>
  sum(txs.filter(t => t.type === type && (!month || inMonth(t.date, month))).map(t => t.amount));

export function balance(data: FinData): number {
  return data.settings.startingBalance + txSum(data.transactions, 'income') - txSum(data.transactions, 'expense');
}
export function monthRemaining(data: FinData, month: string, rollover: number): number {
  const income = txSum(data.transactions, 'income', month);
  const expenses = txSum(data.transactions, 'expense', month);
  const savings = sum(data.contributions.filter(c => inMonth(c.date, month)).map(c => c.amount));
  const debtPaid = sum(data.repayments.filter(r => inMonth(r.date, month)).map(r => r.amount));
  return rollover + income - expenses - savings - debtPaid;
}
/** Rollover into `month` = remaining of previous month (recursive, capped lookback). */
export function rolloverInto(data: FinData, month: string, depth = 0): number {
  if (!data.settings.rolloverEnabled || depth > 24) return 0;
  const [y, m] = month.split('-').map(Number);
  const prev = monthKey(new Date(y, m - 2, 1));
  const hasPrev = data.transactions.some(t => inMonth(t.date, prev)) ||
    data.contributions.some(c => inMonth(c.date, prev)) || data.repayments.some(r => inMonth(r.date, prev));
  if (!hasPrev && depth > 0) return 0;
  if (!hasPrev) return 0;
  return monthRemaining(data, prev, rolloverInto(data, prev, depth + 1));
}
export const remainingBudget = (budget: number, expenses: number) => budget - expenses;
export const utilization = (spent: number, budget: number) => (budget > 0 ? (spent / budget) * 100 : 0);

export function debtRepaid(debtId: string, repayments: Repayment[]): number {
  return sum(repayments.filter(r => r.debtId === debtId).map(r => r.amount));
}
export function debtRemaining(debt: Debt, repayments: Repayment[]): number {
  return Math.max(0, debt.amount - debtRepaid(debt.id, repayments));
}
export function debtStatus(debt: Debt, repayments: Repayment[]): 'pending' | 'partially paid' | 'fully paid' {
  const paid = debtRepaid(debt.id, repayments);
  if (paid >= debt.amount) return 'fully paid';
  return paid > 0 ? 'partially paid' : 'pending';
}
export const goalSaved = (goalId: string, contributions: Contribution[]) =>
  sum(contributions.filter(c => c.goalId === goalId).map(c => c.amount));

export function safeToSpendToday(data: FinData): number | null {
  const { runwayDays, runwayStart, protectedSavings } = data.settings;
  if (!runwayDays || !runwayStart) return null;
  const start = new Date(runwayStart + 'T00:00:00');
  const today = new Date(todayKey() + 'T00:00:00');
  const elapsed = Math.floor((today.getTime() - start.getTime()) / 86400000);
  const remainingDays = Math.max(1, runwayDays - elapsed);
  return Math.max(0, (balance(data) - protectedSavings) / remainingDays);
}
export function avgDailySpend(txs: Transaction[], days: number): number {
  const cutoff = new Date(todayKey() + 'T00:00:00'); cutoff.setDate(cutoff.getDate() - (days - 1));
  const from = cutoff.toISOString().slice(0, 10);
  return sum(txs.filter(t => t.type === 'expense' && t.date >= from).map(t => t.amount)) / days;
}
/** Prediction: current month-end expense = spent so far + avg daily (last 30d) × days left. */
export function predictMonthEndExpense(txs: Transaction[], month: string): number {
  const spent = txSum(txs, 'expense', month);
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const today = todayKey();
  const dayOfMonth = today.startsWith(month) ? Number(today.slice(8, 10)) : daysInMonth;
  return spent + avgDailySpend(txs, 30) * Math.max(0, daysInMonth - dayOfMonth);
}
/** Unusual: expense > mean + 2σ of all expenses, or > 3× median, min ₹500. */
export function unusualExpenses(txs: Transaction[]): Transaction[] {
  const ex = txs.filter(t => t.type === 'expense');
  if (ex.length < 5) return [];
  const amounts = ex.map(t => t.amount).sort((a, b) => a - b);
  const mean = sum(amounts) / amounts.length;
  const sd = Math.sqrt(sum(amounts.map(a => (a - mean) ** 2)) / amounts.length);
  const median = amounts[Math.floor(amounts.length / 2)];
  const threshold = Math.max(mean + 2 * sd, median * 3, 500);
  return ex.filter(t => t.amount > threshold).sort((a, b) => b.amount - a.amount);
}
export function billStatus(bill: Bill): 'paid' | 'overdue' | 'due soon' | 'upcoming' {
  if (bill.paid) return 'paid';
  const today = todayKey();
  if (bill.dueDate < today) return 'overdue';
  const soon = new Date(today + 'T00:00:00'); soon.setDate(soon.getDate() + 7);
  return bill.dueDate <= soon.toISOString().slice(0, 10) ? 'due soon' : 'upcoming';
}
export function nextDueDate(bill: Bill): string {
  const d = new Date(bill.dueDate + 'T00:00:00');
  if (bill.recurrence === 'weekly') d.setDate(d.getDate() + 7);
  else if (bill.recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (bill.recurrence === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}
export interface ParsedEntry { type: 'income' | 'expense'; amount: number; category: string; description: string; date: string; tag: 'useful' | 'okay' | 'waste'; }
const CATEGORY_KEYWORDS: [string, string[]][] = [
  ['Food', ['food', 'lunch', 'dinner', 'breakfast', 'snack', 'pizza', 'burger', 'coffee', 'tea', 'restaurant', 'zomato', 'swiggy', 'groceries', 'grocery']],
  ['Transportation', ['travel', 'bus', 'auto', 'cab', 'uber', 'ola', 'petrol', 'fuel', 'metro', 'train', 'ticket']],
  ['Shopping', ['shopping', 'clothes', 'shirt', 'shoes', 'amazon', 'flipkart', 'gadget', 'phone']],
  ['Education', ['book', 'course', 'fees', 'tuition', 'exam', 'college', 'udemy']],
  ['Entertainment', ['movie', 'game', 'netflix', 'spotify', 'concert', 'party']],
  ['Healthcare', ['medicine', 'doctor', 'hospital', 'pharmacy', 'health']],
  ['Bills', ['bill', 'recharge', 'electricity', 'internet', 'wifi', 'subscription']],
  ['Rent', ['rent', 'hostel', 'pg']],
  ['Travel', ['trip', 'hotel', 'flight', 'vacation']],
];
/** Parse "120 food waste", "received 2000 pocket money", "yesterday 60 bus useful". */
export function parseNaturalEntry(text: string): ParsedEntry | null {
  const lower = text.toLowerCase().trim();
  const amountMatch = lower.match(/(\d+(?:\.\d+)?)/);
  if (!amountMatch) return null;
  const amount = Number(amountMatch[1]);
  if (!amount || amount <= 0) return null;
  const isIncome = /(received|got|income|salary|pocket money|refund|earned|credited)/.test(lower);
  let category = isIncome ? 'Pocket Money' : 'Other';
  if (isIncome) {
    if (lower.includes('salary')) category = 'Salary';
    else if (lower.includes('freelance')) category = 'Freelance';
    else if (lower.includes('gift')) category = 'Gift';
    else if (lower.includes('refund')) category = 'Refund';
  } else {
    for (const [cat, words] of CATEGORY_KEYWORDS) if (words.some(w => lower.includes(w))) { category = cat; break; }
  }
  const tag = lower.includes('waste') ? 'waste' : lower.includes('useful') ? 'useful' : 'okay';
  let date = todayKey();
  if (lower.includes('yesterday')) {
    const d = new Date(todayKey() + 'T00:00:00'); d.setDate(d.getDate() - 1);
    date = d.toISOString().slice(0, 10);
  }
  const description = text.replace(amountMatch[0], '').replace(/\b(waste|useful|okay|yesterday|today|received|got)\b/gi, '').trim() || category;
  return { type: isIncome ? 'income' : 'expense', amount, category, description, date, tag };
}
export const fmt = (n: number, currency = '₹') =>
  `${currency}${n.toLocaleString('en-IN', { maximumFractionDigits: n % 1 ? 2 : 0 })}`;
export const pct = (n: number) => `${Math.round(n)}%`;
