# WattWise

**Understand. Optimize. Conserve.**

WattWise is a software-only electricity awareness and optimization platform for schools and households—no smart meters, sensors, IoT devices, or live infrastructure access required.

## Implemented Scope (P0 + P1A)

- **P0 Foundation (preserved)**: Energy Atlas 1.0 design system, editorial landing page with interactive classroom fan preview, School and Household synthetic demonstration modes, and Virtual Energy Auditor (`Quantity × Power (W) × Runtime (h) × Days / 1000`).
- **M03 — Deterministic mathematical engines** (`src/engine/`): Pure, framework-agnostic modules for electricity consumption, flat and incremental progressive slab tariffs with fixed charges, provenance-tracked carbon footprint estimation (`0.727 kg CO₂e/kWh` retained as explicitly illustrative), inclusive UTC billing-period normalization, robust median + MAD anomaly detection (strictly preceding comparable periods, documented zero-variance fallbacks), historical comparisons, and CSV validation with formula-injection neutralization.
- **M04 — Supabase authentication, onboarding & PostgreSQL schema**: Public-only client wrapper (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), Google OAuth, email/password, and magic link sign-in, two-stage workspace onboarding (Household/School + optional first record or Skip), version-controlled SQL migrations (`supabase/migrations/`) for 10 tables, and non-recursive Row-Level Security policies.
- **M05 — Energy record management, dynamic overview, analysis & settings**: Full record CRUD with confirmation dialogs, overlap/duplicate detection, multi-step CSV import (template download, 500-row / 1 MB cap, preview, summary) and safe CSV export, dynamic Overview (two headline metrics + 6-month SVG bar chart), Energy Analysis (*Usage history*, *Records*, *Investigations* with on-demand detail panel and accessible data table), and workspace-scoped Settings.

## Supabase Setup

1. Copy `.env.example` to `.env` and populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public browser credentials only—never put service-role keys or database passwords in `VITE_*`).
2. Apply the SQL migrations in `supabase/migrations/` in chronological order against your Supabase PostgreSQL instance.
3. In **Supabase Dashboard → Authentication → URL Configuration**, add `<your-origin>/auth/callback` to **Redirect URLs** and enable Google OAuth / Email (Password + OTP Magic Link) as needed.
4. When Supabase variables are not set, WattWise clearly flags the missing configuration and provides an interactive **in-memory demo preview** explicitly labeled as unsaved (resets on reload; never copies synthetic rows into real workspaces).

## Tech Stack

- React 18 + TypeScript + Vite 6 + Tailwind CSS
- Lucide React + lightweight responsive SVG charts
- Supabase JS Client (`@supabase/supabase-js`)
- Zod + Papa Parse
- Vitest

## Scripts

```bash
npm run dev        # Start dev server on 0.0.0.0:3000
npm run test       # Run deterministic Vitest engine suite
npm run typecheck  # Run TypeScript strict checks
npm run lint       # Run TypeScript lint/check
npm run build      # Typecheck and build production bundle
npm run preview    # Preview production bundle on 0.0.0.0:3000
```
