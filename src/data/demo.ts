import type { ApplianceInput, DemoDataset, WorkspaceMode } from '../types/energy';

export const ILLUSTRATIVE_RATE_INR = 7;

export const SCHOOL_DEMO_DATASET: DemoDataset = {
  mode: 'school',
  label: 'School demonstration',
  subtitle: 'Sample six-month electricity profile for a mid-sized school wing',
  ratePerKwh: ILLUSTRATIVE_RATE_INR,
  isSynthetic: true,
  records: [
    { month: 'June', shortMonth: 'Jun', kwh: 420 },
    { month: 'July', shortMonth: 'Jul', kwh: 365 },
    {
      month: 'August',
      shortMonth: 'Aug',
      kwh: 510,
      highlight: true,
      note: 'August shows a noticeable rise compared to surrounding months—worth investigating schedule or cooling load changes, though not proof of waste on its own.',
    },
    { month: 'September', shortMonth: 'Sep', kwh: 360 },
    { month: 'October', shortMonth: 'Oct', kwh: 320 },
    { month: 'November', shortMonth: 'Nov', kwh: 288 },
  ],
};

export const HOUSEHOLD_DEMO_DATASET: DemoDataset = {
  mode: 'household',
  label: 'Household demonstration',
  subtitle: 'Sample six-month electricity profile for a four-person household',
  ratePerKwh: ILLUSTRATIVE_RATE_INR,
  isSynthetic: true,
  records: [
    { month: 'June', shortMonth: 'Jun', kwh: 245 },
    { month: 'July', shortMonth: 'Jul', kwh: 230 },
    {
      month: 'August',
      shortMonth: 'Aug',
      kwh: 295,
      highlight: true,
      note: 'August is the highest month in this sample—a useful period to review appliance runtime and cooling habits.',
    },
    { month: 'September', shortMonth: 'Sep', kwh: 220 },
    { month: 'October', shortMonth: 'Oct', kwh: 195 },
    { month: 'November', shortMonth: 'Nov', kwh: 180 },
  ],
};

export const DEMO_DATASETS: Record<WorkspaceMode, DemoDataset> = {
  school: SCHOOL_DEMO_DATASET,
  household: HOUSEHOLD_DEMO_DATASET,
};

export const DEFAULT_FAN_SIMULATION: ApplianceInput = {
  name: 'Classroom ceiling fans',
  quantity: 40,
  powerWatts: 60,
  hoursPerDay: 8,
  daysPerMonth: 22,
  ratePerKwh: ILLUSTRATIVE_RATE_INR,
  reductionHoursPerDay: 1.5,
};
