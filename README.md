# Family Finance

**Manage Expenses. Plan Needs. Grow Savings.**

A complete household finance management system built for Indian families using **Indian Rupees (INR ₹)** exclusively, Indian number formatting (`en-IN`), integer paise accounting (`₹1 = 100 paise`), and `Asia/Kolkata` timezone defaults. Ships as a Responsive Web Application, an installable Progressive Web App (PWA), and a Capacitor-ready Android project.

---

## Core Features

- **Real-Time Family Sync (Firebase Auth & Firestore)**: Multi-user family groups (`Owner`, `Adult`, `Viewer`) with invite code onboarding, dependent member profiles, and role-hardened Firestore security rules (`firestore.rules`).
- **Isolated Demo Mode**: Explore sample Indian household INR transactions, budgets, bills, needs, and reminders locally without touching Firestore or mixing sample data with real accounts.
- **INR Accounting Integrity**:
  - Integer paise storage prevents floating-point rounding drift.
  - **Planned Purchases** never reduce actual expenses or account balances until confirmed purchased (creating at most 1 expense atomically).
  - **Bills** auto-schedule the next recurring cycle upon payment and create at most 1 expense when toggled.
  - **Internal Account Transfers** (Cash ↔ Bank ↔ UPI) and internal **Savings Goal Contributions** adjust account balances without inflating income or expenses.
- **Daily Monitor & Calendar Views**: Monthly, weekly, and daily calendar views with quick-add actions prefilled for any selected date.
- **Receipt OCR & Financial Insights (Server-side Gemini API)**: Optional receipt scanning and consented anonymized monthly financial insights routed through `/api/*` (`server.ts`).
- **Reports & Backups**: Monthly closing snapshots, month-vs-month & year-vs-year category comparisons, annual summaries, formatted PDF exports (`jsPDF`), CSV exports, and full JSON backup/restore.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons, jsPDF + jspdf-autotable
- **Backend / Dev Server**: Express + Vite (`server.ts`), `@google/genai` (server-side proxy)
- **Database & Auth**: Firebase Authentication & Cloud Firestore
- **PWA**: `vite-plugin-pwa` with Workbox precaching and install prompts
- **Android Packaging**: Capacitor (`capacitor.config.ts`, App ID `in.familyfinance.app`)

---

## Local Development

```bash
npm install
npm run dev
```

The server runs on **port 3000** (`http://localhost:3000`).

### Environment Variables

Configure via `.env` (never commit secrets) or AI Studio Secrets:

- `GEMINI_API_KEY`: Enables server-side `/api/ai/scan-receipt` and `/api/ai/insights`.
- `APP_URL`: Public URL of the deployed web app.

### Firebase Setup Notes

1. Firebase config is stored in `firebase-applet-config.json`.
2. **Authentication Providers**: Google Sign-In is enabled by default. If using Email/Password registration and login, enable the **Email/Password** provider inside **Firebase Console → Authentication → Sign-in method**.
3. **Security Rules**: Canonical rules live in `firestore.rules` and are validated with `@firebase/eslint-plugin-security-rules`:
   ```bash
   npx eslint firestore.rules
   ```
   Review `firestore.rules` in Firebase Console before production rollout.

---

## Web Notifications & Background Alerts

- When open in a browser or installed PWA, the app checks due reminders every 60 seconds and triggers Web Notifications when browser permission is granted.
- Because browsers restrict background timers when a tab/PWA is closed, reliable background delivery when the app is closed requires native Android notifications (Capacitor `@capacitor/local-notifications`) or Firebase Cloud Messaging (FCM).

---

## Building the Android APK (Capacitor)

The native Android Capacitor project (`android/`, appId `in.familyfinance.app`) is already generated, themed in navy blue (`#0A1E3F`) with an adaptive `₹` icon, configured with `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, and `CAMERA` permissions, and synced with the exact same React + Firebase web bundle (`@capacitor/app`, `@capacitor/local-notifications`, `@capacitor/status-bar`).

Note that compiling the `.apk` / `.aab` binary requires Android Studio / Android SDK + JDK 17+ locally (not installed in the cloud preview container):

1. **Sync any web changes to Android**:
   ```bash
   npm run cap:sync
   ```
   *(Optional)* If you want AI receipt scanning and AI monthly insights inside a standalone offline-origin APK, set `VITE_API_BASE_URL="https://<your-hosted-app-url>"` in `.env` before running `npm run cap:sync`.
2. **Optional — Enable FCM Push Notifications**:
   Download `google-services.json` from Firebase Console into `android/app/` if adding Firebase Cloud Messaging alongside local notifications.
3. **Build Debug APK via Gradle** (or open `android/` in Android Studio):
   ```bash
   cd android && ./gradlew assembleDebug
   ```
   Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
4. **Build Signed Release APK / Play Store AAB**:
   - Generate a release keystore with `keytool`, configure `signingConfigs` in `android/app/build.gradle`, and run `./gradlew assembleRelease` or `./gradlew bundleRelease` (or use **Android Studio → Build → Generate Signed Bundle / APK**).
