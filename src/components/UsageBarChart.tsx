import React, { useState } from 'react';
import type { AnomalyClassification } from '../types/energy';

export interface BarChartDatum {
  id: string;
  shortLabel: string;
  fullLabel: string;
  value: number;
  secondaryText?: string;
  classification?: AnomalyClassification;
  isSelected?: boolean;
  isOverlapping?: boolean;
}

interface UsageBarChartProps {
  data: BarChartDatum[];
  unit: string;
  yAxisLabel: string;
  xAxisLabel?: string;
  ariaLabel: string;
  valueDecimals?: number;
  referenceLineValue?: number | null;
  referenceLineLabel?: string;
  onSelectBar?: (id: string) => void;
}

function computeNiceMax(maxValue: number): number {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  let nice: number;
  if (normalized <= 1.2) nice = 1.2;
  else if (normalized <= 1.5) nice = 1.5;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 2.5) nice = 2.5;
  else if (normalized <= 3) nice = 3;
  else if (normalized <= 4) nice = 4;
  else if (normalized <= 5) nice = 5;
  else if (normalized <= 6) nice = 6;
  else if (normalized <= 8) nice = 8;
  else nice = 10;
  return Math.max(nice * magnitude, maxValue * 1.05);
}

function formatAxisTick(value: number, decimals: number): string {
  if (value === 0) return '0';
  if (decimals === 0 || Math.abs(value - Math.round(value)) < 1e-6) {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(value));
  }
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

