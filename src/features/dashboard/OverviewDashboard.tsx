import React from 'react';
import { ArrowRight, Info } from 'lucide-react';
import { DEMO_DATASETS } from '../../data/demo';
import { calculateCostInr, formatInr, formatKwh } from '../../engine/consumption';
import type { AppRoute, WorkspaceMode } from '../../types/energy';

interface OverviewDashboardProps {
  mode: WorkspaceMode;
  onNavigate: (route: AppRoute) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  mode,
  onNavigate,
}) => {
  const dataset = DEMO_DATASETS[mode];
  const latestRecord = dataset.records[dataset.records.length - 1];
  const latestCost = calculateCostInr(latestRecord.kwh, dataset.ratePerKwh);

  const totalKwh = dataset.records.reduce((sum, rec) => sum + rec.kwh, 0);
  const totalCost = calculateCostInr(totalKwh, dataset.ratePerKwh);

  const highlightedRecord = dataset.records.find((rec) => rec.highlight);
  const maxKwh = Math.max(...dataset.records.map((rec) => rec.kwh), 1);
  const yAxisMax = Math.ceil(maxKwh / 100) * 100;
  const yTicks = [yAxisMax, Math.round(yAxisMax * 0.75), Math.round(yAxisMax * 0.5), Math.round(yAxisMax * 0.25), 0];

  return (
    <div className="space-y-8">
      {/* Header + synthetic data notice */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#E2EBD6] text-[#193C31] text-xs font-medium">
            Synthetic demonstration data
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#193C31] mt-3">
            {dataset.label}
          </h1>
          <p className="text-sm text-[#586B60] mt-1">
            {dataset.subtitle} · Illustrative rate: ₹{dataset.ratePerKwh}/kWh
          </p>
        </div>
      </div>

      {/* Two prominent numerical metrics */}
      <section
        aria-label="Key electricity metrics"
        className="grid grid-cols-1 sm:grid-cols-2 gap-6"
      >
        <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6">
          <p className="text-sm font-medium text-[#586B60]">Electricity consumed</p>
          <p className="text-3xl sm:text-4xl font-semibold text-[#193C31] mt-2 tabular-nums">
            {formatKwh(latestRecord.kwh, 0)}
          </p>
          <p className="text-xs text-[#586B60] mt-2 tabular-nums">
            {latestRecord.month} · 6-month total: {formatKwh(totalKwh, 0)}
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6">
          <p className="text-sm font-medium text-[#586B60]">Estimated electricity bill</p>
          <p className="text-3xl sm:text-4xl font-semibold text-[#193C31] mt-2 tabular-nums">
            {formatInr(latestCost, 0)}
          </p>
          <p className="text-xs text-[#586B60] mt-2 tabular-nums">
            {latestRecord.month} at ₹{dataset.ratePerKwh}/kWh · 6-month total:{' '}
            {formatInr(totalCost, 0)}
          </p>
        </div>
      </section>

      {/* Six-month bar chart */}
      <section
        aria-label="Six-month consumption chart"
        className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#222925]">
              Six-month consumption (June–November)
            </h2>
            <p className="text-xs text-[#586B60] mt-0.5">
              Monthly electricity usage in kWh from synthetic {mode} records
            </p>
          </div>
          {highlightedRecord && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#193C31] bg-[#D6E7BA] px-2.5 py-1 rounded-[6px] self-start sm:self-auto">
              {highlightedRecord.month}: worth investigating
            </span>
          )}
        </div>

        {/* Accessible responsive bar chart */}
        <div className="flex gap-3 sm:gap-4 pt-2">
          {/* Y-axis labels */}
          <div
            className="flex flex-col justify-between text-right text-xs text-[#586B60] tabular-nums pb-7 select-none"
            aria-hidden="true"
          >
            {yTicks.map((tick) => (
              <span key={tick}>{tick} kWh</span>
            ))}
          </div>

          {/* Bars */}
          <div className="flex-1 grid grid-cols-6 gap-2 sm:gap-4 items-end h-56 border-b border-l border-[#D8DED3] px-2 sm:px-4 pt-4 relative">
            {dataset.records.map((record) => {
              const heightPercent = Math.max(4, (record.kwh / yAxisMax) * 100);
              const isHighlighted = Boolean(record.highlight);
              return (
                <div
                  key={record.month}
                  className="h-full flex flex-col items-center justify-end gap-2"
                >
                  <div className="w-full flex flex-col items-center justify-end flex-1">
                    <span className="text-[11px] sm:text-xs font-medium text-[#222925] mb-1 tabular-nums">
                      {record.kwh}
                    </span>
                    <div
                      role="img"
                      aria-label={`${record.month}: ${record.kwh} kWh`}
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full max-w-[44px] rounded-t-[6px] transition-all ${
                        isHighlighted
                          ? 'bg-[#648575] ring-2 ring-[#193C31]'
                          : 'bg-[#193C31]'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isHighlighted ? 'text-[#193C31] font-semibold' : 'text-[#586B60]'
                    }`}
                  >
                    {record.shortMonth}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Investigation note (not proof of waste) */}
        {highlightedRecord?.note && (
          <div className="flex items-start gap-3 p-4 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]">
            <Info className="w-4 h-4 text-[#193C31] shrink-0 mt-0.5" />
            <p className="text-sm text-[#222925] leading-relaxed">
              <span className="font-semibold">{highlightedRecord.month} observation: </span>
              {highlightedRecord.note}
            </p>
          </div>
        )}
      </section>

      {/* Invitation to open Virtual Auditor */}
      <section className="bg-[#E2EBD6] border border-[#D8DED3] rounded-[10px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#193C31]">
            Simulate practical savings in the Virtual auditor
          </h2>
          <p className="text-sm text-[#222925]">
            Test how reducing unnecessary daily runtime affects electricity use and monthly
            bills.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('auditor')}
          className="min-h-[44px] px-5 py-3 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] transition-colors shrink-0"
        >
          <span>Open virtual auditor</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
