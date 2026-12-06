export type WorkspaceMode = 'school' | 'household';

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'onboarding'
  | 'overview'
  | 'analysis'
  | 'auditor'
  | 'settings';

export type AnalysisTab = 'history' | 'records' | 'investigations';

export type DateRangePreset = 'last_6' | 'last_12' | 'all' | 'custom';

export type MemberRole = 'owner' | 'admin' | 'member' | 'viewer';

export type RecordSource = 'manual' | 'csv_import' | 'onboarding' | 'synthetic_demo';

export type TariffType = 'flat' | 'progressive_slab';

export type ProvenanceStatus = 'illustrative' | 'sourced';

export type AnomalyClassification =
  | 'higher_than_expected'
  | 'lower_than_expected'
  | 'ordinary_variation'
  | 'insufficient_data';

export type AnomalyReviewStatus = 'open' | 'reviewed' | 'dismissed';

export type AnomalyMethod =
  | 'modified_z_mad'
  | 'zero_variance_fallback'
  | 'zero_baseline_fallback'
  | 'insufficient_history';

// ---------------------------------------------------------------------------
// Preserved P0 interfaces
// ---------------------------------------------------------------------------
export interface MonthlyConsumptionRecord {
  month: string;
  shortMonth: string;
  kwh: number;
  highlight?: boolean;
  note?: string;
}

export interface DemoDataset {
  mode: WorkspaceMode;
  label: string;
  subtitle: string;
  ratePerKwh: number;
  isSynthetic: true;
  records: MonthlyConsumptionRecord[];
}

export interface ApplianceInput {
  name: string;
  quantity: number;
  powerWatts: number;
  hoursPerDay: number;
  daysPerMonth: number;
  ratePerKwh: number;
  reductionHoursPerDay?: number;
}

export type ApplianceValidationErrors = Partial<Record<keyof ApplianceInput, string>>;

export interface ValidationResult {
  valid: boolean;
  errors: ApplianceValidationErrors;
}

export interface ConsumptionResult {
  baselineKwh: number;
  baselineCost: number;
  optimizedKwh: number;
  optimizedCost: number;
  savedKwh: number;
  savedCost: number;
  reductionPercent: number;
}

export interface SimulationEvaluation {
  valid: boolean;
  errors: ApplianceValidationErrors;
  result: ConsumptionResult;
}

// ---------------------------------------------------------------------------
// P1A Domain Entities (M03, M04, M05)
// ---------------------------------------------------------------------------
export interface Site {
  id: string;
  ownerId: string;
  name: string;
  siteType: WorkspaceMode;
  currencyCode: string;
  defaultRatePerKwh: number;
  role: MemberRole;
  createdAt: string;
  updatedAt: string;
}

export interface SiteProfile {
  id: string;
  siteId: string;
  operatingDaysPerWeek: number | null;
  scheduleNotes: string | null;
  holidayNotes: string | null;
  updatedAt: string;
}

