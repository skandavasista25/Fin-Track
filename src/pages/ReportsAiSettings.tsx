import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { Card, Empty, Field, Progress } from '../components/ui';
import { expenseCategories, incomeCategories, type Ctx } from '../components/common';
import { avgDailySpend, balance, debtRemaining, fmt, goalSaved, inMonth, predictMonthEndExpense, sum, txSum, unusualExpenses, utilization } from '../lib/calc';
import { colorFor } from '../lib/types';

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export function Reports({ ctx }: { ctx: Ctx }) {
  const { data, month } = ctx;
  const [scope, setScope] = useState<'month' | 'year' | 'all'>('month');
  const year = month.slice(0, 4);
  const txs = data.transactions.filter(t => scope === 'all' || (scope === 'month' ? inMonth(t.date, month) : t.date.startsWith(year)))
    .sort((a, b) => a.date.localeCompare(b.date));
  const income = sum(txs.filter(t => t.type === 'income').map(t => t.amount));
  const expenses = sum(txs.filter(t => t.type === 'expense').map(t => t.amount));
  const byCategory = expenseCategories(data).map(c => ({
    category: c, amount: sum(txs.filter(t => t.type === 'expense' && t.category === c).map(t => t.amount)),
  })).filter(c => c.amount > 0).sort((a, b) => b.amount - a.amount);
  const label = scope === 'month' ? month : scope === 'year' ? year : 'all-time';

  const exportCsv = () => {
    const rows = [['Date', 'Type', 'Category', 'Description', 'Payment Method', 'Tag', 'Amount (INR)'],
      ...txs.map(t => [t.date, t.type, t.category, t.description, t.paymentMethod, t.tag || '', String(t.type === 'income' ? t.amount : -t.amount)])];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    download(`fintrack-${label}.csv`, new Blob([csv], { type: 'text/csv' }));
    ctx.toast('CSV report downloaded.');
  };
  const exportExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txs.map(t => ({
      Date: t.date, Type: t.type, Category: t.category, Description: t.description,
      'Payment Method': t.paymentMethod, Tag: t.tag || '', 'Amount (INR)': t.type === 'income' ? t.amount : -t.amount,
    }))), 'Transactions');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(byCategory.map(c => ({
      Category: c.category, 'Spent (INR)': c.amount, '% of expenses': expenses ? Math.round((c.amount / expenses) * 100) : 0,
    }))), 'Category Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { Metric: 'Income', 'Amount (INR)': income }, { Metric: 'Expenses', 'Amount (INR)': expenses },
      { Metric: 'Net', 'Amount (INR)': income - expenses }, { Metric: 'Current balance', 'Amount (INR)': balance(data) },
    ]), 'Summary');
    XLSX.writeFile(wb, `fintrack-${label}.xlsx`);
    ctx.toast('Excel report downloaded.');
  };
  const exportPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFillColor(13, 19, 34); doc.rect(0, 0, 210, 297, 'F');
    doc.setTextColor(147, 197, 253); doc.setFontSize(22); doc.text('FinTrack Report', 14, 20);
    doc.setTextColor(241, 245, 249); doc.setFontSize(12);
    doc.text(`Period: ${label}`, 14, 30);
    doc.text(`Income: Rs.${income.toLocaleString('en-IN')}   Expenses: Rs.${expenses.toLocaleString('en-IN')}   Net: Rs.${(income - expenses).toLocaleString('en-IN')}`, 14, 40);
    doc.text(`Current balance: Rs.${balance(data).toLocaleString('en-IN')}`, 14, 48);
    let y = 62;
    doc.setFontSize(14); doc.setTextColor(147, 197, 253); doc.text('Category summary', 14, y); y += 8;
    doc.setFontSize(11); doc.setTextColor(241, 245, 249);
    for (const c of byCategory) {
      doc.text(`${c.category}`, 14, y);
      doc.text(`Rs.${c.amount.toLocaleString('en-IN')} (${expenses ? Math.round((c.amount / expenses) * 100) : 0}%)`, 150, y);
      y += 7; if (y > 280) { doc.addPage(); doc.setFillColor(13, 19, 34); doc.rect(0, 0, 210, 297, 'F'); doc.setTextColor(241, 245, 249); y = 20; }
    }
    y += 6; doc.setFontSize(14); doc.setTextColor(147, 197, 253); doc.text('Transactions', 14, y); y += 8;
    doc.setFontSize(10); doc.setTextColor(241, 245, 249);
    for (const t of txs) {
      doc.text(`${t.date}  ${t.description.slice(0, 34)}  (${t.category})`, 14, y);
      doc.text(`${t.type === 'income' ? '+' : '-'}Rs.${t.amount.toLocaleString('en-IN')}`, 168, y);
      y += 6; if (y > 285) { doc.addPage(); doc.setFillColor(13, 19, 34); doc.rect(0, 0, 210, 297, 'F'); doc.setTextColor(241, 245, 249); y = 20; }
    }
    doc.save(`fintrack-${label}.pdf`);
    ctx.toast('PDF report downloaded.');
  };

  return (
    <div className="space-y-4">
      <Card title="Reports">
        <div className="flex flex-wrap items-center gap-2">
          {(['month', 'year', 'all'] as const).map(s => (
            <button key={s} onClick={() => setScope(s)} className="btn-ghost capitalize"
              style={scope === s ? { borderColor: '#34D399', color: '#34D399' } : {}}>
              {s === 'month' ? 'Monthly' : s === 'year' ? 'Annual' : 'All time'}</button>
          ))}
          <span className="flex-1" />
          <button className="btn-ghost flex items-center gap-2" onClick={exportCsv}><Download size={15} /> CSV</button>
          <button className="btn-ghost flex items-center gap-2" onClick={exportExcel}><FileSpreadsheet size={15} /> Excel</button>
          <button className="btn-primary flex items-center gap-2" onClick={exportPdf}><FileText size={15} /> PDF</button>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            { label: 'Income', value: income, color: '#34D399' },
            { label: 'Expenses', value: expenses, color: '#F87171' },
            { label: 'Net', value: income - expenses, color: income - expenses >= 0 ? '#34D399' : '#F87171' },
          ].map(k => (
            <div key={k.label} className="rounded-xl p-4" style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}>
              <div className="micro">{k.label}</div>
              <div className="amount mt-1 text-2xl" style={{ color: k.color }}>{fmt(k.value)}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Category-wise Report" pad={false}>
        {byCategory.length === 0 ? <Empty text="No expenses in this period." /> : (
          <div className="overflow-x-auto"><table>
            <thead><tr><th>Category</th><th>Spent</th><th>% of expenses</th><th className="w-52"></th></tr></thead>
            <tbody>{byCategory.map(c => (
              <tr key={c.category}>
                <td className="font-semibold"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorFor(c.category, data.categories) }} />{c.category}</td>
                <td className="amount">{fmt(c.amount)}</td>
                <td className="amount">{expenses ? Math.round((c.amount / expenses) * 100) : 0}%</td>
                <td><Progress percent={expenses ? (c.amount / expenses) * 100 : 0} color={colorFor(c.category, data.categories)} /></td>
              </tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

export function AiInsights({ ctx }: { ctx: Ctx }) {
  const { data, month } = ctx;
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const expenses = txSum(data.transactions, 'expense', month);
  const income = txSum(data.transactions, 'income', month);
  const overall = data.budgets.find(b => b.month === month && b.category === '__overall__' && b.kind === 'budget');
  const byCategory = expenseCategories(data).map(c => ({
    name: c, value: sum(data.transactions.filter(t => t.type === 'expense' && t.category === c && inMonth(t.date, month)).map(t => t.amount)),
  })).filter(c => c.value > 0).sort((a, b) => b.value - a.value);
  const waste = sum(data.transactions.filter(t => t.type === 'expense' && t.tag === 'waste' && inMonth(t.date, month)).map(t => t.amount));
  const predicted = predictMonthEndExpense(data.transactions, month);
  const unusual = unusualExpenses(data.transactions);
  const avg30 = avgDailySpend(data.transactions, 30);

  const insights: { title: string; body: string; tone: string }[] = [];
  if (data.transactions.length > 0) {
    if (byCategory[0]) insights.push({ title: 'Top spending category', tone: '#5B8DEF',
      body: `${byCategory[0].name} is ${fmt(byCategory[0].value)} (${expenses ? Math.round((byCategory[0].value / expenses) * 100) : 0}% of this month's expenses). Cutting it by 25% saves about ${fmt(Math.round(byCategory[0].value * 0.25))}.` });
    if (overall && overall.amount > 0) {
      const u = utilization(expenses, overall.amount);
      insights.push({ title: 'Budget pace', tone: u > 100 ? '#F87171' : u > 80 ? '#EAB308' : '#34D399',
        body: `You've used ${Math.round(u)}% of your ${fmt(overall.amount)} budget. Predicted month-end expenses: ${fmt(Math.round(predicted))} (method: spent so far + last-30-day average daily spend × days left).` });
    } else {
      insights.push({ title: 'Expense prediction', tone: '#A78BFA',
        body: `At your last-30-day average of ${fmt(Math.round(avg30))}/day, this month's expenses are predicted to reach about ${fmt(Math.round(predicted))}. Set a monthly budget for pace alerts.` });
    }
    if (waste > 0) insights.push({ title: 'Waste check', tone: '#F87171',
      body: `${fmt(waste)} tagged Waste this month. Halving it saves ${fmt(Math.round(waste / 2))} without touching useful spending.` });
    if (income > 0) insights.push({ title: 'Savings rate', tone: '#5B8DEF',
      body: `Income ${fmt(income)} vs expenses ${fmt(expenses)} = ${Math.round(((income - expenses) / income) * 100)}% savings rate this month.` });
    const skipped = sum(data.wishlist.filter(w => w.status === 'skipped').map(w => w.amount));
    if (skipped > 0) insights.push({ title: 'Impulse control', tone: '#5B8DEF',
      body: `The 48-hour waitlist has saved you ${fmt(skipped)} from skipped purchases.` });
  }

  const answer = (q: string): string => {
    const lower = q.toLowerCase();
    if (data.transactions.length === 0) return 'No data recorded yet. Add transactions first, then ask me about your balance, spending, budgets, bills, debts or goals.';
    if (lower.includes('balance')) return `Your current balance is ${fmt(balance(data))} (starting ${fmt(data.settings.startingBalance)} + all income − all expenses).`;
    if (lower.includes('top') || lower.includes('category') || lower.includes('most')) {
      return byCategory[0] ? `Your top category this month is ${byCategory[0].name} at ${fmt(byCategory[0].value)}.` : 'No expenses recorded this month.';
    }
    if (lower.includes('waste')) return `You tagged ${fmt(waste)} as Waste this month.`;
    if (lower.includes('budget')) return overall ? `Budget ${fmt(overall.amount)}, spent ${fmt(expenses)}, remaining ${fmt(overall.amount - expenses)} (${Math.round(utilization(expenses, overall.amount))}% used).` : 'No monthly budget set yet. Set one in Budget Management.';
    if (lower.includes('bill')) {
      const due = data.bills.filter(b => !b.paid).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return due.length ? `Next bills: ${due.slice(0, 3).map(b => `${b.name} ${fmt(b.amount)} due ${b.dueDate}`).join('; ')}.` : 'No unpaid bills.';
    }
    if (lower.includes('debt') || lower.includes('owe')) {
      const byMe = sum(data.debts.filter(d => d.direction === 'borrowed').map(d => debtRemaining(d, data.repayments)));
      const toMe = sum(data.debts.filter(d => d.direction === 'lent').map(d => debtRemaining(d, data.repayments)));
      return `You owe ${fmt(byMe)} in total, and ${fmt(toMe)} is owed to you.`;
    }
    if (lower.includes('goal') || lower.includes('saving')) {
      return data.goals.length ? data.goals.map(g => `${g.name}: ${fmt(goalSaved(g.id, data.contributions))} of ${fmt(g.target)}`).join('; ') + '.' : 'No savings goals yet.';
    }
    if (lower.includes('predict') || lower.includes('month end') || lower.includes('month-end'))
      return `Predicted month-end expenses: about ${fmt(Math.round(predicted))} (spent so far + 30-day average daily spend × days left).`;
    if (lower.includes('spend') || lower.includes('expense'))
      return `This month you spent ${fmt(expenses)} against income of ${fmt(income)}. Average daily spend (30 days): ${fmt(Math.round(avg30))}.`;
    return 'I answer only from your recorded FinTrack data. Try asking about balance, top category, waste, budget, bills, debts, goals, or month-end prediction.';
  };
  const ask = () => {
    if (!question.trim()) return;
    setChat([...chat, { role: 'user', text: question.trim() }, { role: 'ai', text: answer(question) }]);
    setQuestion('');
  };

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden" style={{ borderLeft: '3px solid #A78BFA' }}>
        <div className="p-5">
          <div className="flex items-center gap-2 text-lg font-bold" style={{ color: '#A78BFA' }}><Sparkles /> AI Insights</div>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Computed live from your recorded transactions — every number below is real, with its method labelled. No fake AI claims.</p>
        </div>
      </div>
      {insights.length === 0 ? (
        <Card title="Insights"><Empty text="Add transactions and insights will be computed from your real data."
          action={<button className="btn-ai" onClick={() => ctx.openTx()}>Add transaction</button>} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {insights.map(i => (
            <div key={i.title} className="card card-hover p-5" style={{ borderLeft: `4px solid ${i.tone}` }}>
              <div className="font-bold" style={{ color: i.tone }}>{i.title}</div>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{i.body}</p>
            </div>
          ))}
        </div>
      )}
      <Card title="Unusual Spending Detection">
        {unusual.length === 0 ? <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Nothing unusual detected. Method: expenses above mean + 2σ or 3× your median expense (minimum ₹500) get flagged here.</p> : (
          <div className="space-y-2">{unusual.map(t => (
            <div key={t.id} className="flex justify-between rounded-xl px-3.5 py-2.5 text-sm"
              style={{ background: 'rgba(234,179,8,.10)', border: '1px solid rgba(234,179,8,.4)' }}>
              <span><b>{t.description}</b> · {t.category} · {t.date}</span>
              <span className="amount" style={{ color: '#EAB308' }}>{fmt(t.amount)}</span>
            </div>
          ))}</div>
        )}
      </Card>
      <Card title="Ask FinTrack Assistant">
        <div className="space-y-3">
          {chat.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {['What is my balance?', 'Top category this month?', 'How much waste?', 'Predict month-end expenses', 'What do I owe?'].map(q => (
                <button key={q} className="btn-ghost !py-1.5 text-xs" onClick={() => setChat([{ role: 'user', text: q }, { role: 'ai', text: answer(q) }])}>{q}</button>
              ))}
            </div>
          )}
          {chat.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed"
                style={m.role === 'user'
                  ? { background: '#34D399', color: '#fff' }
                  : { background: 'rgba(167,139,250,.14)', border: '1px solid rgba(167,139,250,.35)' }}>{m.text}</div>
            </div>
          ))}
          <div className="flex gap-2">
            <input className="input" placeholder="Ask about your money…" value={question} onChange={e => setQuestion(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') ask(); }} />
            <button className="btn-ai flex shrink-0 items-center gap-1.5" onClick={ask}><Send size={15} /> Ask</button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function SettingsPage({ ctx, onLogout }: { ctx: Ctx; onLogout: () => void }) {
  const s = ctx.data.settings;
  const [name, setName] = useState(s.profileName || ctx.userName || '');
  const [starting, setStarting] = useState(String(s.startingBalance || ''));
  const [newCat, setNewCat] = useState('');
  const [catKind, setCatKind] = useState<'expense' | 'income'>('expense');
  const [catColor, setCatColor] = useState('#34D399');
  const [catIcon, setCatIcon] = useState('🏷️');
  const accents = ['#34D399', '#5B8DEF', '#EC4899', '#EAB308', '#14B8A6', '#A78BFA', '#F87171'];

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Profile & Money Settings">
        <div className="space-y-4">
          <Field label="Profile name"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /></Field>
          <Field label="Email (login)"><input className="input" value={ctx.email} disabled /></Field>
          <Field label="Starting balance (₹)"><input className="input" type="number" step="any" value={starting} onChange={e => setStarting(e.target.value)} placeholder="0" /></Field>
          <p className="text-xs" style={{ color: 'var(--faint)' }}>
            Balance = starting balance + all income − all expenses. Currency: ₹ (INR). Dates use Asia/Calcutta.</p>
          <button className="btn-primary" onClick={async () => {
            await ctx.store.saveSettings({ profileName: name.trim(), startingBalance: Number(starting) || 0 });
            ctx.toast('Settings saved.');
          }}>Save settings</button>
        </div>
      </Card>

      <Card title="Custom Categories">
        <div className="flex flex-wrap gap-2">
          <input className="input !w-44" placeholder="Category name" value={newCat} onChange={e => setNewCat(e.target.value)} />
          <select className="input !w-auto" value={catKind} onChange={e => setCatKind(e.target.value as 'expense' | 'income')}>
            <option value="expense">Expense</option><option value="income">Income</option>
          </select>
          <select className="input !w-auto" value={catIcon} onChange={e => setCatIcon(e.target.value)}>
            {['🏷️', '🍔', '🚌', '🛍️', '📚', '🎮', '💊', '🧾', '🏠', '✈️', '💰', '🎁'].map(i => <option key={i} value={i}>{i}</option>)}
          </select>
          <input type="color" value={catColor} onChange={e => setCatColor(e.target.value)}
            className="h-[42px] w-12 cursor-pointer rounded-xl border" style={{ borderColor: 'var(--border)', background: 'transparent' }} />
          <button className="btn-primary flex items-center gap-1" onClick={async () => {
            if (!newCat.trim()) { ctx.toast('Enter a category name.'); return; }
            await ctx.store.add('categories', { name: newCat.trim(), kind: catKind, color: catColor, icon: catIcon });
            setNewCat(''); ctx.toast('Category created.');
          }}><Plus size={15} /> Add</button>
        </div>
        <div className="mt-4 space-y-2">
          <div className="micro">Expense defaults</div>
          <div className="flex flex-wrap gap-1.5">{expenseCategories(ctx.data).map(c => (
            <span key={c} className="chip"><i className="h-2 w-2 rounded-full" style={{ background: colorFor(c, ctx.data.categories) }} />{c}</span>))}</div>
          <div className="micro pt-2">Income defaults</div>
          <div className="flex flex-wrap gap-1.5">{incomeCategories(ctx.data).map(c => (
            <span key={c} className="chip"><i className="h-2 w-2 rounded-full" style={{ background: colorFor(c, ctx.data.categories) }} />{c}</span>))}</div>
          {ctx.data.categories.length > 0 && <>
            <div className="micro pt-2">Your custom categories</div>
            {ctx.data.categories.map(c => (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <span>{c.icon} {c.name} <span style={{ color: 'var(--faint)' }}>({c.kind})</span></span>
                <button aria-label="Delete category" className="btn-ghost !p-1.5" onClick={async () => {
                  if (confirm(`Delete category "${c.name}"? Existing transactions keep their label.`))
                    await ctx.store.remove('categories', c.id);
                }}><Trash2 size={13} /></button>
              </div>
            ))}
          </>}
        </div>
      </Card>

      <Card title="Appearance">
        <div className="micro mb-2">Your colour (accent)</div>
        <div className="flex gap-2">
          {accents.map(a => (
            <button key={a} aria-label={`Accent ${a}`} onClick={async () => {
              document.documentElement.style.setProperty('--primary', a);
              await ctx.store.saveSettings({ accent: a }); ctx.toast('Accent colour saved.');
            }} className="h-10 w-10 rounded-full transition hover:scale-110"
              style={{ background: a, border: s.accent === a ? '3px solid var(--text)' : '2px solid var(--border)' }} />
          ))}
        </div>
        <p className="mt-3 text-sm" style={{ color: 'var(--muted)' }}>
          One flat black/green pattern on every page. Font: Inter. Dark by default, light toggle in the top bar.</p>
      </Card>

      <Card title="Account & Data">
        <div className="space-y-3 text-sm" style={{ color: 'var(--muted)' }}>
          <p>Your data is stored in Cloud Firestore under your own user ID. Firestore rules allow only you to read or write it.</p>
          <p className="amount" style={{ color: 'var(--text)' }}>FinTrack v1.3</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button className="btn-ghost" onClick={onLogout}>Logout</button>
            <button className="btn-ghost" style={{ color: '#F87171', borderColor: 'rgba(248,113,113,.5)' }} onClick={async () => {
              if (confirm('Delete ALL your FinTrack data permanently? This cannot be undone.')) {
                await ctx.store.resetAll(ctx.data); ctx.toast('All data deleted.');
              }
            }}>Reset all data</button>
          </div>
        </div>
      </Card>
    </div>
  );
}
