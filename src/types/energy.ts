export type WorkspaceMode = 'school' | 'household';

export type AppRoute = 'landing' | 'overview' | 'auditor';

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
