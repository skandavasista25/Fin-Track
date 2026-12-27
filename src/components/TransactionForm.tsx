import React, { useRef, useState } from 'react';
import { Camera, Sparkles, Trash2 } from 'lucide-react';
import { Field, Modal } from './ui';
import { expenseCategories, incomeCategories, type Ctx } from './common';
import { PAYMENT_METHODS, type Tag, type Transaction, type TxType } from '../lib/types';
import { parseNaturalEntry, todayKey } from '../lib/calc';

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export function TransactionForm({ ctx, preset, onClose }: {
  ctx: Ctx; preset?: Partial<Transaction>; onClose: () => void;
}) {
  const editing = Boolean(preset?.id);
  const [type, setType] = useState<TxType>(preset?.type || 'expense');
  const [amount, setAmount] = useState(preset?.amount ? String(preset.amount) : '');
  const [category, setCategory] = useState(preset?.category || 'Food');
  const [description, setDescription] = useState(preset?.description || '');
  const [date, setDate] = useState(preset?.date || todayKey());
  const [paymentMethod, setPaymentMethod] = useState(preset?.paymentMethod || 'UPI');
  const [tag, setTag] = useState<Tag>(preset?.tag || 'okay');
  const [receipt, setReceipt] = useState<string | undefined>(preset?.receiptDataUrl);
  const [nl, setNl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cats = type === 'expense' ? expenseCategories(ctx.data) : incomeCategories(ctx.data);

  const applyNl = () => {
    const p = parseNaturalEntry(nl);
    if (!p) { setError('Could not read that. Try: "120 food waste" or "received 2000 pocket money".'); return; }
    setError(''); setType(p.type); setAmount(String(p.amount)); setCategory(p.category);
    setDescription(p.description); setDate(p.date); setTag(p.tag);
    ctx.toast('Filled from your text — check and save.');
  };
  const onPhoto = async (f: File | undefined) => {
    if (!f) return;
    try {
      const url = await compressImage(f);
      if (url.length > 900_000) { setError('Photo is too large even after compression. Try a smaller image.'); return; }
      setReceipt(url); setError('');
      ctx.toast('Receipt photo attached. Fill the amount and details, then save (no auto-OCR).');
    } catch { setError('Could not read that image.'); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) { setError('Enter an amount greater than 0.'); return; }
    if (!category) { setError('Choose a category.'); return; }
    if (!date) { setError('Choose a date.'); return; }
    setBusy(true);
    const value: Record<string, unknown> = {
      type, amount: amt, category, description: description.trim() || category,
      date, paymentMethod, ...(type === 'expense' ? { tag } : {}),
      ...(receipt ? { receiptDataUrl: receipt } : {}),
    };
    try {
      if (editing) await ctx.store.update('transactions', preset!.id!, value);
      else await ctx.store.add('transactions', value);
      ctx.toast(editing ? 'Transaction updated.' : `${type === 'income' ? 'Income' : 'Expense'} saved.`);
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Save failed. Check your connection.'); }
    setBusy(false);
  };

  return (
    <Modal title={editing ? 'Edit Transaction' : 'Add Transaction'} onClose={onClose}>
      {!editing && (
        <div className="mb-4 rounded-xl p-3" style={{ background: 'rgba(167,139,250,.10)', border: '1px solid rgba(167,139,250,.35)' }}>
          <label className="label" style={{ color: '#A78BFA' }}>Quick entry — type it naturally</label>
          <div className="flex gap-2">
            <input className="input" value={nl} onChange={e => setNl(e.target.value)}
              placeholder='e.g. 120 food waste · received 2000 pocket money'
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyNl(); } }} />
            <button type="button" className="btn-ai flex shrink-0 items-center gap-1.5" onClick={applyNl}><Sparkles size={15} /> Fill</button>
          </div>
        </div>
      )}
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        <div className="col-span-2 grid grid-cols-2 gap-2">
          {(['expense', 'income'] as TxType[]).map(t => (
            <button key={t} type="button" onClick={() => { setType(t); setCategory(t === 'expense' ? 'Food' : 'Pocket Money'); }}
              className="rounded-xl py-2.5 font-bold capitalize transition"
              style={type === t
                ? { background: t === 'income' ? '#34D399' : '#EC4899', color: '#0A0A0A' }
                : { background: 'var(--panel)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
              {t}
            </button>
          ))}
        </div>
        <Field label="Amount (₹)"><input className="input" type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" autoFocus /></Field>
        <Field label="Date"><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Category">
          <select className="input" value={category} onChange={e => setCategory(e.target.value)}>
            {cats.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Payment method">
          <select className="input" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
            {PAYMENT_METHODS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </Field>
        <div className="col-span-2">
          <Field label="Description"><input className="input" value={description} onChange={e => setDescription(e.target.value)} placeholder="What was this for?" /></Field>
        </div>
        {type === 'expense' && (
          <div className="col-span-2">
            <span className="label">Was it useful?</span>
            <div className="grid grid-cols-3 gap-2">
              {(['useful', 'okay', 'waste'] as Tag[]).map(t => (
                <button key={t} type="button" onClick={() => setTag(t)} className="rounded-xl py-2 font-bold capitalize transition"
                  style={tag === t
                    ? { background: t === 'useful' ? '#34D399' : t === 'okay' ? '#EAB308' : '#F87171', color: '#0A0A0A' }
                    : { background: 'var(--panel)', color: 'var(--muted)', border: '1px solid var(--border)' }}>{t}</button>
              ))}
            </div>
          </div>
        )}
        <div className="col-span-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => onPhoto(e.target.files?.[0])} />
          {receipt ? (
            <div className="flex items-center gap-3">
              <img src={receipt} alt="Receipt" className="h-16 w-16 rounded-xl object-cover" style={{ border: '1px solid var(--border)' }} />
              <span className="text-sm" style={{ color: 'var(--muted)' }}>Receipt attached</span>
              <button type="button" className="btn-ghost flex items-center gap-1.5" onClick={() => setReceipt(undefined)}><Trash2 size={14} /> Remove</button>
            </div>
          ) : (
            <button type="button" className="btn-ghost flex items-center gap-2" onClick={() => fileRef.current?.click()}>
              <Camera size={16} /> Fill from Photo — attach receipt
            </button>
          )}
        </div>
        {error && <p className="col-span-2 rounded-xl px-3 py-2 text-sm font-semibold" style={{ background: 'rgba(248,113,113,.12)', color: '#F87171', border: '1px solid rgba(248,113,113,.4)' }}>{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save transaction'}</button>
        </div>
      </form>
    </Modal>
  );
}
