import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { DEFAULT_FAN_SIMULATION } from '../../data/demo';
import {
  evaluateApplianceSimulation,
  formatInr,
  formatKwh,
  formatPercent,
} from '../../engine/consumption';
import type { ApplianceInput } from '../../types/energy';

interface FormDraft {
  name: string;
  quantity: string;
  powerWatts: string;
  hoursPerDay: string;
  daysPerMonth: string;
  ratePerKwh: string;
  reductionHoursPerDay: string;
}

function toDraft(input: ApplianceInput): FormDraft {
  return {
    name: input.name,
    quantity: String(input.quantity),
    powerWatts: String(input.powerWatts),
    hoursPerDay: String(input.hoursPerDay),
    daysPerMonth: String(input.daysPerMonth),
    ratePerKwh: String(input.ratePerKwh),
    reductionHoursPerDay: String(input.reductionHoursPerDay ?? 0),
  };
}

function parseNumberOrNaN(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

export const VirtualAuditor: React.FC = () => {
  const [draft, setDraft] = useState<FormDraft>(() => toDraft(DEFAULT_FAN_SIMULATION));
  const [showAssumptions, setShowAssumptions] = useState(false);

  const parsedInput: ApplianceInput = {
    name: draft.name,
    quantity: parseNumberOrNaN(draft.quantity),
    powerWatts: parseNumberOrNaN(draft.powerWatts),
    hoursPerDay: parseNumberOrNaN(draft.hoursPerDay),
    daysPerMonth: parseNumberOrNaN(draft.daysPerMonth),
    ratePerKwh: parseNumberOrNaN(draft.ratePerKwh),
    reductionHoursPerDay: parseNumberOrNaN(draft.reductionHoursPerDay),
  };

  const { valid, errors, result } = evaluateApplianceSimulation(parsedInput);

  const maxSliderHours =
    Number.isFinite(parsedInput.hoursPerDay) &&
    parsedInput.hoursPerDay >= 0 &&
    parsedInput.hoursPerDay <= 24
      ? parsedInput.hoursPerDay
      : 24;

  const sliderValue =
    Number.isFinite(parsedInput.reductionHoursPerDay) &&
    (parsedInput.reductionHoursPerDay ?? 0) >= 0
      ? Math.min(parsedInput.reductionHoursPerDay ?? 0, maxSliderHours)
      : 0;

  const handleFieldChange = (field: keyof FormDraft, value: string) => {
    setDraft((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'hoursPerDay') {
        const nextHours = parseNumberOrNaN(value);
        const currentReduction = parseNumberOrNaN(prev.reductionHoursPerDay);
        if (
          Number.isFinite(nextHours) &&
          nextHours >= 0 &&
          Number.isFinite(currentReduction) &&
          currentReduction > nextHours
        ) {
          next.reductionHoursPerDay = String(nextHours);
        }
      }
      return next;
    });
  };

  const handleReset = () => {
    setDraft(toDraft(DEFAULT_FAN_SIMULATION));
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] bg-[#E2EBD6] text-[#193C31] text-xs font-medium">
            Independent hypothetical scenario
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#193C31] mt-3">
            Virtual energy auditor
          </h1>
          <p className="text-sm text-[#586B60] mt-1">
            Simulate appliance runtime changes to estimate monthly electricity and cost
            savings.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[44px] px-4 rounded-[8px] bg-[#FFFFFF] border border-[#D8DED3] text-[#193C31] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#E2EBD6] transition-colors self-start sm:self-auto"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset</span>
        </button>
      </div>

      {/* Primary simulation card (progressive disclosure) */}
      <section className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D8DED3] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#222925]">
              {draft.name.trim() || 'Unnamed appliance'}
            </h2>
            <p className="text-xs text-[#586B60] mt-1">
              {draft.quantity || '0'} units · {draft.powerWatts || '0'} W each ·{' '}
              {draft.hoursPerDay || '0'} hrs/day · {draft.daysPerMonth || '0'} days/mo · ₹
              {draft.ratePerKwh || '0'}/kWh
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAssumptions((prev) => !prev)}
            aria-expanded={showAssumptions}
            className="min-h-[44px] px-4 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3] text-[#193C31] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#E2EBD6] transition-colors self-start sm:self-auto"
          >
            <span>Edit assumptions</span>
            {showAssumptions ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Primary runtime-reduction slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor="auditor-reduction-slider"
              className="text-sm font-medium text-[#222925]"
            >
              Daily unnecessary runtime reduction
            </label>
            <span className="text-base font-semibold text-[#193C31] tabular-nums">
              {sliderValue.toFixed(2).replace(/\.00$/, '')} hrs / day
            </span>
          </div>

          <input
            id="auditor-reduction-slider"
            type="range"
            min={0}
            max={maxSliderHours}
            step={0.25}
            value={sliderValue}
            onChange={(e) => handleFieldChange('reductionHoursPerDay', e.target.value)}
            className="w-full atlas-slider"
          />

          <div className="flex justify-between text-xs text-[#586B60] tabular-nums">
            <span>0 hrs/day</span>
            <span>Max: {maxSliderHours} hrs/day</span>
          </div>
          {errors.reductionHoursPerDay && (
            <p className="text-xs text-red-700" role="alert">
              {errors.reductionHoursPerDay}
            </p>
          )}
        </div>

        {/* Potential saving highlight */}
        <div className="bg-[#E2EBD6] border border-[#D8DED3] rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs font-medium text-[#586B60]">Potential energy reduction</p>
            <p className="text-2xl font-semibold text-[#193C31] mt-1 tabular-nums">
              {formatKwh(result.savedKwh)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#586B60]">Potential cost saving</p>
            <p className="text-2xl font-semibold text-[#193C31] mt-1 tabular-nums">
              {formatInr(result.savedCost)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#586B60]">Relative reduction</p>
            <p className="text-2xl font-semibold text-[#193C31] mt-1 tabular-nums">
              {formatPercent(result.reductionPercent)}
            </p>
          </div>
        </div>

        {/* Before vs After comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3] space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-[#586B60]">
              Before (baseline)
            </p>
            <p className="text-xl font-semibold text-[#222925] tabular-nums">
              {formatKwh(result.baselineKwh)}
            </p>
            <p className="text-sm text-[#586B60] tabular-nums">
              Estimated cost: {formatInr(result.baselineCost)}
            </p>
          </div>

          <div className="p-4 rounded-[8px] bg-[#FFFFFF] border border-[#648575] space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-[#648575]">
              After (optimized)
            </p>
            <p className="text-xl font-semibold text-[#193C31] tabular-nums">
              {formatKwh(result.optimizedKwh)}
            </p>
            <p className="text-sm text-[#586B60] tabular-nums">
              Estimated cost: {formatInr(result.optimizedCost)}
            </p>
          </div>
        </div>

        {/* Secondary input fields under Edit assumptions */}
        {showAssumptions && (
          <div className="border-t border-[#D8DED3] pt-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#193C31]">Appliance assumptions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="input-name"
                  className="block text-xs font-medium text-[#222925]"
                >
                  Appliance name
                </label>
                <input
                  id="input-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925]"
                />
                {errors.name && (
                  <p className="text-xs text-red-700" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="input-quantity"
                  className="block text-xs font-medium text-[#222925]"
                >
                  Quantity (units)
                </label>
                <input
                  id="input-quantity"
                  type="number"
                  step={1}
                  min={0}
                  value={draft.quantity}
                  onChange={(e) => handleFieldChange('quantity', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] tabular-nums"
                />
                {errors.quantity && (
                  <p className="text-xs text-red-700" role="alert">
                    {errors.quantity}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="input-power"
                  className="block text-xs font-medium text-[#222925]"
                >
                  Average power (W)
                </label>
                <input
                  id="input-power"
                  type="number"
                  step="any"
                  min={0}
                  value={draft.powerWatts}
                  onChange={(e) => handleFieldChange('powerWatts', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] tabular-nums"
                />
                {errors.powerWatts && (
                  <p className="text-xs text-red-700" role="alert">
                    {errors.powerWatts}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="input-hours"
                  className="block text-xs font-medium text-[#222925]"
                >
                  Operating hours / day (0–24)
                </label>
                <input
                  id="input-hours"
                  type="number"
                  step="0.25"
                  min={0}
                  max={24}
                  value={draft.hoursPerDay}
                  onChange={(e) => handleFieldChange('hoursPerDay', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] tabular-nums"
                />
                {errors.hoursPerDay && (
                  <p className="text-xs text-red-700" role="alert">
                    {errors.hoursPerDay}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="input-days"
                  className="block text-xs font-medium text-[#222925]"
                >
                  Operating days / month (0–31)
                </label>
                <input
                  id="input-days"
                  type="number"
                  step={1}
                  min={0}
                  max={31}
                  value={draft.daysPerMonth}
                  onChange={(e) => handleFieldChange('daysPerMonth', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] tabular-nums"
                />
                {errors.daysPerMonth && (
                  <p className="text-xs text-red-700" role="alert">
                    {errors.daysPerMonth}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="input-rate"
                  className="block text-xs font-medium text-[#222925]"
                >
                  Electricity rate (₹/kWh)
                </label>
                <input
                  id="input-rate"
                  type="number"
                  step="0.1"
                  min={0}
                  value={draft.ratePerKwh}
                  onChange={(e) => handleFieldChange('ratePerKwh', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] tabular-nums"
                />
                {errors.ratePerKwh && (
                  <p className="text-xs text-red-700" role="alert">
                    {errors.ratePerKwh}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {!valid && (
          <p className="text-xs text-red-700" role="alert">
            Please correct the highlighted assumption fields to update the simulation.
          </p>
        )}

        <p className="text-xs text-[#586B60] border-t border-[#D8DED3] pt-4">
          Simulated savings are mathematical estimates based on your inputs—not measured or
          verified savings. This scenario is independent of the sample overview bill.
        </p>
      </section>
    </div>
  );
};
