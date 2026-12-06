import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { DEFAULT_FAN_SIMULATION } from '../../data/demo';
import {
  calculateApplianceConsumption,
  formatInr,
  formatKwh,
  formatPercent,
} from '../../engine/consumption';
import type { AppRoute, WorkspaceMode } from '../../types/energy';

interface LandingPageProps {
  mode: WorkspaceMode;
  onEnterWorkspace: (route: Exclude<AppRoute, 'landing'>, mode: WorkspaceMode) => void;
}

const EXPLANATORY_STEPS = [
  {
    number: '01',
    title: 'Understand usage',
    body: 'See six-month electricity patterns and estimated bills clearly, without needing smart meters or sensors.',
  },
  {
    number: '02',
    title: 'Explore changes',
    body: 'Adjust runtime assumptions on everyday appliances to test what practical schedule changes could save.',
  },
  {
    number: '03',
    title: 'Make a plan',
    body: 'Focus on high-impact habits—like turning off idle classroom fans—before committing to costly upgrades.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ mode, onEnterWorkspace }) => {
  const [reductionHours, setReductionHours] = useState<number>(
    DEFAULT_FAN_SIMULATION.reductionHoursPerDay ?? 1.5
  );
  const [showModeSelector, setShowModeSelector] = useState(false);

  const previewResult = calculateApplianceConsumption({
    ...DEFAULT_FAN_SIMULATION,
    reductionHoursPerDay: reductionHours,
  });

  return (
    <div className="min-h-screen bg-[#F4F3EC] text-[#222925]">
      {/* Header */}
      <header className="max-w-6xl mx-auto px-4 sm:px-8 py-6 flex items-center justify-between gap-4">
        <span className="text-2xl font-semibold tracking-tight text-[#193C31]">
          wattwise.
        </span>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onEnterWorkspace('overview', mode)}
            className="min-h-[44px] px-4 rounded-[8px] text-sm font-medium text-[#193C31] hover:bg-[#E2EBD6] transition-colors"
          >
            Explore free demo
          </button>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-16 sm:pt-12 sm:pb-24 space-y-16 sm:space-y-24">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left editorial column */}
          <div className="lg:col-span-6 space-y-6">
            <p className="text-sm font-medium text-[#648575] tracking-wide uppercase">
              Understand. Optimize. Conserve.
            </p>
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#193C31] leading-[1.12]">
              Make every unit count.
            </h1>
            <p className="text-base sm:text-lg text-[#586B60] leading-relaxed max-w-xl">
              Understand your electricity use. Find practical ways to save — no new hardware
              required.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => onEnterWorkspace('overview', mode)}
                className="min-h-[44px] px-6 py-3 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] transition-colors"
              >
                <span>Explore free demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowModeSelector(true)}
                className="min-h-[44px] px-6 py-3 rounded-[8px] bg-[#FFFFFF] border border-[#D8DED3] text-[#193C31] text-sm font-medium inline-flex items-center justify-center hover:bg-[#E2EBD6] transition-colors"
              >
                Get started
              </button>
            </div>
          </div>

          {/* Right interactive simulation preview */}
          <div className="lg:col-span-6">
            <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#D8DED3] pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#648575]">
                    Interactive preview
                  </p>
                  <h2 className="text-lg font-semibold text-[#222925] mt-1">
                    Classroom ceiling fans (40 units)
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-[6px] bg-[#E2EBD6] text-[#193C31] text-xs font-medium shrink-0">
                  60 W each
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="landing-fan-reduction"
                    className="text-sm font-medium text-[#222925]"
                  >
                    Reduce unnecessary daily runtime
                  </label>
                  <span className="text-sm font-semibold text-[#193C31] tabular-nums">
                    {reductionHours.toFixed(1)} hrs / day
                  </span>
                </div>
                <input
                  id="landing-fan-reduction"
                  type="range"
                  min={0}
                  max={DEFAULT_FAN_SIMULATION.hoursPerDay}
                  step={0.5}
                  value={reductionHours}
                  onChange={(e) => setReductionHours(Number(e.target.value))}
                  className="w-full atlas-slider"
                />
                <div className="flex justify-between text-xs text-[#586B60]">
                  <span>0 hrs</span>
                  <span>Baseline: {DEFAULT_FAN_SIMULATION.hoursPerDay} hrs/day</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-[#F4F3EC] rounded-[8px] p-4 border border-[#D8DED3]">
                <div>
                  <p className="text-xs text-[#586B60]">Potential monthly saving</p>
                  <p className="text-xl sm:text-2xl font-semibold text-[#193C31] mt-1 tabular-nums">
                    {formatKwh(previewResult.savedKwh)}
                  </p>
                  <p className="text-xs text-[#648575] mt-0.5 tabular-nums">
                    {formatPercent(previewResult.reductionPercent)} of fan load
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#586B60]">Estimated bill reduction</p>
                  <p className="text-xl sm:text-2xl font-semibold text-[#193C31] mt-1 tabular-nums">
                    {formatInr(previewResult.savedCost)}
                  </p>
                  <p className="text-xs text-[#648575] mt-0.5">
                    At ₹{DEFAULT_FAN_SIMULATION.ratePerKwh}/kWh illustrative rate
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#586B60]">
                  Modeled estimate · 22 working days/month
                </p>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('auditor', mode)}
                  className="min-h-[44px] px-4 rounded-[8px] bg-[#E2EBD6] text-[#193C31] text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#D6E7BA] transition-colors"
                >
                  <span>Open virtual auditor</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Three concise explanatory sections */}
        <section
          aria-label="How WattWise works"
          className="border-t border-[#D8DED3] pt-12 grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          {EXPLANATORY_STEPS.map((step) => (
            <div key={step.number} className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-[#648575]">
                {step.number}
              </p>
              <h2 className="text-lg font-semibold text-[#193C31]">{step.title}</h2>
              <p className="text-sm text-[#586B60] leading-relaxed">{step.body}</p>
            </div>
          ))}
        </section>
      </main>

      {/* Local workspace-mode selector modal (no fake auth) */}
      {showModeSelector && (
        <div
          className="fixed inset-0 z-50 bg-[#222925]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-selector-title"
        >
          <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] max-w-md w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="workspace-selector-title"
                  className="text-lg font-semibold text-[#193C31]"
                >
                  Choose a demonstration workspace
                </h2>
                <p className="text-sm text-[#586B60] mt-1">
                  Select a synthetic dataset to explore WattWise locally. No account or
                  sign-in is required in P0.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModeSelector(false)}
                aria-label="Close workspace selector"
                className="min-h-[44px] min-w-[44px] rounded-[8px] flex items-center justify-center text-[#586B60] hover:bg-[#F4F3EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setShowModeSelector(false);
                  onEnterWorkspace('overview', 'school');
                }}
                className="w-full min-h-[44px] text-left p-4 rounded-[8px] border border-[#D8DED3] hover:border-[#193C31] hover:bg-[#E2EBD6]/50 transition-colors"
              >
                <p className="text-sm font-semibold text-[#193C31]">School workspace</p>
                <p className="text-xs text-[#586B60] mt-1">
                  Six-month sample school wing consumption (June–November) at ₹7/kWh.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowModeSelector(false);
                  onEnterWorkspace('overview', 'household');
                }}
                className="w-full min-h-[44px] text-left p-4 rounded-[8px] border border-[#D8DED3] hover:border-[#193C31] hover:bg-[#E2EBD6]/50 transition-colors"
              >
                <p className="text-sm font-semibold text-[#193C31]">Household workspace</p>
                <p className="text-xs text-[#586B60] mt-1">
                  Six-month sample residential profile (June–November) at ₹7/kWh.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
