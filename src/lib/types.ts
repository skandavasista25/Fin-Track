export type TxType = 'income' | 'expense';
export type Tag = 'useful' | 'okay' | 'waste';

export interface Transaction {
  id: string; type: TxType; amount: number; category: string;
  description: string; date: string; paymentMethod: string;
  tag?: Tag; receiptDataUrl?: string; createdAt?: number;
}
export interface Category { id: string; name: string; kind: TxType; color: string; icon: string; }
export interface Budget { id: string; month: string; category: string; amount: number; kind: 'budget' | 'plannedIncome'; }
export interface Bill {
  id: string; name: string; amount: number; dueDate: string;
  recurrence: 'once' | 'weekly' | 'monthly' | 'yearly';
  category: string; paid: boolean; lastPaidDate?: string;
}
export interface Debt {
  id: string; direction: 'borrowed' | 'lent'; person: string; amount: number;
  date: string; dueDate?: string; plannedMonthly?: number; note?: string;
}
export interface Repayment { id: string; debtId: string; amount: number; date: string; note?: string; }
export interface Goal {
  id: string; name: string; target: number; targetDate?: string;
  monthlyTarget?: number; icon?: string;
}
export interface Contribution { id: string; goalId: string; amount: number; date: string; note?: string; }
export interface Wish { id: string; name: string; amount: number; addedAt: number; status: 'waiting' | 'skipped' | 'bought'; }
export interface Settings {
  profileName: string; currency: string; startingBalance: number;
  protectedSavings: number; runwayDays: number | null; runwayStart: string | null;
  rolloverEnabled: boolean; accent: string;
}
export interface FinData {
  transactions: Transaction[]; categories: Category[]; budgets: Budget[];
  bills: Bill[]; debts: Debt[]; repayments: Repayment[];
  goals: Goal[]; contributions: Contribution[]; wishlist: Wish[];
  noSpendDays: string[]; readNotifications: string[]; settings: Settings;
}
export const DEFAULT_SETTINGS: Settings = {
  profileName: '', currency: '₹', startingBalance: 0, protectedSavings: 0,
  runwayDays: null, runwayStart: null, rolloverEnabled: true, accent: '#34D399'
};
export const DEFAULT_EXPENSE_CATEGORIES = ['Food', 'Shopping', 'Transportation', 'Education', 'Entertainment', 'Healthcare', 'Bills', 'Rent', 'Travel', 'Other'];
export const DEFAULT_INCOME_CATEGORIES = ['Pocket Money', 'Salary', 'Freelance', 'Gift', 'Refund', 'Other Income'];
export const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank', 'Card'];
export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#EAB308', Shopping: '#EC4899', Transportation: '#5B8DEF', Education: '#5B8DEF',
  Entertainment: '#A78BFA', Healthcare: '#34D399', Bills: '#EAB308', Rent: '#5B8DEF',
  Travel: '#14B8A6', Other: '#A1A1A1', 'Pocket Money': '#34D399', Salary: '#5B8DEF',
  Freelance: '#14B8A6', Gift: '#EC4899', Refund: '#5B8DEF', 'Other Income': '#A1A1A1'
};
export const colorFor = (name: string, custom: Category[] = []) =>
  custom.find(c => c.name === name)?.color || CATEGORY_COLORS[name] || '#A1A1A1';
export type Page = 'dashboard' | 'transactions' | 'analytics' | 'budget' | 'bills' | 'debt' | 'goals' | 'reports' | 'settings' | 'ai';
