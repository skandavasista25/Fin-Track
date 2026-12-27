import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Card, Empty, Field, Modal, Progress } from '../components/ui';
import type { Ctx } from '../components/common';
import { debtRemaining, debtRepaid, debtStatus, fmt, goalSaved, sum, todayKey, utilization } from '../lib/calc';
import type { Debt, Goal, Wish } from '../lib/types';

export function DebtPage({ ctx }: { ctx: Ctx }) {
  const [editing, setEditing] = useState<Partial<Debt> | null>(null);
  const [repayFor, setRepayFor] = useState<Debt | null>(null);
  const borrowed = ctx.data.debts.filter(d => d.direction === 'borrowed');
  const lent = ctx.data.debts.filter(d => d.direction === 'lent');
  const owedByMe = sum(borrowed.map(d => debtRemaining(d, ctx.data.repayments)));
  const owedToMe = sum(lent.map(d => debtRemaining(d, ctx.data.repayments)));

  const section = (title: string, rows: Debt[], direction: Debt['direction']) => (
    <Card title={title} pad={false} right={
      <button className="btn-ghost flex items-center gap-1 !px-2.5 !py-1 text-xs font-bold"
        onClick={() => setEditing({ direction })}><Plus size={14} /> Add</button>}>
      {rows.length === 0 ? <Empty text={direction === 'borrowed' ? 'No borrowed money recorded.' : 'No money lent recorded.'} /> : (
        <div className="space-y-3 p-4">
          {rows.map(d => {
            const paid = debtRepaid(d.id, ctx.data.repayments);
            const rem = debtRemaining(d, ctx.data.repayments);
            const status = debtStatus(d, ctx.data.repayments);
            const history = ctx.data.repayments.filter(r => r.debtId === d.id).sort((a, b) => b.date.localeCompare(a.date));
            const overdue = rem > 0 && d.dueDate && d.dueDate < todayKey();
            return (
              <div key={d.id} className="rounded-xl p-4" style={{ background: 'var(--panel)', border: `1px solid ${overdue ? 'rgba(248,113,113,.5)' : 'var(--border)'}` }}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-bold">{d.person}
                      <span className="chip ml-2 capitalize" style={{
                        color: status === 'fully paid' ? '#34D399' : status === 'partially paid' ? '#EAB308' : '#F87171',
                        borderColor: 'currentColor' }}>{status}</span>
                      {overdue && <span className="chip ml-1" style={{ color: '#F87171', borderColor: '#F8717166' }}>overdue</span>}
                    </div>
                    <div className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                      {direction === 'borrowed' ? 'Borrowed' : 'Lent'} {d.date}{d.dueDate ? ` · due ${d.dueDate}` : ''}
                      {d.plannedMonthly ? ` · planned ${fmt(d.plannedMonthly)}/month` : ''}{d.note ? ` · ${d.note}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="amount text-xl">{fmt(rem)} <span className="text-xs" style={{ color: 'var(--muted)' }}>remaining</span></div>
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>{fmt(paid)} of {fmt(d.amount)} {direction === 'borrowed' ? 'repaid' : 'received'}</div>
                  </div>
                </div>
                <div className="mt-3"><Progress percent={utilization(paid, d.amount)} color="#34D399" /></div>
                {history.length > 0 && (
                  <div className="mt-3 space-y-1 text-xs" style={{ color: 'var(--muted)' }}>
                    {history.map(r => (
                      <div key={r.id} className="flex items-center justify-between">
                        <span>{r.date}{r.note ? ` · ${r.note}` : ''}</span>
                        <span className="flex items-center gap-2"><b className="amount" style={{ color: '#34D399' }}>{fmt(r.amount)}</b>
                          <button aria-label="Delete repayment" onClick={async () => {
                            if (confirm('Delete this repayment record?')) await ctx.store.remove('debtRepayments', r.id);
                          }}><Trash2 size={12} /></button></span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {rem > 0 && <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => setRepayFor(d)}>
                    {direction === 'borrowed' ? 'Record repayment' : 'Record received'}</button>}
                  <button className="btn-ghost flex items-center gap-1 !px-3 !py-1.5 text-xs" onClick={() => setEditing(d)}><Pencil size={13} /> Edit</button>
                  <button className="btn-ghost flex items-center gap-1 !px-3 !py-1.5 text-xs" onClick={async () => {
                    if (!confirm(`Delete debt record for ${d.person} and its history?`)) return;
                    for (const r of history) await ctx.store.remove('debtRepayments', r.id);
                    await ctx.store.remove('debts', d.id); ctx.toast('Debt record deleted.');
                  }}><Trash2 size={13} /> Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="card card-hover p-4"><div className="micro">Total I owe</div>
          <div className="amount mt-1 text-3xl" style={{ color: '#F87171' }}>{fmt(owedByMe)}</div></div>
        <div className="card card-hover p-4"><div className="micro">Total owed to me</div>
          <div className="amount mt-1 text-3xl" style={{ color: '#34D399' }}>{fmt(owedToMe)}</div></div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {section('Money Borrowed', borrowed, 'borrowed')}
        {section('Money Lent', lent, 'lent')}
      </div>
      {editing && <DebtForm ctx={ctx} preset={editing} onClose={() => setEditing(null)} />}
      {repayFor && <RepayForm ctx={ctx} debt={repayFor} onClose={() => setRepayFor(null)} />}
    </div>
  );
}

function DebtForm({ ctx, preset, onClose }: { ctx: Ctx; preset: Partial<Debt>; onClose: () => void }) {
  const [direction, setDirection] = useState<Debt['direction']>(preset.direction || 'borrowed');
  const [person, setPerson] = useState(preset.person || '');
  const [amount, setAmount] = useState(preset.amount ? String(preset.amount) : '');
  const [date, setDate] = useState(preset.date || todayKey());
  const [dueDate, setDueDate] = useState(preset.dueDate || '');
  const [planned, setPlanned] = useState(preset.plannedMonthly ? String(preset.plannedMonthly) : '');
  const [note, setNote] = useState(preset.note || '');
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!person.trim()) { setError('Enter the person\'s name.'); return; }
    if (!Number(amount) || Number(amount) <= 0) { setError('Enter an amount greater than 0.'); return; }
    const value = { direction, person: person.trim(), amount: Number(amount), date,
      ...(dueDate ? { dueDate } : {}), ...(planned ? { plannedMonthly: Number(planned) } : {}), note: note.trim() };
    if (preset.id) await ctx.store.update('debts', preset.id, value);
    else await ctx.store.add('debts', value);
    ctx.toast('Debt record saved.'); onClose();
  };
  return (
    <Modal title={preset.id ? 'Edit Debt' : 'Add Debt'} onClose={onClose}>
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        <div className="col-span-2 grid grid-cols-2 gap-2">
          {(['borrowed', 'lent'] as const).map(d => (
            <button key={d} type="button" onClick={() => setDirection(d)} className="rounded-xl py-2.5 font-bold capitalize"
              style={direction === d ? { background: d === 'borrowed' ? '#F87171' : '#34D399', color: '#0A0A0A' }
                : { background: 'var(--panel)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
              {d === 'borrowed' ? 'I borrowed' : 'I lent'}</button>
          ))}
        </div>
        <Field label="Person's name"><input className="input" value={person} onChange={e => setPerson(e.target.value)} autoFocus /></Field>
        <Field label="Amount (₹)"><input className="input" type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        <Field label={direction === 'borrowed' ? 'Borrowing date' : 'Date lent'}><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Due date (optional)"><input className="input" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></Field>
        <Field label="Planned monthly (₹, optional)"><input className="input" type="number" min="0" value={planned} onChange={e => setPlanned(e.target.value)} /></Field>
        <Field label="Note"><input className="input" value={note} onChange={e => setNote(e.target.value)} /></Field>
        {error && <p className="col-span-2 text-sm font-bold" style={{ color: '#F87171' }}>{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" type="submit">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function RepayForm({ ctx, debt, onClose }: { ctx: Ctx; debt: Debt; onClose: () => void }) {
  const remaining = debtRemaining(debt, ctx.data.repayments);
  const [amount, setAmount] = useState(String(remaining));
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) { setError('Enter an amount greater than 0.'); return; }
    if (amt > remaining) { setError(`Amount is more than remaining ${fmt(remaining)}.`); return; }
    await ctx.store.add('debtRepayments', { debtId: debt.id, amount: amt, date, note: note.trim() });
    ctx.toast(amt >= remaining ? 'Fully settled! 🎉' : 'Partial repayment recorded.'); onClose();
  };
  return (
    <Modal title={debt.direction === 'borrowed' ? `Repay ${debt.person}` : `Received from ${debt.person}`} onClose={onClose}>
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        <Field label={`Amount (₹) · remaining ${fmt(remaining)}`}><input className="input" type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></Field>
        <Field label="Date"><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <div className="col-span-2"><Field label="Note"><input className="input" value={note} onChange={e => setNote(e.target.value)} /></Field></div>
        {error && <p className="col-span-2 text-sm font-bold" style={{ color: '#F87171' }}>{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" type="submit">Record</button>
        </div>
      </form>
    </Modal>
  );
}

export function GoalsPage({ ctx }: { ctx: Ctx }) {
  const [editing, setEditing] = useState<Partial<Goal> | null>(null);
  const [contributeFor, setContributeFor] = useState<Goal | null>(null);
  const [wishName, setWishName] = useState('');
  const [wishAmount, setWishAmount] = useState('');
  const savedBySkipping = sum(ctx.data.wishlist.filter(w => w.status === 'skipped').map(w => w.amount));

  const addWish = async () => {
    if (!wishName.trim() || !Number(wishAmount)) { ctx.toast('Enter item name and amount.'); return; }
    await ctx.store.add('wishlist', { name: wishName.trim(), amount: Number(wishAmount), addedAt: Date.now(), status: 'waiting' });
    setWishName(''); setWishAmount(''); ctx.toast('Parked on 48-hour waitlist. Decide after cooldown.');
  };
  const decideWish = async (w: Wish, decision: 'skipped' | 'bought') => {
    await ctx.store.update('wishlist', w.id, { status: decision });
    if (decision === 'bought') ctx.openTx({ type: 'expense', amount: w.amount, description: w.name, category: 'Shopping' });
    else ctx.toast(`Skipped ${w.name} — ${fmt(w.amount)} saved! 🎉`);
  };

  return (
    <div className="space-y-4">
      <Card title="Savings Goals" pad={false} right={
        <button className="btn-ghost flex items-center gap-1 !px-2.5 !py-1 text-xs font-bold" onClick={() => setEditing({})}>
          <Plus size={14} /> New goal</button>}>
        {ctx.data.goals.length === 0 ? <Empty text="No savings goals yet. Create one — laptop, trip, emergency fund."
          action={<button className="btn-primary" onClick={() => setEditing({})}>Create goal</button>} /> : (
          <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
            {ctx.data.goals.map(g => {
              const saved = goalSaved(g.id, ctx.data.contributions);
              const pctDone = utilization(saved, g.target);
              const history = ctx.data.contributions.filter(c => c.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date));
              return (
                <div key={g.id} className="rounded-xl p-4" style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}>
                  <div className="flex items-start justify-between">
                    <div className="font-bold text-[17px]">{g.icon || '🎯'} {g.name}</div>
                    <span className="chip" style={{ color: '#34D399', borderColor: 'currentColor' }}>
                      {pctDone >= 100 ? 'completed 🎉' : `${Math.round(pctDone)}%`}</span>
                  </div>
                  <div className="amount mt-2 text-2xl">{fmt(saved)} <span className="text-sm" style={{ color: 'var(--muted)' }}>/ {fmt(g.target)}</span></div>
                  <div className="mt-2"><Progress percent={pctDone} color="#34D399" /></div>
                  <div className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>
                    {fmt(Math.max(0, g.target - saved))} to go{g.targetDate ? ` · by ${g.targetDate}` : ''}
                    {g.monthlyTarget ? ` · planned ${fmt(g.monthlyTarget)}/month` : ''}</div>
                  {history.slice(0, 3).map(c => (
                    <div key={c.id} className="mt-1.5 flex justify-between text-xs" style={{ color: 'var(--muted)' }}>
                      <span>{c.date}{c.note ? ` · ${c.note}` : ''}</span>
                      <span className="flex items-center gap-2"><b className="amount" style={{ color: '#34D399' }}>+{fmt(c.amount)}</b>
                        <button aria-label="Delete contribution" onClick={async () => {
                          if (confirm('Delete this contribution?')) await ctx.store.remove('goalContributions', c.id);
                        }}><Trash2 size={12} /></button></span>
                    </div>
                  ))}
                  <div className="mt-3 flex gap-2">
                    <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => setContributeFor(g)}>Add contribution</button>
                    <button aria-label="Edit goal" className="btn-ghost !p-2" onClick={() => setEditing(g)}><Pencil size={14} /></button>
                    <button aria-label="Delete goal" className="btn-ghost !p-2" onClick={async () => {
                      if (!confirm(`Delete goal "${g.name}" and its contributions?`)) return;
                      for (const c of history) await ctx.store.remove('goalContributions', c.id);
                      await ctx.store.remove('savingsGoals', g.id); ctx.toast('Goal deleted.');
                    }}><Trash2 size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="48-Hour Impulse Waitlist">
        <p className="mb-3 text-sm" style={{ color: 'var(--muted)' }}>
          Want something non-essential? Park it here for 48 hours. Most urges die overnight.
          {savedBySkipping > 0 && <> You've saved <b className="amount" style={{ color: '#34D399' }}>{fmt(savedBySkipping)}</b> by skipping so far.</>}
        </p>
        <div className="flex flex-wrap gap-2">
          <input className="input !w-56" placeholder="Item name" value={wishName} onChange={e => setWishName(e.target.value)} />
          <input className="input !w-32" type="number" min="0" placeholder="₹ amount" value={wishAmount} onChange={e => setWishAmount(e.target.value)} />
          <button className="btn-ai" onClick={addWish}>Park it 48h</button>
        </div>
        <div className="mt-4 space-y-2">
          {ctx.data.wishlist.filter(w => w.status === 'waiting').map(w => {
            const unlockAt = w.addedAt + 48 * 3600 * 1000;
            const hoursLeft = Math.max(0, Math.ceil((unlockAt - Date.now()) / 3600000));
            return (
              <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5"
                style={{ background: 'rgba(167,139,250,.10)', border: '1px solid rgba(167,139,250,.35)' }}>
                <span className="font-semibold">{w.name} · <span className="amount">{fmt(w.amount)}</span>
                  <span className="ml-2 text-xs font-bold" style={{ color: hoursLeft ? '#A78BFA' : '#34D399' }}>
                    {hoursLeft ? `🔒 ${hoursLeft}h cooldown left` : '🔓 cooldown over — still want it?'}</span></span>
                <span className="flex gap-2">
                  <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => decideWish(w, 'skipped')}>Skip it, save money</button>
                  <button className="btn-primary !px-3 !py-1.5 text-xs" disabled={hoursLeft > 0}
                    style={hoursLeft > 0 ? { opacity: .45, cursor: 'not-allowed' } : {}}
                    onClick={() => decideWish(w, 'bought')}>Buy now</button>
                  <button aria-label="Remove wish" className="btn-ghost !p-2" onClick={() => ctx.store.remove('wishlist', w.id)}><Trash2 size={14} /></button>
                </span>
              </div>
            );
          })}
          {ctx.data.wishlist.filter(w => w.status !== 'waiting').slice(0, 5).map(w => (
            <div key={w.id} className="flex justify-between px-1 text-sm" style={{ color: 'var(--muted)' }}>
              <span>{w.name} · {fmt(w.amount)}</span>
              <span className="font-bold" style={{ color: w.status === 'skipped' ? '#34D399' : '#EAB308' }}>{w.status}</span>
            </div>
          ))}
        </div>
      </Card>

      {editing && <GoalForm ctx={ctx} preset={editing} onClose={() => setEditing(null)} />}
      {contributeFor && <ContributeForm ctx={ctx} goal={contributeFor} onClose={() => setContributeFor(null)} />}
    </div>
  );
}

function GoalForm({ ctx, preset, onClose }: { ctx: Ctx; preset: Partial<Goal>; onClose: () => void }) {
  const [name, setName] = useState(preset.name || '');
  const [target, setTarget] = useState(preset.target ? String(preset.target) : '');
  const [targetDate, setTargetDate] = useState(preset.targetDate || '');
  const [monthly, setMonthly] = useState(preset.monthlyTarget ? String(preset.monthlyTarget) : '');
  const [icon, setIcon] = useState(preset.icon || '🎯');
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Enter a goal name.'); return; }
    if (!Number(target) || Number(target) <= 0) { setError('Enter a target greater than 0.'); return; }
    const value = { name: name.trim(), target: Number(target), icon,
      ...(targetDate ? { targetDate } : {}), ...(monthly ? { monthlyTarget: Number(monthly) } : {}) };
    if (preset.id) await ctx.store.update('savingsGoals', preset.id, value);
    else await ctx.store.add('savingsGoals', value);
    ctx.toast('Goal saved.'); onClose();
  };
  return (
    <Modal title={preset.id ? 'Edit Goal' : 'New Savings Goal'} onClose={onClose}>
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        <Field label="Icon"><select className="input" value={icon} onChange={e => setIcon(e.target.value)}>
          {['🎯', '💻', '✈️', '🏠', '🚗', '📱', '🎓', '🛡️', '💍', '🏋️'].map(i => <option key={i} value={i}>{i}</option>)}
        </select></Field>
        <Field label="Goal name"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. New laptop" autoFocus /></Field>
        <Field label="Target amount (₹)"><input className="input" type="number" min="0" value={target} onChange={e => setTarget(e.target.value)} /></Field>
        <Field label="Target date (optional)"><input className="input" type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} /></Field>
        <div className="col-span-2"><Field label="Planned monthly contribution (₹, optional)">
          <input className="input" type="number" min="0" value={monthly} onChange={e => setMonthly(e.target.value)} /></Field></div>
        {error && <p className="col-span-2 text-sm font-bold" style={{ color: '#F87171' }}>{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" type="submit">Save goal</button>
        </div>
      </form>
    </Modal>
  );
}

function ContributeForm({ ctx, goal, onClose }: { ctx: Ctx; goal: Goal; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number(amount) || Number(amount) <= 0) { setError('Enter an amount greater than 0.'); return; }
    await ctx.store.add('goalContributions', { goalId: goal.id, amount: Number(amount), date, note: note.trim() });
    ctx.toast(`Added ${fmt(Number(amount))} to ${goal.name}.`); onClose();
  };
  return (
    <Modal title={`Contribute to ${goal.name}`} onClose={onClose}>
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        <Field label="Amount (₹)"><input className="input" type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></Field>
        <Field label="Date"><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <div className="col-span-2"><Field label="Note"><input className="input" value={note} onChange={e => setNote(e.target.value)} /></Field></div>
        {error && <p className="col-span-2 text-sm font-bold" style={{ color: '#F87171' }}>{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" type="submit">Add contribution</button>
        </div>
      </form>
    </Modal>
  );
}
