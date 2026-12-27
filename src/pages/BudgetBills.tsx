import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Card, Empty, Field, Modal, Progress, Ring } from '../components/ui';
import { expenseCategories, type Ctx } from '../components/common';
import { balance, billStatus, fmt, inMonth, nextDueDate, safeToSpendToday, sum, todayKey, txSum, utilization } from '../lib/calc';
import { colorFor, type Bill } from '../lib/types';

export function Budget({ ctx }: { ctx: Ctx }) {
  const { data, month } = ctx;
  const expenses = txSum(data.transactions, 'expense', month);
  const overall = data.budgets.find(b => b.month === month && b.category === '__overall__' && b.kind === 'budget');
  const [overallInput, setOverallInput] = useState('');
  const [catInputs, setCatInputs] = useState<Record<string, string>>({});
  const [runway, setRunway] = useState('');
  const [protectedAmt, setProtectedAmt] = useState('');
  const safe = safeToSpendToday(data);
  const usedPct = overall ? utilization(expenses, overall.amount) : 0;

  const saveOverall = async () => {
    const amt = Number(overallInput);
    if (isNaN(amt) || amt < 0) { ctx.toast('Enter a valid budget amount.'); return; }
    await ctx.store.set('budgets', `${month}___overall__`, { month, category: '__overall__', kind: 'budget', amount: amt });
    setOverallInput(''); ctx.toast('Monthly budget saved.');
  };
  const saveCat = async (cat: string) => {
    const amt = Number(catInputs[cat]);
    if (isNaN(amt) || amt < 0) { ctx.toast('Enter a valid amount.'); return; }
    await ctx.store.set('budgets', `${month}_${cat}`, { month, category: cat, kind: 'budget', amount: amt });
    ctx.toast(`${cat} budget saved.`);
  };

  return (
    <div className="space-y-4">
      {overall && usedPct >= 100 && (
        <div className="flex items-center gap-3 rounded-xl p-4 font-bold" style={{ background: 'rgba(248,113,113,.14)', border: '1px solid rgba(248,113,113,.5)', color: '#F87171' }}>
          <AlertTriangle /> Budget exceeded — spent {fmt(expenses)} of {fmt(overall.amount)} ({Math.round(usedPct)}%).
        </div>
      )}
      {overall && usedPct >= 80 && usedPct < 100 && (
        <div className="flex items-center gap-3 rounded-xl p-4 font-bold" style={{ background: 'rgba(234,179,8,.14)', border: '1px solid rgba(234,179,8,.5)', color: '#EAB308' }}>
          <AlertTriangle /> Approaching your budget limit — {Math.round(usedPct)}% used, {fmt(overall.amount - expenses)} left.
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Monthly Budget">
          <div className="flex items-end justify-between">
            <div><div className="micro">Remaining budget</div>
              <div className="amount text-3xl">{fmt((overall?.amount || 0) - expenses)}</div>
              <div className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                {fmt(expenses)} spent of {fmt(overall?.amount || 0)} · {Math.round(usedPct)}% utilized</div></div>
            <Ring percent={usedPct} size={72} />
          </div>
          <div className="mt-4"><Progress percent={usedPct} color={usedPct > 100 ? '#F87171' : usedPct > 80 ? '#EAB308' : undefined} /></div>
          <p className="mt-2 text-xs" style={{ color: 'var(--faint)' }}>Remaining Budget = Monthly Budget − Total Monthly Expenses</p>
          <div className="mt-4 flex gap-2">
            <input className="input" type="number" min="0" placeholder={overall ? `Current: ${overall.amount}` : 'Set monthly budget ₹'}
              value={overallInput} onChange={e => setOverallInput(e.target.value)} />
            <button className="btn-primary shrink-0" onClick={saveOverall}>Save</button>
          </div>
        </Card>

        <Card title="Survival Runway">
          <div className="flex items-end justify-between">
            <div><div className="micro">Safe to spend today</div>
              <div className="amount text-3xl" style={{ color: '#34D399' }}>{safe === null ? '—' : fmt(Math.round(safe))}</div>
              <div className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                Balance {fmt(balance(data))} · protected {fmt(data.settings.protectedSavings)}
                {data.settings.runwayDays ? ` · ${data.settings.runwayDays}-day runway from ${data.settings.runwayStart}` : ' · no runway set'}</div></div>
          </div>
          <p className="mt-3 text-sm" style={{ color: 'var(--muted)' }}>
            For irregular income: pick how many days your current balance must last. Overspend today and tomorrow's safe amount drops automatically; no-spend days raise it.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[7, 15, 30].map(d => (
              <button key={d} className="btn-ghost" style={data.settings.runwayDays === d ? { borderColor: '#34D399', color: '#34D399' } : {}}
                onClick={async () => { await ctx.store.saveSettings({ runwayDays: d, runwayStart: todayKey() }); ctx.toast(`${d}-day runway started.`); }}>
                {d} days</button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <input className="input" type="number" min="1" placeholder="Custom days" value={runway} onChange={e => setRunway(e.target.value)} />
            <button className="btn-primary" onClick={async () => {
              const d = Number(runway);
              if (!d || d < 1) { ctx.toast('Enter runway days.'); return; }
              await ctx.store.saveSettings({ runwayDays: d, runwayStart: todayKey() }); setRunway(''); ctx.toast('Runway started.');
            }}>Start runway</button>
            <input className="input" type="number" min="0" placeholder="Protect savings ₹" value={protectedAmt} onChange={e => setProtectedAmt(e.target.value)} />
            <button className="btn-ghost" onClick={async () => {
              const amt = Number(protectedAmt);
              if (isNaN(amt) || amt < 0) { ctx.toast('Enter a valid amount.'); return; }
              await ctx.store.saveSettings({ protectedSavings: amt }); setProtectedAmt(''); ctx.toast('Protected savings updated.');
            }}>Protect savings</button>
          </div>
          {data.settings.runwayDays && (
            <button className="mt-3 text-sm font-bold underline" style={{ color: 'var(--muted)' }}
              onClick={() => ctx.store.saveSettings({ runwayDays: null, runwayStart: null })}>Clear runway</button>
          )}
        </Card>
      </div>

      <Card title="Category Budgets" pad={false}>
        <div className="overflow-x-auto"><table>
          <thead><tr><th>Category</th><th>Spent</th><th>Budget</th><th>Left</th><th className="w-44">Utilization</th><th>Set budget ₹</th></tr></thead>
          <tbody>
            {expenseCategories(data).map(cat => {
              const spent = sum(data.transactions.filter(t => t.type === 'expense' && t.category === cat && inMonth(t.date, month)).map(t => t.amount));
              const budget = data.budgets.find(b => b.month === month && b.category === cat && b.kind === 'budget')?.amount || 0;
              const u = utilization(spent, budget);
              return (
                <tr key={cat}>
                  <td className="font-semibold"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorFor(cat, data.categories) }} />{cat}</td>
                  <td className="amount">{fmt(spent)}</td>
                  <td className="amount">{budget ? fmt(budget) : '—'}</td>
                  <td className="amount" style={{ color: budget && spent > budget ? '#F87171' : '#34D399' }}>{budget ? fmt(budget - spent) : '—'}</td>
                  <td>{budget ? <><Progress percent={u} color={u > 100 ? '#F87171' : u > 80 ? '#EAB308' : colorFor(cat, data.categories)} />
                    <span className="text-xs font-bold" style={{ color: u > 100 ? '#F87171' : 'var(--muted)' }}>{Math.round(u)}%</span></> : <span style={{ color: 'var(--faint)' }}>not set</span>}</td>
                  <td><div className="flex gap-1.5">
                    <input className="input !w-24 !py-1.5" type="number" min="0" placeholder="0"
                      value={catInputs[cat] || ''} onChange={e => setCatInputs({ ...catInputs, [cat]: e.target.value })} />
                    <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => saveCat(cat)}>Save</button>
                  </div></td>
                </tr>
              );
            })}
          </tbody></table></div>
      </Card>
    </div>
  );
}

