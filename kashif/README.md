# Kashif (كاشف)

**اكشف أثر قرارك قبل ما تدفع. Know the Impact Before You Commit.**

Kashif shows a small business in Jordan what a decision does to its cash over the next six months, day by day, before any money is spent. Web app, iPhone app and Android app, in Arabic and English, on one shared calculation engine.

> A planning prototype. Forecasts are estimates from the numbers entered, not a guarantee, financial advice or loan approval. It is not connected to any bank. Al Baraka Bakery and all its data are fictional.

## Run the web app

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
cd kashif/apps/web
npm install
npm run dev          # open the address it prints
```

| Command | What it does |
|---|---|
| `npm run build` | Website in `dist/`, ready for Vercel or any static host |
| `npm run build:single` | One file, `dist-single/index.html`, that opens without internet. Keep it on the demo laptop |

**Vercel:** import the repo, set *Root Directory* to `kashif/apps/web`, turn on *Include files outside the root directory*, framework preset *Vite*.

**Replit:** import the repo, then in *Deployments* choose *Static* with these two settings. The team's other app at the top of the repository is not affected.

- Build command: `cd kashif/apps/web && npm ci && npm run build`
- Public directory: `kashif/apps/web/dist`

To preview it inside the Replit workspace, run `cd kashif/apps/web && npm install && npm run dev` in the Shell.

**Demo access:** press "Start free demo" on the home page, or "Open the demo" on the sign-in page. No account needed. To show the sign-in form working, use `demo@kashif.test` with password `Kashif2026`. "One-minute demo" in the side menu is a six-step guided story for judges.

## Run the mobile app on iPhone and Android

1. Install **Expo Go** from the App Store or Google Play. The project uses Expo SDK 58, which is the version the store app runs.
2. Put the phone and the computer on the same Wi-Fi.
3. Run:

```bash
cd kashif/apps/mobile
npm install
npx expo start
```

4. **iPhone:** scan the QR code with the Camera app. **Android:** scan it inside Expo Go.

If the venue Wi-Fi blocks devices from seeing each other, use a phone hotspot or `npx expo start --tunnel`. On a computer: `i` opens the iPhone simulator (Mac with Xcode), `a` opens an Android emulator, `w` opens a browser preview.

## Test the calculations

```bash
cd kashif/packages/core
npm install
npm test
```

The tests include every row of "Correct answers" in `docs/data-model.md`, both month-by-month tables, the rule that trying a decision never changes records, and the demo story for each of the next 24 starting months.

## How it is organised

| Folder | What is in it |
|---|---|
| `packages/core` | Calculation, safer plans, alerts, demo data, import rules, chart geometry, logo shapes and every Arabic and English word. No screens, no storage |
| `apps/web` | React, TypeScript, Vite, Tailwind |
| `apps/mobile` | React Native, Expo, TypeScript |
| `brand` | Logo and app icon as vector files |
| `docs` | The team's original planning documents |

**Why Vite and not Next.js:** nothing needs a server, and a static build can run from one file with no internet. `docs/rules.md` had already chosen it.

**Adding a server later:** browser storage is touched only in `apps/web/src/lib/storage.ts` and `accounts.ts`, and phone storage only in `apps/mobile/src/store.tsx`. Replace those with Supabase calls; the engine and screens stay the same.

## How the forecast works

1. It starts from the cash entered for a date and covers six calendar months.
2. Every record becomes a dated payment. Each day: balance + money in - money out.
3. Money is held in whole fils, so sums are exact.
4. A cheque counts on its due date. A bounced incoming cheque does not count. A cheque you wrote is still owed if it bounces.
5. A late customer payment is **not** counted until it gets a new date. A late bill **is** counted, on day one.
6. A decision only adds or moves payments in a copy. The records are never touched.
7. Exactly on the safety limit is safe. "Close to your limit" means within 20% above it.
8. Every suggested safer plan is run through the same six months before it is called safe.
9. A plan that finishes after the six months is not suggested, because it could not be fully checked.

**Employment cost** is salary + employer Social Security + other costs. The 14.25% rate and the 3,733 JOD salary ceiling are demo assumptions, editable in Settings. An amendment to the Social Security Law was before the Senate on 29 December 2026, so confirm both with the Social Security Corporation.

## Known limits

- No server. Data and accounts stay in one browser or on one phone and do not sync. Sign-in separates demo workspaces; it is not real security.
- "Forgot password" sets a new password in the same browser. No email is sent.
- Repeating items cannot be marked paid one month at a time.
- Excel import is on the web only. It reads the first sheet, up to 2,000 rows, and dates as day/month/year.
- The downloaded web PDF is made of page images, so its text cannot be selected. Print, then "Save as PDF" gives selectable text.
- The mobile app has no guided tour, date-range filter or combined decisions.
- The mobile app was tested in a browser at phone size and compiled for both systems. Test it on a real iPhone and Android before presenting.
- Taxes, loans and interest are not calculated.
