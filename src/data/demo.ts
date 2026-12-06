import { createIllustrativeEmissionFactor } from '../engine/carbon';
import { createIllustrativeFlatTariff } from '../engine/tariff';
import type {
  ApplianceInput,
  DemoDataset,
  UsageRecord,
  WorkspaceBundle,
  WorkspaceMode,
} from '../types/energy';

export const ILLUSTRATIVE_RATE_INR = 7;

// ---------------------------------------------------------------------------
// Preserved P0 synthetic demo datasets (June–November, ₹7/kWh)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// P1A Synthetic In-Memory Preview Bundles (strictly isolated from real sites)
// Last 6 months match the exact P0 June–November kWh figures (2,263 / 1,365 kWh).
// March–May precede June so statistical median/MAD anomaly evaluation has at least
// 3 comparable prior periods by June and flags August authentically without peeking ahead.
// ---------------------------------------------------------------------------
const DEMO_EPOCH = '2026-12-01T00:00:00.000Z';

function buildSyntheticRecords(mode: WorkspaceMode, siteId: string): UsageRecord[] {
  const rows: Array<{
    id: string;
    start: string;
    end: string;
    kwh: number;
    actualCostInr: number | null;
    notes: string | null;
  }> =
    mode === 'school'
      ? [
          {
            id: 'demo-school-2026-03',
            start: '2026-03-01',
            end: '2026-03-31',
            kwh: 355,
            actualCostInr: 2520,
            notes: 'Synthetic baseline month — regular classes.',
          },
          {
            id: 'demo-school-2026-04',
            start: '2026-04-01',
            end: '2026-04-30',
            kwh: 370,
            actualCostInr: 2610,
            notes: 'Synthetic baseline month — warm afternoon periods.',
          },
          {
            id: 'demo-school-2026-05',
            start: '2026-05-01',
            end: '2026-05-31',
            kwh: 380,
            actualCostInr: null,
            notes: 'Synthetic baseline month — actual receipt omitted to show estimated bill.',
          },
          {
            id: 'demo-school-2026-06',
            start: '2026-06-01',
            end: '2026-06-30',
            kwh: 420,
            actualCostInr: 2940,
            notes: 'Synthetic sample record (June).',
          },
          {
            id: 'demo-school-2026-07',
            start: '2026-07-01',
            end: '2026-07-31',
            kwh: 365,
            actualCostInr: 2555,
            notes: 'Synthetic sample record (July).',
          },
          {
            id: 'demo-school-2026-08',
            start: '2026-08-01',
            end: '2026-08-31',
            kwh: 510,
            actualCostInr: 3680,
            notes: 'Higher humid-season usage in synthetic sample — examine schedule or cooling load.',
          },
          {
            id: 'demo-school-2026-09',
            start: '2026-09-01',
            end: '2026-09-30',
            kwh: 360,
            actualCostInr: null,
            notes: 'Synthetic sample record (September — estimated bill).',
          },
          {
            id: 'demo-school-2026-10',
            start: '2026-10-01',
            end: '2026-10-31',
            kwh: 320,
            actualCostInr: 2240,
            notes: 'Synthetic sample record (October).',
          },
          {
            id: 'demo-school-2026-11',
            start: '2026-11-01',
            end: '2026-11-30',
            kwh: 288,
            actualCostInr: null,
            notes: 'Synthetic sample record (November — estimated at ₹7/kWh).',
          },
        ]
      : [
          {
            id: 'demo-home-2026-03',
            start: '2026-03-01',
            end: '2026-03-31',
            kwh: 215,
            actualCostInr: 1525,
            notes: 'Synthetic baseline month — spring weather.',
          },
          {
            id: 'demo-home-2026-04',
            start: '2026-04-01',
            end: '2026-04-30',
            kwh: 218,
            actualCostInr: 1540,
            notes: 'Synthetic baseline month.',
          },
          {
            id: 'demo-home-2026-05',
            start: '2026-05-01',
            end: '2026-05-31',
            kwh: 222,
            actualCostInr: null,
            notes: 'Synthetic baseline month — estimated bill.',
          },
          {
            id: 'demo-home-2026-06',
            start: '2026-06-01',
            end: '2026-06-30',
            kwh: 245,
            actualCostInr: 1715,
            notes: 'Synthetic sample record (June).',
          },
          {
            id: 'demo-home-2026-07',
            start: '2026-07-01',
            end: '2026-07-31',
            kwh: 230,
            actualCostInr: 1610,
            notes: 'Synthetic sample record (July).',
          },
          {
            id: 'demo-home-2026-08',
            start: '2026-08-01',
            end: '2026-08-31',
            kwh: 295,
            actualCostInr: 2140,
            notes: 'Highest month in synthetic sample — review cooling and evening runtime.',
          },
          {
            id: 'demo-home-2026-09',
            start: '2026-09-01',
            end: '2026-09-30',
            kwh: 220,
            actualCostInr: null,
            notes: 'Synthetic sample record (September — estimated bill).',
          },
          {
            id: 'demo-home-2026-10',
            start: '2026-10-01',
            end: '2026-10-31',
            kwh: 195,
            actualCostInr: 1365,
            notes: 'Synthetic sample record (October).',
          },
          {
            id: 'demo-home-2026-11',
            start: '2026-11-01',
            end: '2026-11-30',
            kwh: 180,
            actualCostInr: null,
            notes: 'Synthetic sample record (November — estimated at ₹7/kWh).',
          },
        ];

  return rows.map((row) => ({
    id: row.id,
    siteId,
    periodStart: row.start,
    periodEnd: row.end,
    consumptionKwh: row.kwh,
    actualCostInr: row.actualCostInr,
    source: 'synthetic_demo',
    notes: row.notes,
    isSynthetic: true,
    createdAt: DEMO_EPOCH,
    updatedAt: DEMO_EPOCH,
  }));
}

export function createInitialDemoBundle(mode: WorkspaceMode): WorkspaceBundle {
  const siteId = `demo-${mode}-site`;
  const isSchool = mode === 'school';

  return {
    site: {
      id: siteId,
      ownerId: 'synthetic-demo',
      name: isSchool ? 'School demonstration' : 'Household demonstration',
      siteType: mode,
      currencyCode: 'INR',
      defaultRatePerKwh: ILLUSTRATIVE_RATE_INR,
      role: 'owner',
      createdAt: DEMO_EPOCH,
      updatedAt: DEMO_EPOCH,
    },
    profile: {
      id: `demo-${mode}-profile`,
      siteId,
      operatingDaysPerWeek: isSchool ? 5 : 7,
      scheduleNotes: isSchool
        ? 'Synthetic sample: 08:00–15:30 weekday classroom schedule (approx. 22 operating days/month).'
        : 'Synthetic sample: four-person residential schedule with higher evening occupancy.',
      holidayNotes: isSchool
        ? 'Sample school breaks not factored into raw bills; review holidays during anomaly checks.'
        : 'Weekend daytime occupancy may vary.',
      updatedAt: DEMO_EPOCH,
    },
    records: buildSyntheticRecords(mode, siteId),
    tariff: createIllustrativeFlatTariff(siteId, ILLUSTRATIVE_RATE_INR, 0),
    emissionFactor: createIllustrativeEmissionFactor(siteId),
    calendarEvents: [],
    anomalyReviews: {},
    isSyntheticDemo: true,
  };
}
