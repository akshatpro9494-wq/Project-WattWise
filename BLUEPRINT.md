# BLUEPRINT.md — WattWise

**Tagline:** Understand. Optimize. Conserve.

## Problem & Solution

Schools and households waste electricity due to limited visibility into consumption patterns and practical conservation opportunities. WattWise is a software-only electricity awareness and optimization platform featuring historical consumption analysis, unusual consumption detection, cost estimation, and an interactive virtual energy auditor—without hardware, sensors, or smart meters.

## P0 Scope (Implemented)

- **Design System**: Energy Atlas 1.0 (calm, minimal, 4 px grid, Inter + system fallback, 248 px desktop nav, compact mobile nav).
- **Landing Page**: Editorial layout (`wattwise.`, "Make every unit count.", interactive classroom fan preview, Explore free demo & Get started actions, 3 explanatory sections).
- **Dashboard Overview**: Two prominent metrics (Electricity consumed, Estimated electricity bill), one 6-month bar chart, School & Household synthetic demo modes (`₹7/kWh`), August investigation highlight.
- **Virtual Energy Auditor**: Pure TypeScript engine (`src/engine/consumption.ts`) with progressive disclosure, runtime-reduction slider, before/after comparison, default 40-fan scenario, strict input validation, and reset controls.
- **Navigation**: Only implemented destinations shown (Overview, Virtual auditor).

## Explicitly Deferred (Not in P0)

- Supabase auth & persistent storage, Google Sign-In
- External AI APIs & server-side API infrastructure
- Complete anomaly detection, carbon footprint engine, advanced tariffs
- Report generation, CSV import, persistent cloud data
- Production deployment & comprehensive browser testing infrastructure

## Roadmap

### P1 — AI Studio
- Mathematical and statistical engines
- Supabase authentication and persistent storage
- Usage records and CSV import
- Energy analysis and anomaly detection
- Complete virtual auditor and appliance inventory
- Carbon footprint estimation and contextual recommendations
- Optional server-side AI provider adapter
- Conservation goals and report generation

### P2 — AI Studio
- Final Figma design fidelity
- Mobile and desktop responsiveness
- Accessibility
- Lightweight animations
- Performance optimization

### P3
- Regression testing
- Authentication and database security verification
- Public deployment and production verification
