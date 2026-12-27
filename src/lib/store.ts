import { useEffect, useState } from 'react';
import {
  collection, doc, onSnapshot, setDoc, addDoc, updateDoc, deleteDoc,
  writeBatch, type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import { DEFAULT_SETTINGS, type FinData, type Settings } from './types';

const COLLECTIONS = ['transactions', 'categories', 'budgets', 'bills', 'debts', 'debtRepayments', 'savingsGoals', 'goalContributions', 'wishlist', 'noSpendDays', 'notifications'] as const;

const empty = (): FinData => ({
  transactions: [], categories: [], budgets: [], bills: [], debts: [], repayments: [],
  goals: [], contributions: [], wishlist: [], noSpendDays: [], readNotifications: [],
  settings: { ...DEFAULT_SETTINGS },
});

export function useFinData(uid: string | null) {
  const [data, setData] = useState<FinData>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !db) { setLoading(false); return; }
    setLoading(true);
    const unsubs: (() => void)[] = [];
    let loaded = 0;
    const done = () => { loaded += 1; if (loaded >= COLLECTIONS.length + 1) setLoading(false); };
    const onErr = (e: Error) => { setError(e.message); setLoading(false); };

    unsubs.push(onSnapshot(doc(db, 'users', uid), snap => {
      const s = snap.data() as Partial<Settings> | undefined;
      setData(d => ({ ...d, settings: { ...DEFAULT_SETTINGS, ...(s || {}) } }));
      done();
    }, onErr));

    for (const name of COLLECTIONS) {
      unsubs.push(onSnapshot(collection(db, 'users', uid, name), snap => {
        const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })) as DocumentData[];
        setData(d => {
          const next = { ...d };
          if (name === 'transactions') next.transactions = rows as FinData['transactions'];
          else if (name === 'categories') next.categories = rows as FinData['categories'];
          else if (name === 'budgets') next.budgets = rows as FinData['budgets'];
          else if (name === 'bills') next.bills = rows as FinData['bills'];
          else if (name === 'debts') next.debts = rows as FinData['debts'];
          else if (name === 'debtRepayments') next.repayments = rows as FinData['repayments'];
          else if (name === 'savingsGoals') next.goals = rows as FinData['goals'];
          else if (name === 'goalContributions') next.contributions = rows as FinData['contributions'];
          else if (name === 'wishlist') next.wishlist = rows as FinData['wishlist'];
          else if (name === 'noSpendDays') next.noSpendDays = rows.map(r => r.date as string);
          else if (name === 'notifications') next.readNotifications = rows.map(r => r.id);
          return next;
        });
        done();
      }, onErr));
    }
    return () => unsubs.forEach(u => u());
  }, [uid]);

  return { data, loading, error };
}

export class FinStore {
  constructor(private uid: string) {}
  private col(name: string) { return collection(db!, 'users', this.uid, name); }
  private ref(name: string, id: string) { return doc(db!, 'users', this.uid, name, id); }

  async add(name: string, value: Record<string, unknown>) {
    const clean = Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));
    return addDoc(this.col(name), { ...clean, createdAt: Date.now() });
  }
  async set(name: string, id: string, value: Record<string, unknown>) {
    const clean = Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));
    return setDoc(this.ref(name, id), clean, { merge: true });
  }
  async update(name: string, id: string, value: Record<string, unknown>) {
    const clean = Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));
    return updateDoc(this.ref(name, id), clean);
  }
  async remove(name: string, id: string) { return deleteDoc(this.ref(name, id)); }
  async saveSettings(settings: Partial<Settings>) {
    return setDoc(doc(db!, 'users', this.uid), settings, { merge: true });
  }
  async markNotificationsRead(ids: string[]) {
    const batch = writeBatch(db!);
    ids.forEach(id => batch.set(this.ref('notifications', id.replace(/[/.]/g, '_')), { readAt: Date.now() }));
    return batch.commit();
  }
  async resetAll(data: FinData) {
    const batch = writeBatch(db!);
    const wipe = (name: string, rows: { id: string }[]) => rows.forEach(r => batch.delete(this.ref(name, r.id)));
    wipe('transactions', data.transactions); wipe('categories', data.categories);
    wipe('budgets', data.budgets); wipe('bills', data.bills); wipe('debts', data.debts);
    wipe('debtRepayments', data.repayments); wipe('savingsGoals', data.goals);
    wipe('goalContributions', data.contributions); wipe('wishlist', data.wishlist);
    data.noSpendDays.forEach(d => batch.delete(this.ref('noSpendDays', d)));
    batch.set(doc(db!, 'users', this.uid), { ...DEFAULT_SETTINGS });
    return batch.commit();
  }
}
