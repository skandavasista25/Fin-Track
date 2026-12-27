import type { FinData, Page } from '../lib/types';
import type { FinStore } from '../lib/store';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '../lib/types';
import { billStatus, debtRemaining, fmt, txSum, utilization } from '../lib/calc';

export interface Ctx {
  data: FinData; store: FinStore; month: string; setMonth: (m: string) => void;
  navigate: (p: Page) => void; search: string; setSearch: (s: string) => void;
  openTx: (preset?: Partial<import('../lib/types').Transaction>) => void;
  toast: (msg: string) => void; userName: string; email: string;
}
export const expenseCategories = (d: FinData) => [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...d.categories.filter(c => c.kind === 'expense' && !DEFAULT_EXPENSE_CATEGORIES.includes(c.name)).map(c => c.name),
];
export const incomeCategories = (d: FinData) => [
  ...DEFAULT_INCOME_CATEGORIES,
  ...d.categories.filter(c => c.kind === 'income' && !DEFAULT_INCOME_CATEGORIES.includes(c.name)).map(c => c.name),
];
export interface AppNotification { id: string; title: string; body: string; tone: 'red' | 'amber' | 'blue'; page: Page; }
export function computeNotifications(d: FinData, month: string): AppNotification[] {
  const out: AppNotification[] = [];
  for (const b of d.bills) {
    const s = billStatus(b);
    if (s === 'overdue') out.push({ id: `bill-overdue-${b.id}-${b.dueDate}`, title: 'Bill overdue', body: `${b.name} ${fmt(b.amount)} was due ${b.dueDate}`, tone: 'red', page: 'bills' });
    else if (s === 'due soon') out.push({ id: `bill-soon-${b.id}-${b.dueDate}`, title: 'Bill due soon', body: `${b.name} ${fmt(b.amount)} due ${b.dueDate}`, tone: 'amber', page: 'bills' });
  }
  const overall = d.budgets.find(b => b.month === month && b.category === '__overall__' && b.kind === 'budget');
  const expenses = txSum(d.transactions, 'expense', month);
  if (overall && overall.amount > 0) {
    const u = utilization(expenses, overall.amount);
    if (u >= 100) out.push({ id: `budget-over-${month}`, title: 'Budget exceeded', body: `Spent ${fmt(expenses)} of ${fmt(overall.amount)} (${Math.round(u)}%)`, tone: 'red', page: 'budget' });
    else if (u >= 80) out.push({ id: `budget-near-${month}`, title: 'Approaching budget limit', body: `${Math.round(u)}% of monthly budget used`, tone: 'amber', page: 'budget' });
  }
  for (const b of d.budgets.filter(x => x.month === month && x.kind === 'budget' && x.category !== '__overall__')) {
    const spent = d.transactions.filter(t => t.type === 'expense' && t.category === b.category && t.date.startsWith(month))
      .reduce((a, t) => a + t.amount, 0);
    if (b.amount > 0 && spent > b.amount)
      out.push({ id: `cat-over-${month}-${b.category}`, title: `${b.category} over budget`, body: `${fmt(spent)} spent vs ${fmt(b.amount)} planned`, tone: 'red', page: 'budget' });
  }
  const today = new Date().toISOString().slice(0, 10);
  for (const debt of d.debts) {
    const rem = debtRemaining(debt, d.repayments);
    if (rem > 0 && debt.dueDate && debt.dueDate < today)
      out.push({ id: `debt-overdue-${debt.id}`, title: debt.direction === 'borrowed' ? 'Repayment overdue' : 'Collection overdue',
        body: `${fmt(rem)} ${debt.direction === 'borrowed' ? 'owed to' : 'owed by'} ${debt.person}, due ${debt.dueDate}`, tone: 'red', page: 'debt' });
    else if (rem > 0 && debt.dueDate) {
      const soon = new Date(); soon.setDate(soon.getDate() + 7);
      if (debt.dueDate <= soon.toISOString().slice(0, 10))
        out.push({ id: `debt-soon-${debt.id}`, title: 'Debt due soon', body: `${fmt(rem)} with ${debt.person} due ${debt.dueDate}`, tone: 'amber', page: 'debt' });
    }
  }
  return out;
}
