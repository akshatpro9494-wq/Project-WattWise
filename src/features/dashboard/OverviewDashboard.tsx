import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Info, Plus, Upload } from 'lucide-react';
import {
  EmptyStateCard,
  InlineNotice,
  WorkspaceLoadingSkeleton,
} from '../../components/StateFeedback';
import { UsageBarChart, type BarChartDatum } from '../../components/UsageBarChart';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getAnomalyClassificationLabel } from '../../engine/anomaly';
import { compareRecordsNormalized, summarizePeriodWindow } from '../../engine/comparison';
import { formatInr, formatKwh } from '../../engine/consumption';
import {
  calculateAverageDailyUsage,
  formatPeriodLabel,
  sortRecordsChronologically,
} from '../../engine/normalization';
import { resolveRecordBill } from '../../engine/tariff';
import type { AnalysisTab, AppRoute } from '../../types/energy';

interface OverviewDashboardProps {
  onNavigate: (route: AppRoute, options?: { tab?: AnalysisTab; investigationId?: string }) => void;
  onOpenAddRecord: () => void;
  onOpenCsvImport: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  onNavigate,
  onOpenAddRecord,
  onOpenCsvImport,
}) => {
  const {
    bundle,
    anomaliesByRecordId,
    overlapAudit,
    isDemoPreview,
    hasUnsavedPreviewChanges,
    workspaceLoading,
    workspaceError,
    refreshActiveWorkspace,
    canWrite,
  } = useWorkspace();

  const orderedAsc = useMemo(
    () => sortRecordsChronologically(bundle.records, 'asc'),
    [bundle.records]
  );

  // Latest six billing records for the six-month chart
  const sixMonthRecords = useMemo(() => orderedAsc.slice(-6), [orderedAsc]);

  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  useEffect(() => {
    if (orderedAsc.length === 0) {
      setSelectedRecordId(null);
      return;
    }
    if (!selectedRecordId || !orderedAsc.some((r) => r.id === selectedRecordId)) {
      setSelectedRecordId(orderedAsc[orderedAsc.length - 1].id);
    }
  }, [orderedAsc, selectedRecordId]);

  if (workspaceLoading) {
    return <WorkspaceLoadingSkeleton title="Loading energy overview…" />;
  }

  if (workspaceError && !isDemoPreview) {
    return (
      <InlineNotice
        tone="error"
        title="Could not load workspace overview"
        action={
          <button
            type="button"
            onClick={() => void refreshActiveWorkspace()}
            className="min-h-[44px] px-4 rounded-[8px] bg-[#FFFFFF] border border-[#DFB4B4] text-[#5C1A1A] text-xs font-medium hover:bg-[#FDF2F2]"
          >
            Retry
          </button>
        }
      >
        {workspaceError}
      </InlineNotice>
    );
  }

  // Empty-state experience for real (or cleared) workspaces — never invent fictional history
  if (orderedAsc.length === 0) {
    return (
      <div className="space-y-8">
        <div>
          <p className="text-xs font-medium text-[#586B60]">
            {isDemoPreview ? 'Synthetic demo preview · Unsaved' : 'Recorded workspace data'} ·{' '}
            {bundle.site.siteType === 'school' ? 'School workspace' : 'Household workspace'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#193C31] mt-2">
            {bundle.site.name}
          </h1>
          <p className="text-sm text-[#586B60] mt-1">
            No electricity records yet. Add bills manually or import a CSV to see your consumption
            and cost overview.
          </p>
        </div>

        <EmptyStateCard
          title="Add your first electricity record"
          description="WattWise builds charts, normalized daily comparisons, and statistical anomaly checks strictly from the records you enter—no smart meters or synthetic filler data."
          primaryAction={
            canWrite ? (
              <button
                type="button"
                onClick={onOpenAddRecord}
                className="min-h-[44px] px-5 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add first record</span>
              </button>
            ) : undefined
          }
          secondaryAction={
            canWrite ? (
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="min-h-[44px] px-5 rounded-[8px] bg-[#FFFFFF] border border-[#D8DED3] text-[#193C31] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#E2EBD6] transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Import CSV</span>
              </button>
            ) : undefined
          }
        />

        <section className="bg-[#E2EBD6] border border-[#D8DED3] rounded-[10px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#193C31]">
              Simulate practical savings in the Virtual auditor
            </h2>
            <p className="text-sm text-[#222925]">
              Available immediately—test how reducing unnecessary appliance runtime affects monthly
              electricity use.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('auditor')}
            className="min-h-[44px] px-5 py-3 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] transition-colors shrink-0 whitespace-nowrap"
          >
            <span>Open virtual auditor</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </div>
    );
  }

  const selectedRecord =
    orderedAsc.find((r) => r.id === selectedRecordId) ?? orderedAsc[orderedAsc.length - 1];
  const selectedIndex = orderedAsc.findIndex((r) => r.id === selectedRecord.id);
  const previousRecord = selectedIndex > 0 ? orderedAsc[selectedIndex - 1] : null;

  const selectedNorm = calculateAverageDailyUsage(
    selectedRecord.consumptionKwh,
    selectedRecord.periodStart,
    selectedRecord.periodEnd
  );
  const selectedBill = resolveRecordBill(selectedRecord, bundle.tariff);
  const comparison = previousRecord
    ? compareRecordsNormalized(selectedRecord, previousRecord)
    : null;

  const windowSummary = summarizePeriodWindow(sixMonthRecords, bundle.tariff);

  // Pick the most relevant investigation in the six-month window (prioritize flagged periods)
  const relevantInvestigation =
    [...sixMonthRecords]
      .reverse()
      .map((r) => anomaliesByRecordId[r.id])
      .find(
        (ev) =>
          ev &&
          (ev.classification === 'higher_than_expected' ||
            ev.classification === 'lower_than_expected')
      ) ?? anomaliesByRecordId[selectedRecord.id];

  const chartData: BarChartDatum[] = sixMonthRecords.map((record) => {
    const evalItem = anomaliesByRecordId[record.id];
    const norm = calculateAverageDailyUsage(
      record.consumptionKwh,
      record.periodStart,
      record.periodEnd
    );
    return {
      id: record.id,
      shortLabel: formatPeriodLabel(record.periodStart, record.periodEnd, 'short'),
      fullLabel: formatPeriodLabel(record.periodStart, record.periodEnd, 'long'),
      value: record.consumptionKwh,
      secondaryText: `${norm.averageDailyKwh.toFixed(1)} kWh/day · ${norm.days} days`,
      classification: evalItem?.classification,
      isSelected: record.id === selectedRecord.id,
      isOverlapping: overlapAudit.affectedRecordIds.includes(record.id),
    };
  });

  const windowSpanLabel =
    sixMonthRecords.length === 1
      ? formatPeriodLabel(sixMonthRecords[0].periodStart, sixMonthRecords[0].periodEnd, 'medium')
      : `${formatPeriodLabel(sixMonthRecords[0].periodStart, sixMonthRecords[0].periodEnd, 'medium')} – ${formatPeriodLabel(
          sixMonthRecords[sixMonthRecords.length - 1].periodStart,
          sixMonthRecords[sixMonthRecords.length - 1].periodEnd,
          'medium'
        )}`;

  const dataSourceLabel = isDemoPreview
    ? hasUnsavedPreviewChanges
      ? 'Synthetic demo data · Includes unsaved preview edits'
      : 'Synthetic demo data'
    : 'Recorded data';

  const tariffCaption =
    bundle.tariff.tariffType === 'flat'
      ? `₹${bundle.tariff.flatRatePerKwh}/kWh flat${
          bundle.tariff.fixedChargeInr > 0 ? ` + ${formatInr(bundle.tariff.fixedChargeInr, 0)} fixed` : ''
        }${bundle.tariff.isIllustrative ? ' (illustrative)' : ''}`
      : `${bundle.tariff.name} (progressive slabs${
          bundle.tariff.isIllustrative ? ', illustrative' : ''
        })`;

  return (
    <div className="space-y-8">
      {/* Header + period selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#586B60]">
            <span>{dataSourceLabel}</span>
            <span aria-hidden="true"> · </span>
            <span>{tariffCaption}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#193C31] tracking-tight">
            {bundle.site.name}
          </h1>
          <p className="text-sm text-[#586B60]">
            Manual electricity billing overview · No live meter or hardware required
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="overview-period-select" className="text-xs font-medium text-[#586B60]">
              Period
            </label>
            <select
              id="overview-period-select"
              value={selectedRecord.id}
              onChange={(e) => setSelectedRecordId(e.target.value)}
              className="min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] font-medium"
            >
              {[...orderedAsc].reverse().map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {formatPeriodLabel(rec.periodStart, rec.periodEnd, 'medium')}
                  {rec.isSynthetic ? ' (demo)' : ''}
                </option>
              ))}
            </select>
          </div>

          {canWrite && (
            <button
              type="button"
              onClick={onOpenAddRecord}
              className="min-h-[44px] px-4 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[#222925] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add record</span>
            </button>
          )}
        </div>
      </div>

      {windowSummary.hasOverlapsOrDuplicates && (
        <InlineNotice
          tone="warning"
          title="Overlapping billing periods in recent window"
          action={
            <button
              type="button"
              onClick={() => onNavigate('analysis', { tab: 'records' })}
              className="min-h-[40px] px-3 rounded-[8px] bg-[#FFFFFF] border border-[#C9B37E] text-xs font-medium text-[#3B2F12] whitespace-nowrap"
            >
              Review records
            </button>
          }
        >
          Multi-period totals are paused so overlapping electricity bills are not double-counted.
          Individual period figures remain accurate.
        </InlineNotice>
      )}

      {/* Strictly TWO primary numerical metrics per approved design */}
      <section
        aria-label="Key electricity metrics"
        className="grid grid-cols-1 sm:grid-cols-2 gap-6"
      >
        <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#586B60]">
            <span className="text-sm font-medium text-[#586B60]">Electricity consumed</span>
            <span>{selectedRecord.isSynthetic ? 'Synthetic demo' : 'Recorded data'}</span>
          </div>
          <p className="text-3xl sm:text-4xl font-semibold text-[#193C31] tabular-nums">
            {formatKwh(selectedRecord.consumptionKwh, selectedRecord.consumptionKwh % 1 === 0 ? 0 : 1)}
          </p>
          <p className="text-xs text-[#586B60] tabular-nums">
            {formatPeriodLabel(selectedRecord.periodStart, selectedRecord.periodEnd, 'long')} ·{' '}
            {selectedNorm.averageDailyKwh.toFixed(1)} kWh/day ({selectedNorm.days} days)
            {comparison?.dailyDeltaPercent !== null && comparison?.dailyDeltaPercent !== undefined
              ? ` · ${comparison.dailyDeltaPercent >= 0 ? '+' : ''}${comparison.dailyDeltaPercent.toFixed(1)}% daily vs prior`
              : ''}
          </p>
          {windowSummary.totalKwh !== null && sixMonthRecords.length > 1 && (
            <p className="text-xs text-[#586B60] tabular-nums">
              {sixMonthRecords.length}-period total: {formatKwh(windowSummary.totalKwh, 0)}
            </p>
          )}
        </div>

        <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#586B60]">
            <span className="text-sm font-medium text-[#586B60]">
              {selectedBill.basis === 'actual'
                ? 'Actual electricity bill'
                : 'Estimated electricity bill'}
            </span>
            <span>
              {selectedBill.basis === 'actual' ? 'Recorded data' : 'Estimated data'}
            </span>
          </div>
          <p className="text-3xl sm:text-4xl font-semibold text-[#193C31] tabular-nums">
            {formatInr(selectedBill.amountInr, selectedBill.amountInr % 1 === 0 ? 0 : 2)}
          </p>
          <p className="text-xs text-[#586B60] tabular-nums">
            {selectedBill.basis === 'actual'
              ? `User-entered bill · Tariff estimate: ${formatInr(selectedBill.estimatedCostInr, 0)}`
              : `Calculated from ${tariffCaption}`}
          </p>
          {windowSummary.combinedDisplayCostInr !== null && sixMonthRecords.length > 1 && (
            <p className="text-xs text-[#586B60] tabular-nums">
              {sixMonthRecords.length}-period total:{' '}
              {formatInr(windowSummary.combinedDisplayCostInr, 0)}
              {windowSummary.actualBillCount > 0 && windowSummary.estimatedOnlyCount > 0
                ? ' (actual + estimated)'
                : windowSummary.actualBillCount === 0
                  ? ' (estimated)'
                  : ' (actual)'}
            </p>
          )}
        </div>
      </section>

      {/* Six-month responsive SVG bar chart */}
      <section
        aria-label="Six-month consumption chart"
        className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#222925]">
              {sixMonthRecords.length >= 6
                ? `Six-month consumption (${windowSpanLabel})`
                : `Recent consumption (${windowSpanLabel})`}
            </h2>
            <p className="text-xs text-[#586B60] mt-0.5">
              Total electricity per billing period in kWh · Click any bar to inspect it above
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analysis', { tab: 'history' })}
            className="min-h-[40px] px-3 rounded-[8px] text-xs font-medium text-[#193C31] hover:bg-[#E2EBD6] inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap transition-colors"
          >
            <span>Open full analysis</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <UsageBarChart
          data={chartData}
          unit="kWh"
          yAxisLabel="Electricity consumed"
          xAxisLabel="Billing period"
          ariaLabel={`Bar chart showing electricity consumption across ${sixMonthRecords.length} recent billing periods in kWh`}
          valueDecimals={0}
          onSelectBar={(id) => setSelectedRecordId(id)}
        />

        {/* Relevant investigation summary (non-accusatory) */}
        {relevantInvestigation && (
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-4 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]">
            <div className="flex items-start gap-3">
              <Info className="w-4 h-4 text-[#193C31] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-[#222925] leading-relaxed space-y-0.5">
                <p>
                  <span className="font-semibold">
                    {formatPeriodLabel(
                      relevantInvestigation.periodStart,
                      relevantInvestigation.periodEnd,
                      'long'
                    )}{' '}
                    ({getAnomalyClassificationLabel(relevantInvestigation.classification)}):{' '}
                  </span>
                  {relevantInvestigation.summary}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onNavigate('analysis', {
                  tab: 'investigations',
                  investigationId: relevantInvestigation.usageRecordId,
                })
              }
              className="min-h-[40px] px-3.5 rounded-[8px] bg-[#FFFFFF] border border-[#D8DED3] text-[#193C31] text-xs font-medium hover:bg-[#E2EBD6] inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <span>Inspect details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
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
            Test how reducing unnecessary daily runtime affects electricity use and monthly bills
            (simulated outcomes).
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('auditor')}
          className="min-h-[44px] px-5 py-3 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] transition-colors shrink-0 whitespace-nowrap"
        >
          <span>Open virtual auditor</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
