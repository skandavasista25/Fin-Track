# FinTrack v1.3 — Personal Expense Tracker

A production-ready personal expense tracker anyone can sign up for.
React + TypeScript + Vite + Tailwind CSS + Firebase Authentication +
Cloud Firestore + Recharts + Lucide icons.

Every user's data is stored in Cloud Firestore under their own UID
(`users/{uid}/transactions`, `categories`, `budgets`, `bills`, `debts`,
`debtRepayments`, `savingsGoals`, `goalContributions`, `notifications`,
`wishlist`, `noSpendDays`). The included `firestore.rules` allow only the
signed-in owner to read/write their records — other users cannot see them.

Features: email/password + Google login, forgot password, protected app,
dashboard with Rollover/Income/Expenses/Bills/Savings/Debt cards and
Planned-vs-Actual tables, income/expense CRUD with Useful/Okay/Waste tags,
custom categories, daily/weekly/monthly/yearly analytics, category flow,
useful-vs-waste graph, no-spend heatmap, monthly + category budgets with
alerts, survival runway with safe-to-spend-today, recurring bill reminders,
borrowed/lent debt manager with partial repayments, savings goals,
48-hour impulse waitlist, monthly/annual/category reports with
PDF/CSV/Excel export, and data-driven AI insights (natural-language entry,
predictions, unusual-spending detection, assistant answering only from
recorded data). No hardcoded financial values, no demo data.

Design (v1.3): flat black/green system on every page — #0A0A0A background,
#111111 panels, #141414 cards, 1px #262626 borders, 12px card / 8px control
radius, green #34D399 accent with blue/pink/amber/teal/purple/red supports,
Inter font, dark by default with a light-mode toggle in the top bar.

---

## Setup — step by step (Windows / PowerShell friendly)

**Your Firebase project is already wired in:** project **`fin-track-aa125`**
(web config embedded as fallback in `src/lib/firebase.ts`, default project
set in `.firebaserc`). A fresh unzip runs without any `.env` file.
Expected live URL after deploy: **https://fin-track-aa125.web.app**

> The web config is not a password — security comes from Firebase
> Authentication + the owner-only Firestore rules. Never share a
> service-account/private key file. To use a different Firebase project
> instead, copy `.env.example` to `.env` and set `VITE_FIREBASE_*` values;
> env values take priority over the embedded config.

### 1. Console checklist (one time, in your project)
In https://console.firebase.google.com → project **fin-track-aa125**:
1. **Authentication → Get started → Sign-in method:** enable
   **Email/Password** (Save), then enable **Google** (choose support
   email, Save).
2. **Firestore Database → Create database:** **Production mode** →
   location e.g. `asia-south1` → Enable.
3. **Authentication → Settings → Authorized domains:** confirm
   `fin-track-aa125.web.app`, `fin-track-aa125.firebaseapp.com` and
   `localhost` are listed (add any that are missing).

### 2. Install and run locally
Unzip, open PowerShell inside the `fintrack-standalone` folder:

```powershell
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).
Sign up with email/password or Google, set your starting balance in
**Settings**, then add your first transaction with **Quick Add**.
(Note: saving data needs the Firestore rules deployed — step 3.)

### 3. Deploy Firestore rules + website (Firebase Hosting)
Install Firebase CLI once, sign in with the Google account that owns
project `fin-track-aa125`, then build and deploy:

```powershell
npm install -g firebase-tools
firebase login
npm run build
firebase deploy --only firestore:rules,hosting
```

`.firebaserc` already points at `fin-track-aa125`, so no project
selection is needed. When it finishes, open
**https://fin-track-aa125.web.app** — the footer/settings show
**FinTrack v1.3** so you can confirm the new version is live
(hard-refresh with Ctrl+F5 if needed). Then sign up and add one expense
on the live site to confirm login + data saving end to end.

Alternative for rules without CLI: Firebase Console → Firestore →
**Rules** tab → paste the contents of `firestore.rules` → **Publish**.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Firebase setup needed" screen | Embedded config was removed and `.env` is missing/empty. Restore `src/lib/firebase.ts` fallback or create `.env` from `.env.example`, then restart `npm run dev`. |
| `auth/unauthorized-domain` | Add your domain in Authentication → Settings → Authorized domains. |
| `auth/operation-not-allowed` | Enable Email/Password and Google in Authentication → Sign-in method. |
| `permission-denied` / data not loading | Firestore rules not deployed yet — run `firebase deploy --only firestore:rules` (step 3) or publish `firestore.rules` in the console. Also confirm the Firestore database itself was created. |
| Quota / project-creation limit | Spark plan allows only ~5–10 projects per Google account; deleted projects count for 30 days. Request a project quota increase from Google, or reuse this existing `fin-track-aa125` project. Firestore daily free quota (50K reads/20K writes) resets around midnight Pacific. |
| Google popup closes instantly | Allow popups for the site; check authorized domains. |
| Old version after deploy | Hard-refresh Ctrl+F5. `firebase.json` already sends no-cache headers for `index.html`. |
| Receipt photo rejected | Photo too large for a Firestore document even after compression — use a smaller image. Receipts are attached for reference; amounts are entered/confirmed by you (no auto-OCR). |

## Scripts

```powershell
npm run dev        # local development
npm run build      # type-check + production build into dist/
npm run preview    # preview the production build
npm test           # unit tests (calculations, debt, NL parser)
npm run typecheck  # TypeScript only
```

## Project structure

```
src/
  lib/         types, firebase config, Firestore store, calculations + tests
  components/  auth screens, transaction form, shared UI, notifications logic
  pages/       Dashboard, Transactions, Analytics, Budget/Bills,
               Debt/Goals, Reports/AI/Settings
firestore.rules   owner-only security rules
firebase.json     hosting rewrites + cache headers + rules path
.firebaserc       default Firebase project: fin-track-aa125
.env.example      Firebase config template
```

## Notes

- Currency is ₹ (INR); dates use Asia/Calcutta.
- AI insights are computed from the user's real recorded data with the
  method labelled (e.g. prediction = spent so far + 30-day average daily
  spend × days left). No external LLM is called and no insight is faked.
- Deleting data: Settings → Reset all data (permanent).
