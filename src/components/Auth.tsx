import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup,
  GoogleAuthProvider, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { BarChart3, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, Target, User, Wallet } from 'lucide-react';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { Background, Field } from './ui';
import { DEFAULT_SETTINGS } from '../lib/types';

function friendlyError(code: string): string {
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Wrong email or password. Check and try again.',
    'auth/user-not-found': 'No account with this email. Sign up first.',
    'auth/wrong-password': 'Wrong password. Try again or use Forgot password.',
    'auth/email-already-in-use': 'This email already has an account. Log in instead.',
    'auth/weak-password': 'Password is too weak — use at least 6 characters.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Console → Authentication → Sign-in method.',
    'auth/unauthorized-domain': 'This domain is not authorized. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
    'auth/popup-closed-by-user': 'Google sign-in popup was closed. Try again.',
    'auth/network-request-failed': 'Network error. Check your connection.',
  };
  return map[code] || `Something went wrong (${code}). Try again.`;
}

export function SetupScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Background />
      <div className="card w-full max-w-xl p-7">
        <div className="display text-3xl font-extrabold">FinTrack<span style={{ color: 'var(--primary)' }}>.</span></div>
        <h1 className="mt-2 text-xl font-bold">Firebase setup needed</h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          FinTrack stores every user's data in their own Cloud Firestore space, so it needs your Firebase
          project config before anyone can sign up. No demo data is shown instead.</p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li>Create a project at <b>console.firebase.google.com</b></li>
          <li>Authentication → Sign-in method → enable <b>Email/Password</b> and <b>Google</b></li>
          <li>Create a <b>Cloud Firestore</b> database</li>
          <li>Project settings → Your apps → Web app → copy the <b>firebaseConfig</b> values</li>
          <li>Copy <code>.env.example</code> to <code>.env</code> and paste the values as <code>VITE_FIREBASE_*</code></li>
          <li>Deploy rules: <code>firebase deploy --only firestore:rules</code></li>
          <li>Run <code>npm run dev</code> again</li>
        </ol>
        <p className="mt-4 text-xs" style={{ color: 'var(--faint)' }}>Full step-by-step guide is in README.md · FinTrack v1.3</p>
      </div>
    </div>
  );
}

