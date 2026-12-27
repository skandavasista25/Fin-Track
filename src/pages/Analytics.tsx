import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, Empty, chartTooltip } from '../components/ui';
import { expenseCategories, type Ctx } from '../components/common';
import { avgDailySpend, fmt, inMonth, sum, todayKey, txSum } from '../lib/calc';
import { colorFor } from '../lib/types';

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';
export default function Analytics({ ctx }: { ctx: Ctx }) {
  const { data, month } = ctx;
  const [period, setPeriod] = useState<Period>('daily');
  const [flowTab, setFlowTab] = useState<'spending' | 'budget' | 'bills'>('spending');
  const expenses = txSum(data.transactions, 'expense', month);
  const income = txSum(data.transactions, 'income', month);
  const prevMonth = (() => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
  const prevExpenses = txSum(data.transactions, 'expense', prevMonth);
  const byCategory = expenseCategories(data).map(c => ({
    name: c, value: sum(data.transactions.filter(t => t.type === 'expense' && t.category === c && inMonth(t.date, month)).map(t => t.amount)),
    color: colorFor(c, data.categories),
  })).filter(c => c.value > 0).sort((a, b) => b.value - a.value);
  const tags = (['useful', 'okay', 'waste'] as const).map(tag => ({
    name: tag, value: sum(data.transactions.filter(t => t.type === 'expense' && t.tag === tag && inMonth(t.date, month)).map(t => t.amount)),
    color: tag === 'useful' ? '#34D399' : tag === 'okay' ? '#EAB308' : '#F87171',
  }));
  const usefulPct = expenses ? Math.round(((tags[0].value + tags[1].value * 0.5) / expenses) * 100) : 0;

  const series = useMemo(() => {
    if (period === 'daily') {
      const [y, m] = month.split('-').map(Number);
      return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
        const key = `${month}-${String(i + 1).padStart(2, '0')}`;
        return { name: String(i + 1), Expenses: sum(data.transactions.filter(t => t.type === 'expense' && t.date === key).map(t => t.amount)),
          Income: sum(data.transactions.filter(t => t.type === 'income' && t.date === key).map(t => t.amount)) };
      });
    }
    if (period === 'weekly') {
      return Array.from({ length: 8 }, (_, i) => {
        const end = new Date(todayKey() + 'T00:00:00'); end.setDate(end.getDate() - (7 - i) * 7);
        const start = new Date(end); start.setDate(start.getDate() - 6);
        const inRange = (t: { date: string }) => t.date >= start.toISOString().slice(0, 10) && t.date <= end.toISOString().slice(0, 10);
        return { name: `W${i + 1}`, Expenses: sum(data.transactions.filter(t => t.type === 'expense' && inRange(t)).map(t => t.amount)),
          Income: sum(data.transactions.filter(t => t.type === 'income' && inRange(t)).map(t => t.amount)) };
      });
    }
    const count = period === 'monthly' ? 12 : 5;
    return Array.from({ length: count }, (_, i) => {
      const [y, m] = month.split('-').map(Number);
      const d = period === 'monthly' ? new Date(y, m - 1 - (count - 1 - i), 1) : new Date(y - (count - 1 - i), 0, 1);
      const key = period === 'monthly' ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : String(d.getFullYear());
      const match = (t: { date: string }) => period === 'monthly' ? t.date.startsWith(key) : t.date.startsWith(key);
      return { name: period === 'monthly' ? d.toLocaleString('en-IN', { month: 'short' }) : key,
        Expenses: sum(data.transactions.filter(t => t.type === 'expense' && match(t)).map(t => t.amount)),
        Income: sum(data.transactions.filter(t => t.type === 'income' && match(t)).map(t => t.amount)) };
    });
  }, [data.transactions, month, period]);

  const flowRows = flowTab === 'spending' ? byCategory.slice(0, 6)
    : flowTab === 'budget' ? data.budgets.filter(b => b.month === month && b.kind === 'budget' && b.category !== '__overall__')
        .map(b => ({ name: b.category, value: b.amount, color: colorFor(b.category, data.categories) }))
    : data.bills.map(b => ({ name: b.name, value: b.amount, color: '#EAB308' })).slice(0, 6);
  const flowTotal = sum(flowRows.map(r => r.value));
  const heatmap = useMemo(() => Array.from({ length: 91 }, (_, i) => {
    const d = new Date(todayKey() + 'T00:00:00'); d.setDate(d.getDate() - (90 - i));
    const key = d.toISOString().slice(0, 10);
    const spent = sum(data.transactions.filter(t => t.type === 'expense' && t.date === key).map(t => t.amount));
    return { key, spent, noSpend: data.noSpendDays.includes(key) };
  }), [data.transactions, data.noSpendDays]);
  const streak = useMemo(() => {
    let s = 0; const d = new Date(todayKey() + 'T00:00:00');
    for (let i = 0; i < 365; i++) {
      const key = d.toISOString().slice(0, 10);
      const spent = data.transactions.some(t => t.type === 'expense' && t.date === key);
      if (spent && i > 0) break;
      if (!spent) s += 1;
      d.setDate(d.getDate() - 1);
    }
    return s;
  }, [data.transactions]);

  if (data.transactions.length === 0) return (
    <Card title="Analytics"><Empty text="No data yet. Add transactions and your analytics, graphs and useful-vs-waste breakdown will appear here."
      action={<button className="btn-primary" onClick={() => ctx.openTx()}>Add first transaction</button>} /></Card>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: 'Avg daily spend (30d)', value: fmt(Math.round(avgDailySpend(data.transactions, 30))), color: 'var(--text)' },
          { label: 'Highest category', value: byCategory[0] ? `${byCategory[0].name} · ${fmt(byCategory[0].value)}` : '—', color: byCategory[0]?.color || '#A1A1A1' },
          { label: 'vs previous month', value: prevExpenses ? `${expenses >= prevExpenses ? '▲' : '▼'} ${Math.abs(Math.round(((expenses - prevExpenses) / prevExpenses) * 100))}% expenses` : 'No last-month data', color: expenses > prevExpenses ? '#F87171' : '#34D399' },
          { label: 'Useful money score', value: `${usefulPct}% useful`, color: '#34D399' },
        ].map(k => (
          <div key={k.label} className="card card-hover p-4">
            <div className="micro">{k.label}</div>
            <div className="amount mt-1.5 text-xl" style={{ color: k.color }}>{k.value}</div>
          </div>
        ))}
      </div>

      <Card title="Spending Analysis" right={
        <span className="flex gap-1">{(['daily', 'weekly', 'monthly', 'yearly'] as Period[]).map(p => (
          <button key={p} onClick={() => setPeriod(p)} className="rounded-lg px-2.5 py-1 text-xs font-bold capitalize"
            style={period === p ? { background: '#34D399', color: '#052E22', borderColor: '#34D399' } : {}}>{p}</button>
        ))}</span>}>
        <div className="h-[280px]"><ResponsiveContainer>
          <BarChart data={series} margin={{ left: 4, right: 8 }}>
            <CartesianGrid stroke="rgba(161,161,161,.18)" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: '#737373', fontSize: 11 }} />
            <YAxis tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(v: number) => `₹${v}`} width={56} />
            <Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
            <Bar dataKey="Income" fill="#34D399" radius={[5, 5, 0, 0]} />
            <Bar dataKey="Expenses" fill="#EC4899" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Spending by Category">
          <div className="mb-3 flex gap-2">
            {(['spending', 'budget', 'bills'] as const).map(t => (
              <button key={t} onClick={() => setFlowTab(t)} className="btn-ghost !py-1.5 capitalize"
                style={flowTab === t ? { borderColor: '#34D399', color: '#34D399' } : {}}>{t}</button>
            ))}
          </div>
          {flowRows.length === 0 ? <Empty text={`No ${flowTab} data for this month.`} /> : (
            <div className="flex items-stretch gap-4">
              <div className="flex w-32 shrink-0 flex-col justify-center rounded-xl p-3" style={{ background: 'rgba(167,139,250,.16)', border: '1px solid rgba(167,139,250,.4)' }}>
                <span className="micro">Total</span>
                <span className="amount text-xl">{fmt(flowTotal)}</span>
              </div>
              <div className="flex-1 space-y-2.5">
                {flowRows.map(r => (
                  <div key={r.name} className="flex items-center gap-3">
                    <div className="h-6 flex-1 overflow-hidden rounded-full" style={{ background: 'rgba(148,163,184,.10)' }}>
                      <div className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${flowTotal ? Math.max(4, (r.value / flowTotal) * 100) : 0}%`,
                          background: r.color, opacity: .55 }} />
                    </div>
                    <span className="w-36 text-sm font-semibold" style={{ borderLeft: `3px solid ${r.color}`, paddingLeft: 8 }}>
                      {r.name}<span className="amount block text-xs" style={{ color: r.color }}>{fmt(r.value)}</span></span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card title="How Useful Was My Money?">
          <div className="flex items-center gap-4">
            <div className="relative h-[190px] w-[48%]"><ResponsiveContainer><PieChart>
              <Pie data={tags.filter(t => t.value > 0)} dataKey="value" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
                {tags.filter(t => t.value > 0).map(t => <Cell key={t.name} fill={t.color} />)}
              </Pie><Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
            </PieChart></ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="amount text-2xl">{usefulPct}%</span><span className="micro">useful score</span>
              </div>
            </div>
            <div className="flex-1 space-y-3">
              {tags.map(t => (
                <div key={t.name}>
                  <div className="flex justify-between text-sm font-bold capitalize">
                    <span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />{t.name}</span>
                    <span className="amount">{fmt(t.value)} · {expenses ? Math.round((t.value / expenses) * 100) : 0}%</span>
                  </div>
                </div>
              ))}
              <p className="rounded-xl p-3 text-sm" style={{ background: 'rgba(248,113,113,.10)', border: '1px solid rgba(248,113,113,.3)' }}>
                Waste = <b className="amount">{fmt(tags[2].value)}</b> you could have saved this month.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Spending Trend">
          <div className="h-[230px]"><ResponsiveContainer>
            <LineChart data={series} margin={{ left: 4, right: 8 }}>
              <CartesianGrid stroke="rgba(161,161,161,.18)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#737373', fontSize: 11 }} />
              <YAxis tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(v: number) => `₹${v}`} width={52} />
              <Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
              <Line type="monotone" dataKey="Expenses" stroke="#EC4899" strokeWidth={2.5} dot={{ r: 3, fill: '#EC4899' }} />
            </LineChart></ResponsiveContainer></div>
        </Card>
        <Card title="Income vs Expense">
          <div className="h-[230px]"><ResponsiveContainer>
            <AreaChart data={series} margin={{ left: 4, right: 8 }}>
              <CartesianGrid stroke="rgba(161,161,161,.18)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#737373', fontSize: 11 }} />
              <YAxis tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(v: number) => `₹${v}`} width={52} />
              <Tooltip {...chartTooltip} formatter={(v: number) => fmt(v)} />
              <Area type="monotone" dataKey="Income" stroke="#34D399" strokeWidth={2.5} fill="#34D399" fillOpacity={0.14} />
              <Area type="monotone" dataKey="Expenses" stroke="#EC4899" strokeWidth={2.5} fill="#EC4899" fillOpacity={0.12} />
            </AreaChart></ResponsiveContainer></div>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
            This month: income <b style={{ color: '#34D399' }}>{fmt(income)}</b> vs expenses <b style={{ color: '#F87171' }}>{fmt(expenses)}</b>
            {' '}· savings rate <b>{income ? Math.round(((income - expenses) / income) * 100) : 0}%</b>
          </p>
        </Card>
      </div>

      <Card title={`No-Spend Heatmap · 🔥 ${streak} day streak`}>
        <div className="flex flex-wrap gap-1">
          {heatmap.map(h => (
            <button key={h.key} title={`${h.key}: ${h.noSpend ? 'no-spend day' : fmt(h.spent)}`}
              onClick={async () => {
                if (h.noSpend) await ctx.store.remove('noSpendDays', h.key);
                else await ctx.store.set('noSpendDays', h.key, { date: h.key });
              }}
              className="h-4 w-4 rounded-[4px] transition hover:scale-125"
              style={{ background: h.noSpend ? '#34D399' : h.spent === 0 ? 'rgba(52,211,153,.35)' : h.spent < 200 ? 'rgba(52,211,153,.45)' : h.spent < 500 ? '#EAB308' : '#F87171' }} />
          ))}
        </div>
        <p className="mt-3 text-xs" style={{ color: 'var(--faint)' }}>Last 91 days. Green = no spend, red = heavy day. Click a day to mark/unmark a confirmed no-spend day.</p>
      </Card>
    </div>
  );
}
