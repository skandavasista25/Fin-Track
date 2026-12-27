import { useMemo, useState } from 'react';
import { ArrowDownUp, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Card, Empty, TagChip } from '../components/ui';
import { expenseCategories, incomeCategories, type Ctx } from '../components/common';
import { fmt } from '../lib/calc';
import { PAYMENT_METHODS, colorFor } from '../lib/types';

export default function Transactions({ ctx }: { ctx: Ctx }) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [payFilter, setPayFilter] = useState('all');
  const [period, setPeriod] = useState<'month' | '30d' | 'all'>('month');
  const [sortAsc, setSortAsc] = useState(false);
  const rows = useMemo(() => {
    const q = ctx.search.toLowerCase();
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
    return ctx.data.transactions
      .filter(t => typeFilter === 'all' || t.type === typeFilter)
      .filter(t => catFilter === 'all' || t.category === catFilter)
      .filter(t => payFilter === 'all' || t.paymentMethod === payFilter)
      .filter(t => period === 'all' || (period === 'month' ? t.date.startsWith(ctx.month) : t.date >= cutoff.toISOString().slice(0, 10)))
      .filter(t => !q || `${t.description} ${t.category} ${t.paymentMethod}`.toLowerCase().includes(q))
      .sort((a, b) => sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  }, [ctx.data.transactions, ctx.search, ctx.month, typeFilter, catFilter, payFilter, period, sortAsc]);
  const income = rows.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const expense = rows.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0);

  return (
    <Card title="Transactions" pad={false} right={
      <button className="btn-ghost flex items-center gap-1 !px-2.5 !py-1 text-xs font-bold" onClick={() => ctx.openTx()}>
        <Plus size={14} /> Add</button>}>
      <div className="flex flex-wrap items-center gap-2 p-4 pb-0">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }} />
          <input className="input !pl-9" placeholder="Search transactions…" value={ctx.search} onChange={e => ctx.setSearch(e.target.value)} />
        </div>
        <select className="input !w-auto" value={typeFilter} onChange={e => setTypeFilter(e.target.value as typeof typeFilter)}>
          <option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option>
        </select>
        <select className="input !w-auto" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
          <option value="all">All categories</option>
          {[...expenseCategories(ctx.data), ...incomeCategories(ctx.data)].map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input !w-auto" value={payFilter} onChange={e => setPayFilter(e.target.value)}>
          <option value="all">All methods</option>{PAYMENT_METHODS.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="input !w-auto" value={period} onChange={e => setPeriod(e.target.value as typeof period)}>
          <option value="month">This month</option><option value="30d">Last 30 days</option><option value="all">All time</option>
        </select>
        <button className="btn-ghost flex items-center gap-1.5" onClick={() => setSortAsc(!sortAsc)}>
          <ArrowDownUp size={15} /> {sortAsc ? 'Oldest first' : 'Newest first'}</button>
      </div>
      <div className="flex gap-5 px-4 pt-3 text-sm font-bold">
        <span style={{ color: '#34D399' }}>+{fmt(income)}</span>
        <span style={{ color: '#F87171' }}>-{fmt(expense)}</span>
        <span style={{ color: 'var(--muted)' }}>{rows.length} entries</span>
      </div>
      {rows.length === 0 ? <Empty text="No transactions match. Add one or clear filters."
        action={<button className="btn-primary" onClick={() => ctx.openTx()}>Add transaction</button>} /> : (
        <div className="overflow-x-auto p-2"><table>
          <thead><tr><th>Description</th><th>Category</th><th>Method</th><th>Date</th><th>Tag</th><th className="!text-right">Amount</th><th></th></tr></thead>
          <tbody>{rows.map(t => (
            <tr key={t.id} className="row-hover">
              <td className="font-semibold">{t.description}
                {t.receiptDataUrl && <img src={t.receiptDataUrl} alt="Receipt" className="ml-2 inline h-8 w-8 rounded-lg object-cover align-middle" />}</td>
              <td><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorFor(t.category, ctx.data.categories) }} />{t.category}</td>
              <td style={{ color: 'var(--muted)' }}>{t.paymentMethod}</td>
              <td style={{ color: 'var(--muted)' }}>{t.date}</td>
              <td><TagChip tag={t.tag} /></td>
              <td className="amount !text-right" style={{ color: t.type === 'income' ? '#34D399' : '#F87171' }}>
                {t.type === 'income' ? '+' : '-'}{fmt(t.amount)}</td>
              <td><div className="flex gap-1">
                <button aria-label="Edit" className="btn-ghost !p-2" onClick={() => ctx.openTx(t)}><Pencil size={14} /></button>
                <button aria-label="Delete" className="btn-ghost !p-2" onClick={async () => {
                  if (confirm(`Delete "${t.description}" ${fmt(t.amount)}?`)) { await ctx.store.remove('transactions', t.id); ctx.toast('Transaction deleted.'); }
                }}><Trash2 size={14} /></button>
              </div></td>
            </tr>
          ))}</tbody></table></div>
      )}
    </Card>
  );
}