export interface UsageRecord {
  id: string;
  siteId: string;
  periodStart: string; // ISO YYYY-MM-DD (inclusive)
  periodEnd: string; // ISO YYYY-MM-DD (inclusive)
  consumptionKwh: number;
  actualCostInr: number | null;
  source: RecordSource;
  notes: string | null;
  isSynthetic?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UsageRecordInput {
  periodStart: string;
  periodEnd: string;
  consumptionKwh: number;
  actualCostInr: number | null;
  source?: Exclude<RecordSource, 'synthetic_demo'>;
  notes: string | null;
}

export interface TariffSlab {
  id?: string;
  slabOrder: number;
  minKwh: number;
  maxKwh: number | null; // null = open-ended top slab
  ratePerKwh: number;
}

export interface TariffConfig {
  id: string;
  siteId: string;
  name: string;
  tariffType: TariffType;
  flatRatePerKwh: number;
  fixedChargeInr: number;
  isActive: boolean;
  isIllustrative: boolean;
  notes: string | null;
  slabs: TariffSlab[];
  updatedAt: string;
}

export interface SlabChargeBreakdown {
  slabOrder: number;
  minKwh: number;
  maxKwh: number | null;
  ratePerKwh: number;
  unitsKwh: number;
  chargeInr: number;
}

export interface CostBreakdown {
  tariffType: TariffType;
  consumptionKwh: number;
  energyChargeInr: number;
  fixedChargeInr: number;
  totalCostInr: number;
  effectiveRatePerKwh: number;
  isIllustrative: boolean;
  slabs: SlabChargeBreakdown[];
}

export interface ResolvedRecordBill {
  basis: 'actual' | 'estimated';
  amountInr: number;
  actualCostInr: number | null;
  estimatedCostInr: number;
  differenceInr: number | null;
  breakdown: CostBreakdown;
}

export interface EmissionFactor {
  id: string;
  siteId: string;
  valueKgCo2ePerKwh: number;
  unit: string;
  region: string;
  referenceYear: number;
  sourceName: string;
  sourceUrl: string | null;
  provenanceStatus: ProvenanceStatus;
  isActive: boolean;
  updatedAt: string;
}

export interface CarbonEstimate {
  consumptionKwh: number;
  emissionsKgCo2e: number;
  emissionsTonnesCo2e: number;
  factor: EmissionFactor;
}

export interface CalendarEvent {
  id: string;
  siteId: string;
  title: string;
  eventType: 'holiday' | 'exam' | 'vacation' | 'weather' | 'schedule_change' | 'other';
  startDate: string;
  endDate: string;
  notes: string | null;
}

export interface AnomalyReviewRecord {
  id: string;
  siteId: string;
  usageRecordId: string;
  status: AnomalyReviewStatus;
  userNote: string | null;
  updatedAt: string;
}

export interface PrecedingBaselinePoint {
  recordId: string;
  periodStart: string;
  periodEnd: string;
  days: number;
  consumptionKwh: number;
  averageDailyKwh: number;
}

export interface AnomalyEvaluation {
  usageRecordId: string;
  periodStart: string;
  periodEnd: string;
  days: number;
  consumptionKwh: number;
  averageDailyKwh: number;
  classification: AnomalyClassification;
  method: AnomalyMethod;
  baselineMedianDailyKwh: number | null;
  baselineMadDailyKwh: number | null;
  deviationPercent: number | null;
  modifiedZScore: number | null;
  comparableCount: number;
  excludedIncomparableCount: number;
  minHistoryRequired: number;
  precedingBaseline: PrecedingBaselinePoint[];
  summary: string;
  methodNote: string;
  reviewStatus: AnomalyReviewStatus;
  userNote: string | null;
}

export interface PeriodOverlapPair {
  firstId: string;
  secondId: string;
  firstStart: string;
  firstEnd: string;
  secondStart: string;
  secondEnd: string;
  isExactDuplicate: boolean;
}

export interface DatasetOverlapAudit {
  hasDuplicates: boolean;
  hasOverlaps: boolean;
  duplicatePairs: PeriodOverlapPair[];
  overlapPairs: PeriodOverlapPair[];
  affectedRecordIds: string[];
}

export type CsvRowStatus =
  | 'valid'
  | 'overlap_warning'
  | 'duplicate_existing'
  | 'duplicate_in_file'
  | 'invalid';

export interface CsvParsedRow {
  rowNumber: number; // 1-based line index including header (data starts at 2)
  raw: Record<string, string>;
  status: CsvRowStatus;
  errors: string[];
  warnings: string[];
  parsed: UsageRecordInput | null;
}

export interface CsvParseResult {
  valid: boolean;
  fatalError: string | null;
  headers: string[];
  totalDataRows: number;
  rows: CsvParsedRow[];
  counts: {
    valid: number;
    overlapWarning: number;
    duplicateExisting: number;
    duplicateInFile: number;
    invalid: number;
  };
}

export interface CsvImportSummary {
  insertedCount: number;
  skippedDuplicateCount: number;
  skippedOverlapCount: number;
  invalidCount: number;
  failedCount: number;
  errorMessage?: string;
}

export interface WorkspaceBundle {
  site: Site;
  profile: SiteProfile;
  records: UsageRecord[];
  tariff: TariffConfig;
  emissionFactor: EmissionFactor;
  calendarEvents: CalendarEvent[];
  anomalyReviews: Record<string, AnomalyReviewRecord>;
  isSyntheticDemo: boolean;
}

export interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  isUnsavedPreview?: boolean;
}
