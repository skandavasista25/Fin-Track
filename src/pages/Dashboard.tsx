import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Sparkles } from 'lucide-react';
import { Card, Empty, Progress, Ring, TagChip, chartTooltip } from '../components/ui';
import type { Ctx } from '../components/common';
import { expenseCategories } from '../components/common';
import { balance, billStatus, debtRemaining, fmt, goalSaved, inMonth, monthRemaining, rolloverInto, sum, txSum, utilization } from '../lib/calc';
import { PAYMENT_METHODS, colorFor } from '../lib/types';

export default function Dashboard({ ctx }: { ctx: Ctx }) {
  const { data, month } = ctx;
  const [editingPlan, setEditingPlan] = useState<string | null>(null);
  const [planValue, setPlanValue] = useState('');
  const rollover = rolloverInto(data, month);
  const income = txSum(data.transactions, 'income', month);
  const expenses = txSum(data.transactions, 'expense', month);
  const billsPaid = sum(data.bills.filter(b => b.paid && b.lastPaidDate && inMonth(b.lastPaidDate, month)).map(b => b.amount));
  const billsPlanned = sum(data.bills.map(b => b.amount));
  const savings = sum(data.contributions.filter(c => inMonth(c.date, month)).map(c => c.amount));
  const savingsPlanned = sum(data.goals.map(g => g.monthlyTarget || 0));
  const debtPaid = sum(data.repayments.filter(r => inMonth(r.date, month)).map(r => r.amount));
  const debtPlanned = sum(data.debts.filter(d => d.direction === 'borrowed').map(d => d.plannedMonthly || 0));
  const remaining = monthRemaining(data, month, rollover);
  const bal = balance(data);
  const overallBudget = data.budgets.find(b => b.month === month && b.category === '__overall__' && b.kind === 'budget')?.amount || 0;
  const plannedIncome = sum(data.budgets.filter(b => b.month === month && b.kind === 'plannedIncome').map(b => b.amount));
  const prevMonth = (() => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
  const prevExpenses = txSum(data.transactions, 'expense', prevMonth);
  const expenseDelta = prevExpenses > 0 ? ((expenses - prevExpenses) / prevExpenses) * 100 : null;

  const summary = [
    { label: 'Rollover', value: rollover, toggle: true },
    { label: 'Income', value: income }, { label: 'Expenses', value: expenses },
    { label: 'Bills', value: billsPlanned }, { label: 'Savings', value: savings },
    { label: 'Debt', value: sum(data.debts.filter(d => d.direction === 'borrowed').map(d => debtRemaining(d, data.repayments))) },
  ];
  const overview = [
    { name: 'Rollover', planned: rollover, actual: rollover },
    { name: 'Income', planned: plannedIncome, actual: income },
    { name: 'Expenses', planned: overallBudget, actual: expenses },
    { name: 'Bills', planned: billsPlanned, actual: billsPaid },
    { name: 'Savings', planned: savingsPlanned, actual: savings },
    { name: 'Debt', planned: debtPlanned, actual: debtPaid },
  ];
  const cashFlow = overview.slice(2).map(o => ({ name: o.name, Planned: o.planned, Actual: o.actual }));
  const allocation = [
    { name: 'Expenses', value: expenses, color: '#EC4899' },
    { name: 'Bills', value: billsPaid, color: '#EAB308' },
    { name: 'Savings', value: savings, color: '#34D399' },
    { name: 'Debt paid', value: debtPaid, color: '#5B8DEF' },
  ].filter(a => a.value > 0);
  const amountLeftData = [
    { name: 'Left', value: Math.max(0, remaining), color: '#34D399' },
    { name: 'Used', value: Math.max(0, rollover + income - remaining), color: '#404040' },
  ];
  const daily = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const key = `${month}-${String(i + 1).padStart(2, '0')}`;
      return { day: i + 1, Expenses: sum(data.transactions.filter(t => t.type === 'expense' && t.date === key).map(t => t.amount)),
        Income: sum(data.transactions.filter(t => t.type === 'income' && t.date === key).map(t => t.amount)) };
    });
  }, [data.transactions, month]);
  const last6 = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 - (5 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { name: d.toLocaleString('en-IN', { month: 'short' }),
      Income: txSum(data.transactions, 'income', key), Expenses: txSum(data.transactions, 'expense', key) };
  }), [data.transactions, month]);
  const byCategory = expenseCategories(data).map(c => ({
    name: c, value: sum(data.transactions.filter(t => t.type === 'expense' && t.category === c && inMonth(t.date, month)).map(t => t.amount)),
    color: colorFor(c, data.categories),
  })).filter(c => c.value > 0).sort((a, b) => b.value - a.value);
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const upcoming = data.bills.filter(b => !b.paid).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 4);
  const borrowed = data.debts.filter(d => d.direction === 'borrowed' && debtRemaining(d, data.repayments) > 0);
  const budgetCats = data.budgets.filter(b => b.month === month && b.kind === 'budget' && b.category !== '__overall__');
  const usedPct = overallBudget > 0 ? utilization(expenses, overallBudget) : 0;
  const daysLeft = (() => { const [y, m] = month.split('-').map(Number); const dim = new Date(y, m, 0).getDate();
    const now = new Date(); return now.getFullYear() === y && now.getMonth() === m - 1 ? dim - now.getDate() : 0; })();

  const savePlan = async (key: string) => {
    const amt = Number(planValue);
    if (isNaN(amt) || amt < 0) return;
    if (key === 'income') await ctx.store.set('budgets', `${month}_plannedIncome`, { month, category: '__plannedIncome__', kind: 'plannedIncome', amount: amt });
    if (key === 'expenses') await ctx.store.set('budgets', `${month}___overall__`, { month, category: '__overall__', kind: 'budget', amount: amt });
    setEditingPlan(null); ctx.toast('Planned amount saved.');
  };
  const planCell = (key: string, value: number) => editingPlan === key ? (
    <span className="flex items-center gap-1">
      <input className="input !w-24 !py-1" type="number" min="0" value={planValue} onChange={e => setPlanValue(e.target.value)} autoFocus />
      <button className="btn-primary !px-2 !py-1 text-xs" onClick={() => savePlan(key)}>Save</button>
    </span>
  ) : (
    <button className="amount hover:underline" title="Click to set planned amount"
      onClick={() => { setEditingPlan(key); setPlanValue(String(value || '')); }}>{fmt(value)}</button>
  );

  const plannedTable = (title: string, rows: { name: string; planned: number; actual: number; color?: string }[], onAdd: () => void) => (
    <Card title={title} pad={false} right={<button aria-label={`Add ${title}`} onClick={onAdd} className="rounded-md p-0.5 row-hover"><Plus size={16} /></button>}>
      {rows.length === 0 ? <Empty text={`No ${title.toLowerCase()} yet this month.`} /> : (
        <div className="overflow-x-auto"><table>
          <thead><tr><th>Name</th><th>Planned</th><th>Actual</th><th>%</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name}>
                <td><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.color || '#34D399' }} />{r.name}</td>
                <td className="amount">{fmt(r.planned)}</td><td className="amount">{fmt(r.actual)}</td>
                <td className="amount" style={{ color: r.planned > 0 && r.actual > r.planned && title !== 'Income' && title !== 'Savings' ? '#F87171' : '#34D399' }}>
                  {r.planned > 0 ? `${Math.round((r.actual / r.planned) * 100)}%` : '—'}</td>
              </tr>
            ))}
            <tr style={{ background: 'var(--raised)' }}>
              <td className="font-extrabold">TOTAL</td>
              <td className="amount">{fmt(sum(rows.map(r => r.planned)))}</td>
              <td className="amount">{fmt(sum(rows.map(r => r.actual)))}</td>
              <td className="amount" style={{ color: '#34D399' }}>{sum(rows.map(r => r.planned)) > 0 ? `${Math.round((sum(rows.map(r => r.actual)) / sum(rows.map(r => r.planned))) * 100)}%` : '—'}</td>
            </tr>
          </tbody></table></div>
      )}
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {summary.map(s => (
          <div key={s.label} className="card card-hover p-4">
            <div className="flex items-center justify-between">
              <span className="micro">{s.label}</span>
              {s.toggle && (
                <button aria-label="Toggle rollover" onClick={() => ctx.store.saveSettings({ rolloverEnabled: !data.settings.rolloverEnabled })}
                  className="h-5 w-9 rounded-full transition" style={{ background: data.settings.rolloverEnabled ? '#34D399' : 'var(--border)' }}>
                  <span className="block h-4 w-4 rounded-full bg-white transition-all" style={{ marginLeft: data.settings.rolloverEnabled ? 18 : 2 }} />
                </button>
              )}
            </div>
            <div className="amount mt-2 text-2xl">{fmt(s.value)}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Total Balance', value: bal, sub: 'All time, incl. starting balance', color: 'var(--muted)' },
          { label: 'Monthly Income', value: income, sub: plannedIncome ? `Planned ${fmt(plannedIncome)}` : 'No planned income set', color: '#34D399' },
          { label: 'Monthly Expenses', value: expenses, sub: expenseDelta === null ? 'No last-month data' : `${expenseDelta >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(expenseDelta))}% vs last month`, color: '#EC4899' },
          { label: 'Remaining Budget', value: overallBudget ? overallBudget - expenses : remaining, sub: overallBudget ? `${Math.round(usedPct)}% of ${fmt(overallBudget)} used` : 'Set a budget in Budget page', color: '#EAB308' },
        ].map(k => (
          <div key={k.label} className="card card-hover p-4">
            <div className="micro">{k.label}</div>
            <div className="amount mt-1.5 text-[26px]">{fmt(k.value)}</div>
            <div className="mt-1 text-xs font-semibold" style={{ color: k.color }}>{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-4">
        <Card title="Overview" pad={false}>
          <table><thead><tr><th></th><th>Planned</th><th>Actual</th></tr></thead>
            <tbody>
              {overview.map(o => (
                <tr key={o.name}><td className="font-semibold">{o.name}</td>
                  <td>{o.name === 'Income' ? planCell('income', o.planned) : o.name === 'Expenses' ? planCell('expenses', o.planned) : <span className="amount">{fmt(o.planned)}</span>}</td>
                  <td className="amount">{fmt(o.actual)}</td></tr>
              ))}
              <tr style={{ background: 'var(--raised)' }}><td className="font-extrabold">REMAINING</td>
                <td className="amount">{fmt(rollover + plannedIncome - overallBudget - savingsPlanned - debtPlanned)}</td>
                <td className="amount">{fmt(remaining)}</td></tr>
            </tbody></table>
          <p className="px-4 pb-3 text-xs" style={{ color: 'var(--faint)' }}>Click Planned Income / Expenses to edit.</p>
        </Card>

        <Card title="Amount Left">
          <div className="relative h-[190px]">
            <ResponsiveContainer><PieChart>
              <Pie data={amountLeftData} dataKey="value" innerRadius={58} outerRadius={82} paddingAngle={2} stroke="none">
                {amountLeftData.map(d => <Cell key={d.name} fill={d.color} />)}
              </Pie><Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
            </PieChart></ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="amount text-2xl">{fmt(remaining)}</span><span className="micro">remaining</span>
            </div>
          </div>
        </Card>

        <Card title="Cash Flow">
          <div className="h-[190px]"><ResponsiveContainer>
            <BarChart data={cashFlow} layout="vertical" margin={{ left: 8, right: 12 }}>
              <CartesianGrid stroke="rgba(161,161,161,.18)" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(v: number) => `₹${v / 1000}k`} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#A1A1A1', fontSize: 12 }} width={62} />
              <Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
              <Bar dataKey="Planned" fill="#525252" radius={[0, 4, 4, 0]} />
              <Bar dataKey="Actual" fill="#34D399" radius={[0, 4, 4, 0]} />
            </BarChart></ResponsiveContainer></div>
          <div className="flex gap-4 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: '#525252' }} />Planned</span>
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: '#34D399' }} />Actual</span>
          </div>
        </Card>

        <Card title="Allocation">
          {allocation.length === 0 ? <Empty text="Add expenses, bills or savings to see allocation." /> : (
            <div className="flex items-center gap-3">
              <div className="h-[170px] w-[55%]"><ResponsiveContainer><PieChart>
                <Pie data={allocation} dataKey="value" innerRadius={42} outerRadius={72} paddingAngle={2} stroke="none">
                  {allocation.map(a => <Cell key={a.name} fill={a.color} />)}
                </Pie><Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
              </PieChart></ResponsiveContainer></div>
              <div className="space-y-2 text-sm">
                {allocation.map(a => (
                  <div key={a.name}><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
                    <span className="font-semibold">{a.name}</span>
                    <div className="amount text-xs" style={{ color: 'var(--muted)' }}>{fmt(a.value)} · {Math.round((a.value / sum(allocation.map(x => x.value))) * 100)}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Monthly Spending" className="xl:col-span-2">
          <div className="h-[240px]"><ResponsiveContainer>
            <BarChart data={daily} margin={{ left: 4, right: 8 }}>
              <CartesianGrid stroke="rgba(161,161,161,.18)" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#737373', fontSize: 11 }} />
              <YAxis tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(v: number) => `₹${v}`} width={52} />
              <Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} labelFormatter={d => `Day ${d}`} />
              <Bar dataKey="Income" fill="#34D399" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Expenses" fill="#EC4899" radius={[4, 4, 0, 0]} />
            </BarChart></ResponsiveContainer></div>
        </Card>
        <div className="card overflow-hidden" style={{ borderLeft: '3px solid #A78BFA' }}>
          <div className="p-5">
            <div className="flex items-center gap-2 font-bold" style={{ color: '#A78BFA' }}><Sparkles size={18} /> AI Insights</div>
            {data.transactions.length === 0 ? (
              <p className="mt-3 text-sm" style={{ color: 'var(--muted)' }}>Add your first transactions and FinTrack will compute insights from your real data — no fake tips.</p>
            ) : overallBudget > 0 ? (
              <>
                <p className="mt-3 text-[15px] leading-relaxed">You've spent <b>{Math.round(usedPct)}%</b> of your budget
                  {daysLeft > 0 ? <> with <b>{daysLeft} days</b> left in the month.</> : '.'}</p>
                <p className="display mt-3 text-lg font-bold">{usedPct <= 80 ? 'Your spending is on track!' : usedPct <= 100 ? 'Careful — close to your limit.' : 'Budget exceeded. Time to slow down.'}</p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                Top category this month: <b style={{ color: 'var(--text)' }}>{byCategory[0]?.name || '—'}</b>
                {byCategory[0] ? ` at ${fmt(byCategory[0].value)}.` : '.'} Set a monthly budget to unlock pace insights.</p>
            )}
            <button className="btn-ai mt-4 w-full" onClick={() => ctx.navigate('ai')}>Optimise Budget</button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Income vs Expenses" className="xl:col-span-2">
          <div className="h-[220px]"><ResponsiveContainer>
            <AreaChart data={last6} margin={{ left: 4, right: 8 }}>
              <CartesianGrid stroke="rgba(161,161,161,.18)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#737373', fontSize: 11 }} />
              <YAxis tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(v: number) => `₹${v / 1000}k`} width={48} />
              <Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
              <Area type="monotone" dataKey="Income" stroke="#34D399" strokeWidth={2.5} fill="#34D399" fillOpacity={0.14} />
              <Area type="monotone" dataKey="Expenses" stroke="#EC4899" strokeWidth={2.5} fill="#EC4899" fillOpacity={0.12} />
            </AreaChart></ResponsiveContainer></div>
        </Card>
        <Card title="Spending by Category">
          {byCategory.length === 0 ? <Empty text="No expenses this month yet." /> : (
            <div className="flex items-center gap-3">
              <div className="relative h-[180px] w-[52%]"><ResponsiveContainer><PieChart>
                <Pie data={byCategory} dataKey="value" innerRadius={46} outerRadius={74} paddingAngle={2} stroke="none">
                  {byCategory.map(c => <Cell key={c.name} fill={c.color} />)}
                </Pie><Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
              </PieChart></ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="amount text-lg">{fmt(expenses)}</span><span className="micro">total</span>
                </div>
              </div>
              <div className="max-h-[190px] flex-1 space-y-1.5 overflow-y-auto text-sm">
                {byCategory.map(c => (
                  <div key={c.name} className="flex items-center justify-between gap-2">
                    <span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}</span>
                    <span className="amount text-xs">{fmt(c.value)} · {expenses ? Math.round((c.value / expenses) * 100) : 0}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plannedTable('Income',
          [...new Set(data.transactions.filter(t => t.type === 'income' && inMonth(t.date, month)).map(t => t.category))]
            .map(c => ({ name: c, planned: 0, actual: sum(data.transactions.filter(t => t.type === 'income' && t.category === c && inMonth(t.date, month)).map(t => t.amount)), color: colorFor(c, data.categories) })),
          () => ctx.openTx({ type: 'income', category: 'Pocket Money' }))}
        {plannedTable('Expenses',
          byCategory.map(c => ({ name: c.name, planned: budgetCats.find(b => b.category === c.name)?.amount || 0, actual: c.value, color: c.color })),
          () => ctx.openTx({ type: 'expense' }))}
        {plannedTable('Bills',
          data.bills.map(b => ({ name: b.name, planned: b.amount, actual: b.paid && b.lastPaidDate && inMonth(b.lastPaidDate, month) ? b.amount : 0, color: '#EAB308' })),
          () => ctx.navigate('bills'))}
        <div className="space-y-4">
          {plannedTable('Savings',
            data.goals.map(g => ({ name: g.name, planned: g.monthlyTarget || 0,
              actual: sum(data.contributions.filter(c => c.goalId === g.id && inMonth(c.date, month)).map(c => c.amount)), color: '#34D399' })),
            () => ctx.navigate('goals'))}
          {plannedTable('Debt',
            borrowed.map(d => ({ name: d.person, planned: d.plannedMonthly || 0,
              actual: sum(data.repayments.filter(r => r.debtId === d.id && inMonth(r.date, month)).map(r => r.amount)), color: '#5B8DEF' })),
            () => ctx.navigate('debt'))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Budget Overview" className="xl:col-span-2">
          {budgetCats.length === 0 ? <Empty text="No category budgets yet. Set them in Budget Management."
            action={<button className="btn-primary" onClick={() => ctx.navigate('budget')}>Set budgets</button>} /> : (
            <div className="grid gap-3 sm:grid-cols-2">
              {budgetCats.map(b => {
                const spent = sum(data.transactions.filter(t => t.type === 'expense' && t.category === b.category && inMonth(t.date, month)).map(t => t.amount));
                return (
                  <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl p-3.5" style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}>
                    <div>
                      <div className="font-bold"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorFor(b.category, data.categories) }} />{b.category}</div>
                      <div className="amount mt-1 text-lg">{fmt(spent)}</div>
                      <div className="text-xs font-semibold" style={{ color: spent > b.amount ? '#F87171' : '#34D399' }}>
                        {spent > b.amount ? `${fmt(spent - b.amount)} over` : `${fmt(b.amount - spent)} left`}</div>
                    </div>
                    <Ring percent={utilization(spent, b.amount)} color={colorFor(b.category, data.categories)} />
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">Overall budget</span>
              <span className="amount">{fmt(expenses)} / {fmt(overallBudget)}</span></div>
            <Progress percent={usedPct} color={usedPct > 100 ? '#F87171' : usedPct > 80 ? '#EAB308' : undefined} />
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Upcoming Bills">
            {upcoming.length === 0 ? <Empty text="No upcoming bills." /> : upcoming.map(b => (
              <div key={b.id} className="flex items-center justify-between border-b py-2.5 last:border-0" style={{ borderColor: 'var(--border)' }}>
                <div><div className="font-semibold">{b.name}</div>
                  <div className="text-xs font-bold" style={{ color: billStatus(b) === 'overdue' ? '#F87171' : '#EAB308' }}>{billStatus(b)} · {b.dueDate}</div></div>
                <span className="amount">{fmt(b.amount)}</span>
              </div>
            ))}
            <button className="btn-ghost mt-3 w-full" onClick={() => ctx.navigate('bills')}>Manage bills</button>
          </Card>
          <Card title="Payment Methods">
            {PAYMENT_METHODS.map(p => {
              const spent = sum(data.transactions.filter(t => t.type === 'expense' && t.paymentMethod === p && inMonth(t.date, month)).map(t => t.amount));
              const got = sum(data.transactions.filter(t => t.type === 'income' && t.paymentMethod === p && inMonth(t.date, month)).map(t => t.amount));
              return (
                <div key={p} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-semibold"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorFor(p) === '#A1A1A1' ? '#34D399' : colorFor(p) }} />{p}</span>
                  <span className="amount text-xs"><span style={{ color: '#34D399' }}>+{fmt(got)}</span> · <span style={{ color: '#F87171' }}>-{fmt(spent)}</span></span>
                </div>
              );
            })}
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Recent Transactions" pad={false} className="xl:col-span-2">
          {recent.length === 0 ? <Empty text="No transactions yet. Add your first income or expense."
            action={<button className="btn-primary" onClick={() => ctx.openTx()}>Add transaction</button>} /> : (
            <div className="overflow-x-auto"><table>
              <thead><tr><th>Description</th><th>Category</th><th>Date</th><th>Tag</th><th className="!text-right">Amount</th></tr></thead>
              <tbody>{recent.map(t => (
                <tr key={t.id} className="cursor-pointer row-hover" onClick={() => ctx.openTx(t)}>
                  <td className="font-semibold">{t.description}</td>
                  <td><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorFor(t.category, data.categories) }} />{t.category}</td>
                  <td style={{ color: 'var(--muted)' }}>{t.date}</td>
                  <td><TagChip tag={t.tag} /></td>
                  <td className="amount !text-right" style={{ color: t.type === 'income' ? '#34D399' : '#F87171' }}>{t.type === 'income' ? '+' : '-'}{fmt(t.amount)}</td>
                </tr>
              ))}</tbody></table></div>
          )}
        </Card>
        <Card title="Savings Goals">
          {data.goals.length === 0 ? <Empty text="No savings goals yet."
            action={<button className="btn-primary" onClick={() => ctx.navigate('goals')}>Create goal</button>} /> :
            data.goals.slice(0, 4).map(g => {
              const saved = goalSaved(g.id, data.contributions);
              return (
                <div key={g.id} className="py-2.5">
                  <div className="flex justify-between text-sm"><span className="font-bold">{g.icon || '🎯'} {g.name}</span>
                    <span className="amount text-xs">{fmt(saved)} / {fmt(g.target)}</span></div>
                  <div className="mt-1.5"><Progress percent={utilization(saved, g.target)} color="#34D399" /></div>
                </div>
              );
            })}
          {borrowed.length > 0 && (
            <div className="mt-3 rounded-xl p-3 text-sm" style={{ background: 'rgba(248,113,113,.08)', border: '1px solid rgba(248,113,113,.4)' }}>
              Outstanding borrowed: <b className="amount">{fmt(sum(borrowed.map(d => debtRemaining(d, data.repayments))))}</b>
              <button className="ml-2 font-bold underline" onClick={() => ctx.navigate('debt')}>View</button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