export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const ensureUserDoc = async (uid: string, displayName: string, userEmail: string) => {
    await setDoc(doc(db!, 'users', uid), {
      ...DEFAULT_SETTINGS, profileName: displayName, email: userEmail, createdAt: Date.now(),
    }, { merge: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setNotice('');
    if (!email.includes('@')) { setError('Enter a valid email address.'); return; }
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth!, email);
        setNotice('Password reset email sent. Check your inbox (and spam).');
      } else if (mode === 'signup') {
        if (!name.trim()) { setError('Enter your name.'); setBusy(false); return; }
        if (password.length < 6) { setError('Password must be at least 6 characters.'); setBusy(false); return; }
        const cred = await createUserWithEmailAndPassword(auth!, email, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await ensureUserDoc(cred.user.uid, name.trim(), email);
      } else {
        const cred = await signInWithEmailAndPassword(auth!, email, password);
        await ensureUserDoc(cred.user.uid, cred.user.displayName || '', email);
      }
    } catch (err) {
      setError(friendlyError((err as { code?: string }).code || 'unknown'));
    }
    setBusy(false);
  };

  const google = async () => {
    setError(''); setBusy(true);
    try {
      const cred = await signInWithPopup(auth!, new GoogleAuthProvider());
      await ensureUserDoc(cred.user.uid, cred.user.displayName || '', cred.user.email || '');
    } catch (err) {
      setError(friendlyError((err as { code?: string }).code || 'unknown'));
    }
    setBusy(false);
  };

  if (!isFirebaseConfigured) return <SetupScreen />;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Background />
      <div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-2">
        <div className="relative hidden flex-col justify-between border-r p-8 md:flex"
          style={{ background: 'var(--panel)', borderColor: 'var(--border)' }}>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}><Wallet size={20} /></span>
              <span className="display text-2xl font-extrabold">FinTrack<span style={{ color: 'var(--primary)' }}>.</span></span>
            </div>
            <h1 className="display mt-8 text-3xl font-bold leading-tight">Know where every rupee goes.</h1>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              Daily spending, categories, useful vs waste, budgets, bills, debts, savings goals and
              data-driven insights — stored privately under your own account.</p>
          </div>
          <div className="space-y-2 text-sm font-semibold" style={{ color: 'var(--muted)' }}>
            <p className="flex items-center gap-2"><BarChart3 size={16} style={{ color: 'var(--primary)' }} /> Planned vs actual dashboard</p>
            <p className="flex items-center gap-2"><Target size={16} style={{ color: '#EC4899' }} /> Useful / Okay / Waste tagging</p>
            <p className="flex items-center gap-2"><ShieldCheck size={16} style={{ color: '#14B8A6' }} /> Survival runway — safe to spend today</p>
            <p className="flex items-center gap-1.5"><Sparkles size={15} style={{ color: '#A78BFA' }} /> Insights from your real data only</p>
          </div>
        </div>

        <div className="p-7 sm:p-8" style={{ background: 'var(--card)' }}>
          <div className="display text-2xl font-extrabold md:hidden">FinTrack<span style={{ color: 'var(--primary)' }}>.</span></div>
          <h2 className="display mt-1 text-xl font-bold">
            {mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset password'}
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {mode === 'login' ? 'Log in to your private FinTrack.' : mode === 'signup' ? 'Free forever. Your data stays yours.' : 'We will email you a reset link.'}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <Field label="Your name">
                <div className="relative"><User size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }} />
                  <input className="input !pl-9" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Shiva" autoFocus /></div>
              </Field>
            )}
            <Field label="Email">
              <div className="relative"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }} />
                <input className="input !pl-9" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
            </Field>
            {mode !== 'forgot' && (
              <Field label="Password">
                <div className="relative"><Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }} />
                  <input className="input !pl-9 !pr-10" type={showPw ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="Minimum 6 characters" />
                  <button type="button" aria-label="Toggle password visibility" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }}>
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </div>
              </Field>
            )}
            {error && <p className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ background: 'rgba(248,113,113,.12)', color: '#F87171', border: '1px solid rgba(248,113,113,.4)' }}>{error}</p>}
            {notice && <p className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ background: 'rgba(52,211,153,.12)', color: '#34D399', border: '1px solid rgba(52,211,153,.4)' }}>{notice}</p>}
            <button className="btn-primary w-full !py-3" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Login' : mode === 'signup' ? 'Sign up' : 'Send reset email'}
            </button>
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="my-4 flex items-center gap-3 text-xs font-bold" style={{ color: 'var(--faint)' }}>
                <span className="h-px flex-1" style={{ background: 'var(--border)' }} />OR<span className="h-px flex-1" style={{ background: 'var(--border)' }} />
              </div>
              <button className="btn-ghost w-full !py-3" onClick={google} disabled={busy}>
                <span className="mr-2 font-extrabold" style={{ color: '#5B8DEF' }}>G</span> Continue with Google
              </button>
            </>
          )}

          <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm font-semibold">
            {mode === 'login' ? (
              <>
                <button className="hover:underline" style={{ color: 'var(--primary)' }} onClick={() => { setMode('signup'); setError(''); }}>New here? Sign up</button>
                <button className="hover:underline" style={{ color: 'var(--muted)' }} onClick={() => { setMode('forgot'); setError(''); }}>Forgot password?</button>
              </>
            ) : (
              <button className="hover:underline" style={{ color: 'var(--primary)' }} onClick={() => { setMode('login'); setError(''); }}>Already have an account? Login</button>
            )}
          </div>
          <p className="mt-6 text-center text-xs" style={{ color: 'var(--faint)' }}>FinTrack v1.3 · Your data is private to your account</p>
        </div>
      </div>
    </div>
  );
}
