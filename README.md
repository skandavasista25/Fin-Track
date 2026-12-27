# FinTrack — Premium Personal Expense Tracker

FinTrack is a full-stack personal finance web app that helps users track income and expenses, understand where their money goes, stay within budgets, and build better saving habits — even with irregular income instead of a fixed monthly salary.

**🔗 Live Demo:** https://fin-track-aa125.web.app

---

## ✨ Features

### Dashboard
- Total balance, monthly income, monthly expenses and remaining budget
- Planned vs Actual overview (income, expenses, bills, savings, debt)
- Amount-left and allocation donut charts
- Cash-flow and income-vs-expenses charts
- Recent transactions, upcoming bills and savings-goal progress

### Transactions
- Add, edit and delete income and expense entries
- Categories: Food, Shopping, Transportation, Education, Entertainment, Healthcare, Bills, Rent, Travel, Other — plus custom categories
- Tag every expense as **Useful / Okay / Waste** to see how much spending actually helped you
- Search, filter by type/category/payment method, and sort
- Quick Add with natural-language entry (e.g. `120 food waste`)

### Analytics
- Daily, weekly, monthly and yearly spending views
- Category-wise breakdown and category-flow chart
- Useful vs Okay vs Waste analysis
- Average daily spend, highest-spending category and previous-month comparison
- No-spend day heatmap and streak tracking

### Budget & Survival Runway
- Monthly overall budget and category-wise budgets with progress bars and alerts
- **Survival runway:** enter your balance and how many days it must last — FinTrack calculates a safe-to-spend-per-day amount
- Designed for irregular top-ups instead of fixed monthly income

### Bills, Debt & Savings Goals
- Recurring bill reminders with due dates and paid/overdue states
- Debt manager for borrowed and lent money with partial repayments and history
- Savings goals with target amount, target date and contribution tracking
- 48-hour impulse-buy waitlist to avoid unnecessary purchases

### Reports & AI Insights
- Monthly, annual and category-wise reports
- Export to **PDF, Excel and CSV**
- Data-driven AI insights: spending patterns, unusual-spending detection, predictions and saving suggestions — computed only from your real data, never hardcoded

### Authentication & Security
- Email/password signup and login, Google sign-in, forgot password
- Protected routes — dashboard is accessible only after login
- Every user's data is stored separately under their own UID in Firestore
- Firestore security rules enforce owner-only access

### Design
- Premium dark fintech UI: flat `#0A0A0A` background, `#141414` cards, `#262626` borders, green `#34D399` accent
- Light mode toggle, Inter typography, Lucide icons
- Fully responsive — sidebar on desktop, icon rail on tablet, drawer/bottom navigation on mobile

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Icons | Lucide React |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Hosting | Firebase Hosting |
| Reports | jsPDF, SheetJS (xlsx) |
| Testing | Vitest |

---

## 🗂️ Project Structure

```
src/
├── components/        # Auth screens, transaction form, shared UI components
├── lib/               # Firebase setup, types, calculations, data store, tests
├── pages/             # Dashboard, Transactions, Analytics, Budget/Bills,
│                      # Debt/Goals, Reports/AI/Settings
├── App.tsx            # App shell, sidebar, routing, theme
└── main.tsx           # Entry point
firestore.rules        # Owner-only Firestore security rules
firebase.json          # Hosting + Firestore deploy configuration
```

## 🔐 Data Model

All data is stored per user in Cloud Firestore:

```
users/{uid}/
├── transactions      # income & expense entries
├── categories        # default + custom categories
├── budgets           # monthly & category budgets
├── bills             # recurring bills
├── debts             # borrowed / lent money
├── repayments        # partial repayment history
├── goals             # savings goals & contributions
├── wishlist          # 48-hour impulse waitlist
└── settings          # profile, runway, preferences
```

Security rules allow a user to read/write only documents under their own `users/{uid}` path.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- A Firebase project with **Authentication** (Email/Password + Google) and **Cloud Firestore** enabled

### Run locally

```bash
git clone https://github.com/skandavasista25/Fin-Track.git
cd Fin-Track
npm install
npm run dev
```

The app ships with a fallback Firebase web config so it runs immediately. To use your own Firebase project, copy `.env.example` to `.env` and fill in your `VITE_FIREBASE_*` values — environment variables take priority over the fallback config.

### Build & test

```bash
npm test          # unit tests (Vitest)
npm run build     # production build
```

### Deploy to Firebase

```bash
npm install -g firebase-tools
firebase login
npm run build
firebase deploy --only firestore:rules,hosting
```

Make sure your hosting domain and `localhost` are listed under Firebase Console → Authentication → Settings → Authorized domains.

---

## 📌 Notes & Limitations

- Receipt photos can be attached to transactions; automatic OCR extraction is not implemented yet.
- Notifications are in-app only (no push/email yet).
- AI insights are computed from your own transaction data — with no entries, the app shows empty states instead of fake numbers.

## 🛣️ Roadmap

- [ ] Receipt OCR for automatic amount/category extraction
- [ ] Push/email bill reminders
- [ ] Multi-currency support
- [ ] Shared/family budgets

---

## 👨‍💻 Author

**Skanda Vasista H A** — B.E. Computer Science Engineering, BMS College of Engineering, Bengaluru

- GitHub: [@skandavasista25](https://github.com/skandavasista25)
- LinkedIn: [Skanda Vasista](https://www.linkedin.com/in/skanda-vasista-69b1a132b)

---

*Built to solve a real problem: knowing exactly where the money goes, how much of it was useful, and how long the balance can survive.*
