import { describe, expect, it } from 'vitest';
import { balance, debtRemaining, debtStatus, parseNaturalEntry, remainingBudget, rolloverInto, unusualExpenses, utilization } from './calc';
import { DEFAULT_SETTINGS, type FinData, type Transaction } from './types';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(), type: 'expense', amount: 100, category: 'Food',
  description: 'x', date: '2026-12-10', paymentMethod: 'UPI', ...p,
});
const data = (p: Partial<FinData>): FinData => ({
  transactions: [], categories: [], budgets: [], bills: [], debts: [], repayments: [],
  goals: [], contributions: [], wishlist: [], noSpendDays: [], readNotifications: [],
  settings: { ...DEFAULT_SETTINGS }, ...p,
});

describe('money calculations', () => {
  it('balance = starting + income - expenses', () => {
    const d = data({ settings: { ...DEFAULT_SETTINGS, startingBalance: 1000 },
      transactions: [tx({ type: 'income', amount: 500 }), tx({ amount: 200 })] });
    expect(balance(d)).toBe(1300);
  });
  it('remaining budget and utilization', () => {
    expect(remainingBudget(5000, 3200)).toBe(1800);
    expect(utilization(2500, 5000)).toBe(50);
    expect(utilization(100, 0)).toBe(0);
  });
  it('rollover carries previous month remaining', () => {
    const d = data({ transactions: [
      tx({ type: 'income', amount: 3000, date: '2026-11-05' }),
      tx({ amount: 1200, date: '2026-11-20' }),
    ]});
    expect(rolloverInto(d, '2026-12')).toBe(1800);
  });
  it('debt remaining and status with partial repayments', () => {
    const debt = { id: 'd1', direction: 'borrowed' as const, person: 'A', amount: 1000, date: '2026-12-01' };
    const reps = [{ id: 'r1', debtId: 'd1', amount: 400, date: '2026-12-05' }];
    expect(debtRemaining(debt, reps)).toBe(600);
    expect(debtStatus(debt, reps)).toBe('partially paid');
    expect(debtStatus(debt, [...reps, { id: 'r2', debtId: 'd1', amount: 600, date: '2026-12-06' }])).toBe('fully paid');
    expect(debtStatus(debt, [])).toBe('pending');
  });
  it('unusual expense detection flags outliers only', () => {
    const txs = Array.from({ length: 10 }, () => tx({ amount: 100 }));
    txs.push(tx({ amount: 5000, description: 'big' }));
    const flagged = unusualExpenses(txs);
    expect(flagged).toHaveLength(1);
    expect(flagged[0].description).toBe('big');
  });
});

describe('natural language entry', () => {
  it('parses expense with category and tag', () => {
    const p = parseNaturalEntry('120 food waste');
    expect(p).toMatchObject({ type: 'expense', amount: 120, category: 'Food', tag: 'waste' });
  });
  it('parses income top-up', () => {
    const p = parseNaturalEntry('received 2000 pocket money');
    expect(p).toMatchObject({ type: 'income', amount: 2000, category: 'Pocket Money' });
  });
  it('parses transport yesterday', () => {
    const p = parseNaturalEntry('yesterday 60 bus useful');
    expect(p).toMatchObject({ amount: 60, category: 'Transportation', tag: 'useful' });
    expect(p!.date).not.toBe(parseNaturalEntry('60 bus')!.date);
  });
  it('rejects text without amount', () => {
    expect(parseNaturalEntry('food waste')).toBeNull();
  });
});