export const UsageBarChart: React.FC<UsageBarChartProps> = ({
  data,
  unit,
  yAxisLabel,
  xAxisLabel = 'Billing period',
  ariaLabel,
  valueDecimals = 0,
  referenceLineValue = null,
  referenceLineLabel,
  onSelectBar,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (data.length === 0) {
    return null;
  }

  const maxDatum = Math.max(
    ...data.map((d) => (Number.isFinite(d.value) ? d.value : 0)),
    referenceLineValue && Number.isFinite(referenceLineValue) ? referenceLineValue : 0
  );
  const yMax = computeNiceMax(maxDatum);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => yMax * t);

  const svgWidth = 720;
  const svgHeight = 290;
  const padLeft = 72;
  const padRight = 20;
  const padTop = 30;
  const padBottom = 52;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const slotWidth = plotWidth / data.length;
  const barWidth = Math.min(48, Math.max(14, slotWidth * 0.58));
  const showValueAboveBar = data.length <= 12;

  const activeDatum =
    data.find((d) => d.id === hoveredId) ?? data.find((d) => d.isSelected) ?? null;

  return (
    <div className="space-y-2">
      {/* Quiet contextual readout line (zero layout jitter) */}
      <div className="min-h-[20px] flex flex-wrap items-center justify-between gap-2 text-xs text-[#586B60] tabular-nums">
        {activeDatum ? (
          <span>
            <span className="font-medium text-[#222925]">{activeDatum.fullLabel}:</span>{' '}
            {formatAxisTick(activeDatum.value, valueDecimals)} {unit}
            {activeDatum.secondaryText ? ` · ${activeDatum.secondaryText}` : ''}
          </span>
        ) : (
          <span>
            {onSelectBar ? 'Select any bar to inspect period details.' : `${yAxisLabel} (${unit})`}
          </span>
        )}
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#193C31]" />
            <span>Standard period</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#648575] border border-[#193C31]" />
            <span>Worth investigating</span>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label={ariaLabel}
          className="w-full h-auto min-w-[320px] select-none"
        >
          {/* Y-axis label */}
          <text
            x={16}
            y={padTop + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${padTop + plotHeight / 2})`}
            className="fill-[#586B60] text-[11px]"
          >
            {yAxisLabel} ({unit})
          </text>

          {/* Horizontal gridlines and Y ticks */}
          {ticks.map((tick, idx) => {
            const y = padTop + plotHeight - (tick / yMax) * plotHeight;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke={idx === 0 ? '#9AA89D' : '#D8DED3'}
                  strokeWidth={idx === 0 ? 1.2 : 0.8}
                  strokeDasharray={idx === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#586B60] text-[11px] tabular-nums"
                >
                  {formatAxisTick(tick, valueDecimals)}
                </text>
              </g>
            );
          })}

          {/* Left Y-axis spine */}
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + plotHeight}
            stroke="#9AA89D"
            strokeWidth={1.2}
          />

          {/* Optional baseline reference line (e.g. historical median) */}
          {referenceLineValue !== null &&
            Number.isFinite(referenceLineValue) &&
            referenceLineValue > 0 &&
            referenceLineValue <= yMax && (
              <g>
                <line
                  x1={padLeft}
                  y1={padTop + plotHeight - (referenceLineValue / yMax) * plotHeight}
                  x2={svgWidth - padRight}
                  y2={padTop + plotHeight - (referenceLineValue / yMax) * plotHeight}
                  stroke="#648575"
                  strokeWidth={1.25}
                  strokeDasharray="5 4"
                />
                {referenceLineLabel && (
                  <text
                    x={svgWidth - padRight}
                    y={padTop + plotHeight - (referenceLineValue / yMax) * plotHeight - 5}
                    textAnchor="end"
                    className="fill-[#193C31] text-[10px] font-medium"
                  >
                    {referenceLineLabel}
                  </text>
                )}
              </g>
            )}

          {/* Bars */}
          {data.map((datum, idx) => {
            const ratio = yMax > 0 ? Math.max(0, datum.value) / yMax : 0;
            const rawHeight = ratio * plotHeight;
            const barHeight = datum.value > 0 ? Math.max(3, rawHeight) : 1;
            const x = padLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
            const y = padTop + plotHeight - barHeight;

            const isFlagged =
              datum.classification === 'higher_than_expected' ||
              datum.classification === 'lower_than_expected';
            const isHovered = hoveredId === datum.id;
            const isSelected = Boolean(datum.isSelected);

            const fill = isFlagged
              ? '#648575'
              : isHovered || isSelected
                ? '#222925'
                : '#193C31';

            const showEveryNthLabel = data.length > 14 ? 2 : 1;
            const renderXLabel = idx % showEveryNthLabel === 0 || idx === data.length - 1;

            return (
              <g
                key={datum.id}
                role={onSelectBar ? 'button' : undefined}
                tabIndex={onSelectBar ? 0 : undefined}
                aria-label={`${datum.fullLabel}: ${formatAxisTick(datum.value, valueDecimals)} ${unit}${isFlagged ? ', flagged for investigation' : ''}`}
                onClick={onSelectBar ? () => onSelectBar(datum.id) : undefined}
                onKeyDown={
                  onSelectBar
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectBar(datum.id);
                        }
                      }
                    : undefined
                }
                onMouseEnter={() => setHoveredId(datum.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(datum.id)}
                onBlur={() => setHoveredId(null)}
                className={onSelectBar ? 'cursor-pointer outline-none' : undefined}
              >
                {/* Invisible hit region for easier pointer interaction */}
                <rect
                  x={padLeft + idx * slotWidth}
                  y={padTop}
                  width={slotWidth}
                  height={plotHeight + 24}
                  fill="transparent"
                />

                {/* Active selection background band */}
                {(isSelected || isHovered) && (
                  <rect
                    x={x - 4}
                    y={padTop}
                    width={barWidth + 8}
                    height={plotHeight}
                    rx={4}
                    fill="#E2EBD6"
                    opacity={0.45}
                  />
                )}

                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  fill={fill}
                  stroke={isFlagged || isSelected ? '#193C31' : 'none'}
                  strokeWidth={isFlagged || isSelected ? 1.5 : 0}
                />

                {showValueAboveBar && (
                  <text
                    x={x + barWidth / 2}
                    y={Math.max(padTop - 8, y - 6)}
                    textAnchor="middle"
                    className={`text-[11px] tabular-nums ${
                      isFlagged || isSelected
                        ? 'fill-[#193C31] font-semibold'
                        : 'fill-[#222925] font-medium'
                    }`}
                  >
                    {formatAxisTick(datum.value, valueDecimals)}
                  </text>
                )}

                {renderXLabel && (
                  <text
                    x={x + barWidth / 2}
                    y={padTop + plotHeight + 18}
                    textAnchor="middle"
                    className={`text-[11px] ${
                      isFlagged || isSelected
                        ? 'fill-[#193C31] font-semibold'
                        : 'fill-[#586B60]'
                    }`}
                  >
                    {datum.shortLabel}
                  </text>
                )}
              </g>
            );
          })}

          {/* X-axis label */}
          <text
            x={padLeft + plotWidth / 2}
            y={svgHeight - 8}
            textAnchor="middle"
            className="fill-[#586B60] text-[11px]"
          >
            {xAxisLabel}
          </text>
        </svg>
      </div>
    </div>
  );
};