export function Bills({ ctx }: { ctx: Ctx }) {
  const [editing, setEditing] = useState<Partial<Bill> | null>(null);
  const bills = [...ctx.data.bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const statusColor = { paid: '#34D399', overdue: '#F87171', 'due soon': '#EAB308', upcoming: '#5B8DEF' };

  const pay = async (bill: Bill, logExpense: boolean) => {
    if (bill.recurrence === 'once') {
      await ctx.store.update('bills', bill.id, { paid: true, lastPaidDate: todayKey() });
    } else {
      await ctx.store.update('bills', bill.id, { paid: false, dueDate: nextDueDate(bill), lastPaidDate: todayKey() });
    }
    if (logExpense) await ctx.store.add('transactions', {
      type: 'expense', amount: bill.amount, category: bill.category || 'Bills',
      description: bill.name, date: todayKey(), paymentMethod: 'UPI', tag: 'useful',
    });
    ctx.toast(`${bill.name} marked paid${bill.recurrence !== 'once' ? ` — next due ${nextDueDate(bill)}` : ''}.`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Monthly bills total', value: fmt(sum(bills.map(b => b.amount))), color: 'var(--text)' },
          { label: 'Overdue', value: String(bills.filter(b => billStatus(b) === 'overdue').length), color: '#F87171' },
          { label: 'Due in 7 days', value: String(bills.filter(b => billStatus(b) === 'due soon').length), color: '#EAB308' },
        ].map(k => (
          <div key={k.label} className="card card-hover p-4"><div className="micro">{k.label}</div>
            <div className="amount mt-1 text-2xl" style={{ color: k.color }}>{k.value}</div></div>
        ))}
      </div>
      <Card title="Bill Reminders" pad={false} right={
        <button className="btn-ghost flex items-center gap-1 !px-2.5 !py-1 text-xs font-bold" onClick={() => setEditing({})}>
          <Plus size={14} /> Add bill</button>}>
        {bills.length === 0 ? <Empty text="No bills yet. Add rent, recharge, subscriptions — FinTrack will remind you before due dates."
          action={<button className="btn-primary" onClick={() => setEditing({})}>Add bill</button>} /> : (
          <div className="overflow-x-auto"><table>
            <thead><tr><th>Bill</th><th>Amount</th><th>Due date</th><th>Recurrence</th><th>Status</th><th></th></tr></thead>
            <tbody>{bills.map(b => {
              const s = billStatus(b);
              return (
                <tr key={b.id}>
                  <td className="font-semibold">{b.name}<div className="text-xs" style={{ color: 'var(--faint)' }}>{b.category}</div></td>
                  <td className="amount">{fmt(b.amount)}</td>
                  <td style={{ color: s === 'overdue' ? '#F87171' : 'var(--muted)' }}>{b.dueDate}</td>
                  <td className="capitalize" style={{ color: 'var(--muted)' }}>{b.recurrence}</td>
                  <td><span className="chip capitalize" style={{ color: statusColor[s], borderColor: statusColor[s] + '55', background: statusColor[s] + '14' }}>{s}</span></td>
                  <td><div className="flex flex-wrap justify-end gap-1.5">
                    {!b.paid && <>
                      <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => pay(b, true)}>Pay + log expense</button>
                      <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => pay(b, false)}>Mark paid</button>
                    </>}
                    {b.paid && <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => ctx.store.update('bills', b.id, { paid: false })}>Mark unpaid</button>}
                    <button aria-label="Edit bill" className="btn-ghost !p-2" onClick={() => setEditing(b)}><Pencil size={14} /></button>
                    <button aria-label="Delete bill" className="btn-ghost !p-2" onClick={async () => {
                      if (confirm(`Delete bill "${b.name}"?`)) { await ctx.store.remove('bills', b.id); ctx.toast('Bill deleted.'); }
                    }}><Trash2 size={14} /></button>
                  </div></td>
                </tr>
              );
            })}</tbody></table></div>
        )}
      </Card>
      {editing && <BillForm ctx={ctx} preset={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function BillForm({ ctx, preset, onClose }: { ctx: Ctx; preset: Partial<Bill>; onClose: () => void }) {
  const [name, setName] = useState(preset.name || '');
  const [amount, setAmount] = useState(preset.amount ? String(preset.amount) : '');
  const [dueDate, setDueDate] = useState(preset.dueDate || todayKey());
  const [recurrence, setRecurrence] = useState<Bill['recurrence']>(preset.recurrence || 'monthly');
  const [category, setCategory] = useState(preset.category || 'Bills');
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Enter the bill name.'); return; }
    if (!Number(amount) || Number(amount) <= 0) { setError('Enter an amount greater than 0.'); return; }
    if (!dueDate) { setError('Choose a due date.'); return; }
    const value = { name: name.trim(), amount: Number(amount), dueDate, recurrence, category, paid: preset.paid || false };
    if (preset.id) await ctx.store.update('bills', preset.id, value);
    else await ctx.store.add('bills', value);
    ctx.toast('Bill saved.'); onClose();
  };
  return (
    <Modal title={preset.id ? 'Edit Bill' : 'Add Bill'} onClose={onClose}>
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        <div className="col-span-2"><Field label="Bill name"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Hostel rent, Jio recharge" autoFocus /></Field></div>
        <Field label="Amount (₹)"><input className="input" type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        <Field label="Due date"><input className="input" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></Field>
        <Field label="Recurrence"><select className="input" value={recurrence} onChange={e => setRecurrence(e.target.value as Bill['recurrence'])}>
          <option value="once">One-time</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
        </select></Field>
        <Field label="Category"><select className="input" value={category} onChange={e => setCategory(e.target.value)}>
          {expenseCategories(ctx.data).map(c => <option key={c} value={c}>{c}</option>)}</select></Field>
        {error && <p className="col-span-2 text-sm font-bold" style={{ color: '#F87171' }}>{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" type="submit"><CheckCircle2 size={15} className="mr-1 inline" />Save bill</button>
        </div>
      </form>
    </Modal>
  );
}
