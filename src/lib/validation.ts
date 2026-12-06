import { z } from 'zod';
import { isSafeHttpUrl } from '../engine/carbon';
import { validateBillingPeriod } from '../engine/normalization';
import { validateTariffSlabs } from '../engine/tariff';

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .email('Enter a valid email address.');

export const passwordAuthSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password cannot exceed 128 characters.'),
});

export const magicLinkSchema = z.object({
  email: emailSchema,
});

export const usageRecordFormSchema = z
  .object({
    periodStart: z.string().trim().min(1, 'Start date is required.'),
    periodEnd: z.string().trim().min(1, 'End date is required.'),
    consumptionKwh: z
      .number({ message: 'Enter a valid consumption number in kWh.' })
      .finite('Consumption must be a finite number.')
      .min(0, 'Consumption cannot be negative.')
      .max(100_000_000, 'Consumption exceeds supported limit.'),
    actualCostInr: z
      .number({ message: 'Actual bill must be a valid number.' })
      .finite('Actual bill must be a finite number.')
      .min(0, 'Actual bill cannot be negative.')
      .max(1_000_000_000, 'Actual bill exceeds supported limit.')
      .nullable(),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes cannot exceed 500 characters.')
      .transform((val) => (val === '' ? null : val))
      .nullable(),
  })
  .superRefine((data, ctx) => {
    const check = validateBillingPeriod(data.periodStart, data.periodEnd);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [check.error?.toLowerCase().includes('start date') ? 'periodStart' : 'periodEnd'],
        message: check.error ?? 'Invalid billing period.',
      });
    }
  });

export const workspaceSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a workspace name.')
    .max(120, 'Workspace name cannot exceed 120 characters.'),
  siteType: z.enum(['school', 'household']),
  defaultRatePerKwh: z
    .number({ message: 'Enter a valid default electricity rate.' })
    .finite('Rate must be a finite number.')
    .min(0, 'Rate must be ₹0/kWh or greater.')
    .max(10_000, 'Rate exceeds supported limit.'),
  operatingDaysPerWeek: z
    .number()
    .int('Operating days must be a whole number.')
    .min(1, 'Operating days must be between 1 and 7.')
    .max(7, 'Operating days must be between 1 and 7.')
    .nullable(),
  scheduleNotes: z
    .string()
    .trim()
    .max(500, 'Schedule notes cannot exceed 500 characters.')
    .nullable(),
  holidayNotes: z
    .string()
    .trim()
    .max(500, 'Holiday/occupancy notes cannot exceed 500 characters.')
    .nullable(),
});

export const tariffSlabSchema = z.object({
  slabOrder: z.number().int().min(0),
  minKwh: z.number().finite().min(0, 'Minimum kWh must be 0 or greater.'),
  maxKwh: z.number().finite().positive('Upper limit must be greater than 0.').nullable(),
  ratePerKwh: z
    .number({ message: 'Enter a valid rate.' })
    .finite()
    .min(0, 'Rate must be ₹0/kWh or greater.')
    .max(10_000, 'Rate exceeds supported limit.'),
});

export const tariffSettingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter a tariff name.')
      .max(120, 'Tariff name cannot exceed 120 characters.'),
    tariffType: z.enum(['flat', 'progressive_slab']),
    flatRatePerKwh: z
      .number({ message: 'Enter a valid flat rate.' })
      .finite()
      .min(0, 'Flat rate must be ₹0/kWh or greater.')
      .max(10_000, 'Flat rate exceeds supported limit.'),
    fixedChargeInr: z
      .number({ message: 'Enter a valid fixed charge.' })
      .finite()
      .min(0, 'Fixed charge cannot be negative.')
      .max(1_000_000, 'Fixed charge exceeds supported limit.'),
    isIllustrative: z.boolean(),
    notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters.').nullable(),
    slabs: z.array(tariffSlabSchema),
  })
  .superRefine((data, ctx) => {
    if (data.tariffType === 'progressive_slab') {
      const check = validateTariffSlabs(data.slabs);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['slabs'],
          message: check.error ?? 'Invalid progressive tariff slabs.',
        });
      }
    }
  });

export const emissionFactorSettingsSchema = z
  .object({
    valueKgCo2ePerKwh: z
      .number({ message: 'Enter a valid emission factor.' })
      .finite()
      .min(0, 'Emission factor cannot be negative.')
      .max(10, 'Emission factor cannot exceed 10 kg CO₂e/kWh.'),
    unit: z.string().trim().min(1, 'Unit is required.').max(40, 'Unit is too long.'),
    region: z.string().trim().min(1, 'Region is required.').max(120, 'Region is too long.'),
    referenceYear: z
      .number({ message: 'Enter a valid reference year.' })
      .int('Reference year must be a whole number.')
      .min(1990, 'Year must be 1990 or later.')
      .max(2100, 'Year must be 2100 or earlier.'),
    sourceName: z
      .string()
      .trim()
      .min(1, 'Source description is required.')
      .max(200, 'Source description cannot exceed 200 characters.'),
    sourceUrl: z
      .string()
      .trim()
      .max(500, 'URL is too long.')
      .refine((v) => isSafeHttpUrl(v), {
        message: 'Source URL must begin with https:// or http://.',
      })
      .transform((v) => (v === '' ? null : v))
      .nullable(),
    provenanceStatus: z.enum(['illustrative', 'sourced']),
  })
  .superRefine((data, ctx) => {
    if (
      data.provenanceStatus === 'sourced' &&
      data.sourceName.toLowerCase().includes('illustrative example')
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourceName'],
        message: 'Provide the verified source name before marking this factor as sourced.',
      });
    }
  });

export const onboardingWorkspaceSchema = z.object({
  siteType: z.enum(['school', 'household']),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name for your workspace.')
    .max(120, 'Workspace name cannot exceed 120 characters.'),
  defaultRatePerKwh: z
    .number({ message: 'Enter a valid electricity rate.' })
    .finite()
    .min(0, 'Rate must be ₹0/kWh or greater.')
    .max(10_000, 'Rate exceeds supported limit.'),
  operatingDaysPerWeek: z.number().int().min(1).max(7).nullable(),
  scheduleNotes: z.string().trim().max(500).nullable(),
  holidayNotes: z.string().trim().max(500).nullable(),
});
