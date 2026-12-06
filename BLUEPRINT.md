# BLUEPRINT.md — WattWise

**Tagline:** Understand. Optimize. Conserve.

## Problem & Solution

Schools and households waste electricity due to limited visibility into consumption patterns and practical conservation opportunities. WattWise is a software-only electricity awareness and optimization platform featuring historical consumption analysis, unusual consumption detection, cost estimation, and an interactive virtual energy auditor—without hardware, sensors, or smart meters.

## Implemented Milestones

### P0 Foundation (Preserved)
- **Design System**: Energy Atlas 1.0 (calm, minimal, Inter + system fallback, 248 px desktop nav, compact mobile nav).
- **Landing Page**: Editorial layout (`wattwise.`, "Make every unit count.", interactive classroom fan preview, Explore free demo & Get started actions, 3 explanatory sections).
- **Virtual Energy Auditor**: Pure TypeScript engine (`src/engine/consumption.ts`) with progressive disclosure, runtime-reduction slider, before/after comparison, default 40-fan scenario, strict input validation, and reset controls.

### P1A — Core Intelligence, Auth, Persistence & Energy Analysis (M03, M04, M05)
- **M03 — Deterministic Engines**: Added pure modules for billing-period normalization (inclusive UTC dates, overlap/duplicate checks), flat & incremental progressive slab tariffs with fixed charges, provenance-tracked carbon estimation (`0.727 kg CO₂e/kWh` explicitly marked illustrative), robust median + MAD anomaly detection with zero-variance fallbacks, normalized historical comparisons, and CSV import/export with spreadsheet formula neutralization.
- **M04 — Supabase Auth, Onboarding & Database**: Added `@supabase/supabase-js` client (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` via `.env.example`), Google OAuth + Email/Password + Magic Link authentication view, two-stage Household/School onboarding, SQL migrations for 10 relational tables (`profiles`, `sites`, `site_members`, `site_profiles`, `usage_records`, `tariffs`, `tariff_slabs`, `emission_factors`, `calendar_events`, `anomalies`), and non-recursive `SECURITY DEFINER` RLS policies.
- **M05 — Record CRUD, Dynamic Overview, Energy Analysis & Settings**: Added record Add/Edit/Delete dialogs, multi-step CSV import (500-row / 1 MB cap) and safe CSV export, dynamic Overview (two headline metrics + responsive SVG chart + empty state), Energy Analysis (*Usage history*, *Records*, *Investigations* with on-demand detail drawer and accessible data table), and workspace-scoped Settings.

## Recorded Architectural Deviations
- **Package manager lockfile**: Imported `bun.lock` was replaced with npm during AI Studio environment normalization (Node.js 22 / npm-only container runtime).
- **Interactive demo preview**: When Supabase environment variables are absent or a user browses anonymously, Energy Analysis, Records, and Settings operate as an **ephemeral in-memory preview** explicitly labeled as unsaved (never persisted to `localStorage` as fake cloud storage, and strictly isolated from real Supabase workspaces which always start empty).
- **Synthetic baseline months**: In addition to preserving the exact P0 June–November 6-month figures (`420, 365, 510, 360, 320, 288` School; `245, 230, 295, 220, 195, 180` Household), synthetic preview bundles include 3 preceding baseline months (March–May) so median/MAD anomaly detection authentically flags August using only preceding comparable records while showing `insufficient_data` for March–May.

## Explicitly Deferred (P1B+)
- External AI APIs & optional server-side AI provider adapter
- Complete appliance inventory & multi-appliance simulation
- Advanced scenario management & personalized AI recommendations
- Conservation goals & report generation
- Broad visual redesign & final production deployment
