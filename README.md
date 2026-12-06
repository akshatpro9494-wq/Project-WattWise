# WattWise

**Understand. Optimize. Conserve.**

WattWise is a software-only electricity awareness and optimization platform for schools and households—no additional hardware, sensors, smart meters, or IoT devices required.

## P0 Foundation

This repository establishes the P0 frontend foundation and deterministic calculation engine:

- **Landing page**: Editorial overview with an interactive classroom fan savings preview and local workspace-mode selector.
- **Energy overview dashboard**: Synthetic School and Household demonstration modes with a six-month bar chart and cost estimates.
- **Virtual energy auditor**: Interactive appliance electricity calculator with progressive disclosure, strict input validation, and live before/after simulation.

## Tech Stack

- React 18 + TypeScript
- Vite
- Tailwind CSS
- Lucide React

## Scripts

```bash
npm run dev        # Start local dev server
npm run typecheck  # Run TypeScript type checking
npm run build      # Typecheck and build production bundle
npm run preview    # Preview production build
```
