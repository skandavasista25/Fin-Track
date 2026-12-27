import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  BarChart3, Bell, Camera, ChevronLeft, ChevronRight, FileBarChart, HandCoins, LayoutDashboard,
  CircleHelp, LogOut, Menu, Moon, PiggyBank, Plus, Receipt, Search, Settings as SettingsIcon, Sparkles, Sun, Target, Wallet, X,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from './lib/firebase';
import { FinStore, useFinData } from './lib/store';
import type { Page, Transaction } from './lib/types';
import { monthKey } from './lib/calc';
import { Background } from './components/ui';
import { AuthScreen, SetupScreen } from './components/Auth';
import { TransactionForm } from './components/TransactionForm';
import { computeNotifications, type Ctx } from './components/common';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Analytics from './pages/Analytics';
import { Budget, Bills } from './pages/BudgetBills';
import { DebtPage, GoalsPage } from './pages/DebtGoals';
import { AiInsights, Reports, SettingsPage } from './pages/ReportsAiSettings';

const NAV: { page: Page; label: string; icon: React.ReactNode; group: string }[] = [
  { page: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} />, group: 'General' },
  { page: 'transactions', label: 'Transactions', icon: <Receipt size={18} />, group: 'General' },
  { page: 'analytics', label: 'Analytics', icon: <BarChart3 size={18} />, group: 'General' },
  { page: 'budget', label: 'Budget Management', icon: <Wallet size={18} />, group: 'General' },
  { page: 'bills', label: 'Bill Reminders', icon: <Bell size={18} />, group: 'Money' },
  { page: 'debt', label: 'Debt Manager', icon: <HandCoins size={18} />, group: 'Money' },
  { page: 'goals', label: 'Savings Goals', icon: <Target size={18} />, group: 'Money' },
  { page: 'ai', label: 'AI Insights', icon: <Sparkles size={18} />, group: 'AI & Insights' },
  { page: 'reports', label: 'Reports', icon: <FileBarChart size={18} />, group: 'AI & Insights' },
  { page: 'settings', label: 'Settings', icon: <SettingsIcon size={18} />, group: 'User' },
];
const TITLES: Record<Page, string> = {
  dashboard: 'Dashboard', transactions: 'Transactions', analytics: 'Analytics', budget: 'Budget Management',
  bills: 'Bill Reminders', debt: 'Debt Manager', goals: 'Savings Goals', reports: 'Reports',
  settings: 'Settings', ai: 'AI Insights',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState<Page>('dashboard');
  const [month, setMonth] = useState(monthKey(new Date()));
  const [search, setSearch] = useState('');
  const [txPreset, setTxPreset] = useState<Partial<Transaction> | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (next === 'light') document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('fintrack-theme', next); } catch { /* private mode */ }
  };
  const photoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) { setAuthLoading(false); return; }
    return onAuthStateChanged(auth, u => { setUser(u); setAuthLoading(false); });
  }, []);

  const { data, loading, error } = useFinData(user?.uid || null);
  const store = useMemo(() => (user ? new FinStore(user.uid) : null), [user]);
  const toast = (msg: string) => { setToastMsg(msg); window.setTimeout(() => setToastMsg(''), 3200); };

  useEffect(() => {
    const palette = ['#34D399', '#5B8DEF', '#EC4899', '#EAB308', '#14B8A6', '#A78BFA', '#F87171'];
    document.documentElement.style.setProperty('--primary',
      palette.includes(data.settings.accent) ? data.settings.accent : '#34D399');
  }, [data.settings.accent]);

  if (!isFirebaseConfigured) return <SetupScreen />;
  if (authLoading) return (
    <div className="flex min-h-screen items-center justify-center"><Background />
      <div className="text-center">
        <div className="display text-3xl font-extrabold">FinTrack<span style={{ color: 'var(--primary)' }}>.</span></div>
        <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>Loading your private dashboard…</p>
      </div>
    </div>
  );
  if (!user || !store) return <AuthScreen />;

  const ctx: Ctx = {
    data, store, month, setMonth, search, setSearch,
    navigate: p => { setPage(p); setSidebarOpen(false); window.scrollTo({ top: 0 }); },
    openTx: preset => setTxPreset(preset || {}),
    toast, userName: data.settings.profileName || user.displayName || 'FinTrack user', email: user.email || '',
  };
  const notifications = computeNotifications(data, month)
    .filter(n => !data.readNotifications.includes(n.id.replace(/[/.]/g, '_')));
  const monthLabel = new Date(month + '-02T00:00:00').toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    setMonth(monthKey(new Date(y, m - 1 + delta, 1)));
  };
  const logout = async () => { await signOut(auth!); setPage('dashboard'); };
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Calcutta' });
  const groups = [...new Set(NAV.filter(n => n.page !== 'settings').map(n => n.group))];

  const dotList: { label: string; color: string; page: Page }[] = [
    { label: 'Income', color: '#34D399', page: 'transactions' },
    { label: 'Expenses', color: '#EC4899', page: 'transactions' },
    { label: 'Bills', color: '#EAB308', page: 'bills' },
    { label: 'Savings', color: '#14B8A6', page: 'goals' },
    { label: 'Debt', color: '#5B8DEF', page: 'debt' },
  ];
  const sidebar = (
    <div className="sidebar flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-4 pb-2 pt-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
          style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}><PiggyBank size={20} /></span>
        <div className="sidebar-label">
          <div className="display text-[21px] font-extrabold leading-none">FinTrack<span style={{ color: 'var(--primary)' }}>.</span></div>
          <div className="mt-1 text-[11px] font-semibold" style={{ color: 'var(--faint)' }}>Personal expense tracker</div>
        </div>
        <button className="ml-auto md:hidden" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={20} /></button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Main">
        {groups.map(group => (
          <div key={group} className="mb-4">
            <div className="micro sidebar-micro px-3 pb-1.5">{group}</div>
            {NAV.filter(n => n.group === group && n.page !== 'settings').map(n => (
              <button key={n.page} className={`nav-item ${page === n.page ? 'active' : ''}`}
                aria-current={page === n.page ? 'page' : undefined} title={n.label}
                onClick={() => ctx.navigate(n.page)}>
                {n.icon}<span className="sidebar-label">{n.label}</span>
                {n.page === 'bills' && notifications.some(x => x.page === 'bills') && (
                  <span className="nav-badge ml-auto rounded-full px-2 py-0.5 text-[11px] font-extrabold" style={{ background: '#F87171', color: '#0A0A0A' }}>
                    {notifications.filter(x => x.page === 'bills').length}</span>
                )}
              </button>
            ))}
          </div>
        ))}
        <div className="mb-2">
          <div className="micro sidebar-micro px-3 pb-1.5">Money</div>
          {dotList.map(d => (
            <button key={d.label} className="nav-item" title={d.label} onClick={() => ctx.navigate(d.page)}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
              <span className="sidebar-label">{d.label}</span>
            </button>
          ))}
        </div>
      </nav>
      <div className="border-t px-3 py-3" style={{ borderColor: 'var(--border)' }}>
        <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} title="Settings"
          aria-current={page === 'settings' ? 'page' : undefined} onClick={() => ctx.navigate('settings')}>
          <SettingsIcon size={18} /><span className="sidebar-label">Settings</span></button>
        <button className="nav-item" title="Help"
          onClick={() => toast('Help: setup and deploy steps are in README.md inside the project zip.')}>
          <CircleHelp size={18} /><span className="sidebar-label">Help</span></button>
        <button className="nav-item" title="Logout" onClick={logout}>
          <LogOut size={18} /><span className="sidebar-label">Logout</span></button>
        <p className="sidebar-version px-3 pt-2 text-[11px] font-semibold" style={{ color: 'var(--faint)' }}>FinTrack v1.3</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <Background />
      <aside className="panel fixed inset-y-0 left-0 z-40 hidden w-[72px] border-r md:block lg:w-[240px]">{sidebar}</aside>
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <aside className="panel absolute inset-y-0 left-0 w-[240px] border-r">{sidebar}</aside>
        </div>
      )}

      <div className="md:pl-[72px] lg:pl-[240px]">
        <header className="panel sticky top-0 z-30 border-b">
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
            <button className="btn-ghost !p-2.5 md:hidden" aria-label="Open menu" onClick={() => setSidebarOpen(true)}><Menu size={18} /></button>
            <div className="mr-1 flex items-center gap-2.5">
              <span className="hidden h-9 w-9 items-center justify-center rounded-lg sm:flex"
                style={{ background: 'var(--raised)', border: '1px solid var(--border)', color: 'var(--primary)' }}>
                {NAV.find(n => n.page === page)?.icon}</span>
              <div>
              <h1 className="display text-lg font-bold leading-none">{TITLES[page]}</h1>
              <div className="mt-1 text-[11px] font-semibold" style={{ color: 'var(--faint)' }}>{todayLabel}</div>
              </div>
            </div>

            <div className="relative">
              <button className="btn-primary flex items-center gap-1.5" onClick={() => setShowQuickAdd(!showQuickAdd)}>
                <Plus size={16} /> Quick Add</button>
              {showQuickAdd && (
                <div className="card absolute left-0 top-full z-50 mt-2 w-56 p-2">
                  {[
                    { label: 'Add expense', fn: () => ctx.openTx({ type: 'expense' }) },
                    { label: 'Add income / top-up', fn: () => ctx.openTx({ type: 'income', category: 'Pocket Money' }) },
                    { label: 'Natural-language entry', fn: () => ctx.openTx({ type: 'expense' }) },
                    { label: 'Add bill reminder', fn: () => ctx.navigate('bills') },
                    { label: 'Add debt record', fn: () => ctx.navigate('debt') },
                    { label: 'New savings goal', fn: () => ctx.navigate('goals') },
                  ].map(item => (
                    <button key={item.label} className="nav-item" onClick={() => { item.fn(); setShowQuickAdd(false); }}>{item.label}</button>
                  ))}
                </div>
              )}
            </div>
            <input ref={photoRef} type="file" accept="image/*" className="hidden"
              onChange={e => { if (e.target.files?.[0]) { ctx.openTx({ type: 'expense' }); toast('Now attach the receipt photo inside the form and fill the amount.'); } }} />
            <button className="btn-ghost hidden items-center gap-1.5 sm:flex" onClick={() => photoRef.current?.click()}>
              <Camera size={16} /> Fill from Photo</button>

            <div className="btn-ghost flex items-center gap-1 !px-2">
              <button aria-label="Previous month" onClick={() => shiftMonth(-1)} className="rounded-md p-1 row-hover"><ChevronLeft size={16} /></button>
              <span className="display min-w-[118px] text-center text-sm font-bold">{monthLabel}</span>
              <button aria-label="Next month" onClick={() => shiftMonth(1)} className="rounded-md p-1 row-hover"><ChevronRight size={16} /></button>
            </div>

            <div className="relative order-last w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-xs">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }} />
              <input className="input !pl-9" placeholder="Search transactions…" value={search}
                onChange={e => { setSearch(e.target.value); if (page !== 'transactions') setPage('transactions'); }} />
            </div>

            <div className="relative ml-auto">
              <button className="btn-ghost relative !p-2.5" aria-label="Notifications" onClick={() => { setShowNotifications(!showNotifications); setShowProfile(false); }}>
                <Bell size={18} />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-extrabold" style={{ background: '#F87171', color: '#0A0A0A' }}>
                    {notifications.length}</span>
                )}
              </button>
              {showNotifications && (
                <div className="card absolute right-0 top-full z-50 mt-2 w-[320px] max-w-[86vw] p-3">
                  <div className="flex items-center justify-between px-1 pb-2">
                    <span className="font-bold">Notifications</span>
                    {notifications.length > 0 && (
                      <button className="text-xs font-bold hover:underline" style={{ color: 'var(--primary)' }}
                        onClick={async () => { await store.markNotificationsRead(notifications.map(n => n.id)); setShowNotifications(false); }}>
                        Mark all read</button>
                    )}
                  </div>
                  {notifications.length === 0
                    ? <p className="px-1 py-3 text-sm" style={{ color: 'var(--muted)' }}>All clear — no bill, budget or debt alerts.</p>
                    : notifications.map(n => (
                      <button key={n.id} className="block w-full rounded-xl px-3 py-2.5 text-left row-hover"
                        onClick={() => { ctx.navigate(n.page); setShowNotifications(false); }}>
                        <span className="font-bold" style={{ color: n.tone === 'red' ? '#F87171' : n.tone === 'amber' ? '#EAB308' : '#5B8DEF' }}>{n.title}</span>
                        <span className="block text-sm" style={{ color: 'var(--muted)' }}>{n.body}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>

            <button className="btn-ghost !p-2.5" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="btn-ai hidden items-center gap-1.5 md:flex" onClick={() => ctx.navigate('ai')}>
              <Sparkles size={16} /> Analyze</button>

            <div className="relative">
              <button className="row-hover flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2.5"
                onClick={() => { setShowProfile(!showProfile); setShowNotifications(false); }}>
                <span className="display flex h-9 w-9 items-center justify-center rounded-full font-bold"
                  style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}>
                  {(ctx.userName || 'F').slice(0, 1).toUpperCase()}</span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-[130px] truncate text-sm font-bold leading-none">{ctx.userName}</span>
                  <span className="mt-0.5 block max-w-[130px] truncate text-[11px]" style={{ color: 'var(--faint)' }}>{ctx.email}</span>
                </span>
              </button>
              {showProfile && (
                <div className="card absolute right-0 top-full z-50 mt-2 w-52 p-2">
                  <button className="nav-item" onClick={() => { ctx.navigate('settings'); setShowProfile(false); }}><SettingsIcon size={16} /> Settings</button>
                  <button className="nav-item" onClick={logout}><LogOut size={16} /> Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] p-4 pb-24 sm:p-6 md:pb-8">
          {error ? (
            <div className="card p-6">
              <h2 className="display text-lg font-bold" style={{ color: '#F87171' }}>Could not load your data</h2>
              <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>{error}</p>
              <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
                If this says permission-denied, deploy the included Firestore rules:
                <code className="mx-1">firebase deploy --only firestore:rules</code> (see README).</p>
              <button className="btn-primary mt-4" onClick={() => window.location.reload()}>Retry</button>
            </div>
          ) : loading ? (
            <div className="grid gap-4 md:grid-cols-3" aria-label="Loading">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="skeleton h-32" />
              ))}
            </div>
          ) : (
            <>
              {page === 'dashboard' && <Dashboard ctx={ctx} />}
              {page === 'transactions' && <Transactions ctx={ctx} />}
              {page === 'analytics' && <Analytics ctx={ctx} />}
              {page === 'budget' && <Budget ctx={ctx} />}
              {page === 'bills' && <Bills ctx={ctx} />}
              {page === 'debt' && <DebtPage ctx={ctx} />}
              {page === 'goals' && <GoalsPage ctx={ctx} />}
              {page === 'reports' && <Reports ctx={ctx} />}
              {page === 'ai' && <AiInsights ctx={ctx} />}
              {page === 'settings' && <SettingsPage ctx={ctx} onLogout={logout} />}
            </>
          )}
          <footer className="pt-8 text-center text-xs font-semibold" style={{ color: 'var(--faint)' }}>
            FinTrack v1.3 · Your data is private to your account
          </footer>
        </main>

        <nav className="panel fixed inset-x-0 bottom-0 z-40 border-t md:hidden">
          <div className="flex justify-around px-1 py-1.5">
            {NAV.slice(0, 5).map(n => (
              <button key={n.page} onClick={() => ctx.navigate(n.page)}
                className="flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold"
                style={{ color: page === n.page ? 'var(--primary)' : 'var(--faint)', background: page === n.page ? 'rgba(52,211,153,.12)' : 'transparent' }}>
                {n.icon}{n.label.split(' ')[0]}</button>
            ))}
            <button onClick={() => setSidebarOpen(true)}
              className="flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold" style={{ color: 'var(--faint)' }}>
              <Menu size={18} />More</button>
          </div>
        </nav>
      </div>

      {txPreset && <TransactionForm ctx={ctx} preset={txPreset} onClose={() => setTxPreset(null)} />}
      {toastMsg && (
        <div className="card fade-in fixed bottom-20 left-1/2 z-[70] -translate-x-1/2 px-5 py-3 text-sm font-bold md:bottom-6"
          style={{ borderColor: 'var(--primary)' }}>
          {toastMsg}
        </div>
      )}
    </div>
  );
}
