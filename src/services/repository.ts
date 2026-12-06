import { createIllustrativeEmissionFactor } from '../engine/carbon';
import {
  createIllustrativeFlatTariff,
  ILLUSTRATIVE_PROGRESSIVE_SLABS,
} from '../engine/tariff';
import { supabase } from '../lib/supabase';
import type {
  AnomalyEvaluation,
  AnomalyReviewRecord,
  AnomalyReviewStatus,
  EmissionFactor,
  MemberRole,
  Site,
  SiteProfile,
  TariffConfig,
  TariffSlab,
  UsageRecord,
  UsageRecordInput,
  WorkspaceBundle,
  WorkspaceMode,
} from '../types/energy';

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to save data.'
    );
  }
  return supabase;
}

export function formatSupabaseError(error: unknown, fallback = 'Database request failed.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (typeof error === 'object') {
    const e = error as { code?: string; message?: string; details?: string };
    if (e.code === '23505') {
      return 'A record with these exact billing-period dates already exists in this workspace.';
    }
    if (e.code === '42501') {
      return 'You do not have permission to perform this action in this workspace.';
    }
    if (e.code === '23514') {
      return 'One or more values failed database validation checks. Review your inputs.';
    }
    if (e.message) {
      if (e.message.toLowerCase().includes('failed to fetch')) {
        return 'Network error: unable to reach Supabase. Your entered values have been preserved.';
      }
      return e.message;
    }
  }
  return fallback;
}

interface RawSiteRow {
  id: string;
  owner_id: string;
  name: string;
  site_type: WorkspaceMode;
  currency_code: string;
  default_rate_per_kwh: number | string;
  created_at: string;
  updated_at: string;
}

interface RawSiteMemberJoin {
  role: MemberRole;
  sites: RawSiteRow | RawSiteRow[] | null;
}

interface RawUsageRow {
  id: string;
  site_id: string;
  period_start: string;
  period_end: string;
  consumption_kwh: number | string;
  actual_cost_inr: number | string | null;
  source: 'manual' | 'csv_import' | 'onboarding';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapUsageRow(row: RawUsageRow): UsageRecord {
  return {
    id: row.id,
    siteId: row.site_id,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    consumptionKwh: Number(row.consumption_kwh),
    actualCostInr: row.actual_cost_inr === null ? null : Number(row.actual_cost_inr),
    source: row.source,
    notes: row.notes,
    isSynthetic: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchUserSites(): Promise<Site[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('site_members')
    .select(
      'role, sites ( id, owner_id, name, site_type, currency_code, default_rate_per_kwh, created_at, updated_at )'
    )
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not load your workspaces.'));
  }

  const rows = (data ?? []) as unknown as RawSiteMemberJoin[];
  const sites: Site[] = [];
  for (const row of rows) {
    const rawSite = Array.isArray(row.sites) ? row.sites[0] : row.sites;
    if (!rawSite) continue;
    sites.push({
      id: rawSite.id,
      ownerId: rawSite.owner_id,
      name: rawSite.name,
      siteType: rawSite.site_type,
      currencyCode: rawSite.currency_code,
      defaultRatePerKwh: Number(rawSite.default_rate_per_kwh),
      role: row.role,
      createdAt: rawSite.created_at,
      updatedAt: rawSite.updated_at,
    });
  }
  return sites;
}

export async function fetchWorkspaceBundle(site: Site): Promise<WorkspaceBundle> {
  const client = requireClient();

  const [profileRes, recordsRes, tariffRes, efRes, anomaliesRes, eventsRes] = await Promise.all([
    client.from('site_profiles').select('*').eq('site_id', site.id).maybeSingle(),
    client
      .from('usage_records')
      .select('*')
      .eq('site_id', site.id)
      .order('period_start', { ascending: true }),
    client
      .from('tariffs')
      .select('*, tariff_slabs ( id, slab_order, min_kwh, max_kwh, rate_per_kwh )')
      .eq('site_id', site.id)
      .eq('is_active', true)
      .maybeSingle(),
    client
      .from('emission_factors')
      .select('*')
      .eq('site_id', site.id)
      .eq('is_active', true)
      .maybeSingle(),
    client.from('anomalies').select('*').eq('site_id', site.id),
    client
      .from('calendar_events')
      .select('*')
      .eq('site_id', site.id)
      .order('start_date', { ascending: false }),
  ]);

  if (recordsRes.error) {
    throw new Error(formatSupabaseError(recordsRes.error, 'Could not load electricity records.'));
  }
  if (tariffRes.error) {
    throw new Error(formatSupabaseError(tariffRes.error, 'Could not load tariff configuration.'));
  }
  if (efRes.error) {
    throw new Error(formatSupabaseError(efRes.error, 'Could not load emission factor settings.'));
  }

  const profile: SiteProfile = profileRes.data
    ? {
        id: profileRes.data.id,
        siteId: profileRes.data.site_id,
        operatingDaysPerWeek: profileRes.data.operating_days_per_week,
        scheduleNotes: profileRes.data.schedule_notes,
        holidayNotes: profileRes.data.holiday_notes,
        updatedAt: profileRes.data.updated_at,
      }
    : {
        id: '',
        siteId: site.id,
        operatingDaysPerWeek: site.siteType === 'school' ? 5 : 7,
        scheduleNotes: null,
        holidayNotes: null,
        updatedAt: site.updatedAt,
      };

  const records = ((recordsRes.data ?? []) as RawUsageRow[]).map(mapUsageRow);

  let tariff: TariffConfig = createIllustrativeFlatTariff(site.id, site.defaultRatePerKwh, 0);
  if (tariffRes.data) {
    const rawSlabs = Array.isArray(tariffRes.data.tariff_slabs)
      ? (tariffRes.data.tariff_slabs as Array<{
          id: string;
          slab_order: number;
          min_kwh: number | string;
          max_kwh: number | string | null;
          rate_per_kwh: number | string;
        }>)
      : [];

    const mappedSlabs: TariffSlab[] =
      rawSlabs.length > 0
        ? rawSlabs
            .map((s) => ({
              id: s.id,
              slabOrder: Number(s.slab_order),
              minKwh: Number(s.min_kwh),
              maxKwh: s.max_kwh === null ? null : Number(s.max_kwh),
              ratePerKwh: Number(s.rate_per_kwh),
            }))
            .sort((a, b) => a.slabOrder - b.slabOrder)
        : ILLUSTRATIVE_PROGRESSIVE_SLABS.map((s) => ({ ...s }));

    tariff = {
      id: tariffRes.data.id,
      siteId: tariffRes.data.site_id,
      name: tariffRes.data.name,
      tariffType: tariffRes.data.tariff_type,
      flatRatePerKwh: Number(tariffRes.data.flat_rate_per_kwh),
      fixedChargeInr: Number(tariffRes.data.fixed_charge_inr),
      isActive: Boolean(tariffRes.data.is_active),
      isIllustrative: Boolean(tariffRes.data.is_illustrative),
      notes: tariffRes.data.notes,
      slabs: mappedSlabs,
      updatedAt: tariffRes.data.updated_at,
    };
  }

  let emissionFactor: EmissionFactor = createIllustrativeEmissionFactor(site.id);
  if (efRes.data) {
    emissionFactor = {
      id: efRes.data.id,
      siteId: efRes.data.site_id,
      valueKgCo2ePerKwh: Number(efRes.data.value_kg_co2e_per_kwh),
      unit: efRes.data.unit,
      region: efRes.data.region,
      referenceYear: Number(efRes.data.reference_year),
      sourceName: efRes.data.source_name,
      sourceUrl: efRes.data.source_url,
      provenanceStatus: efRes.data.provenance_status,
      isActive: Boolean(efRes.data.is_active),
      updatedAt: efRes.data.updated_at,
    };
  }

  const anomalyReviews: Record<string, AnomalyReviewRecord> = {};
  for (const row of anomaliesRes.data ?? []) {
    anomalyReviews[row.usage_record_id] = {
      id: row.id,
      siteId: row.site_id,
      usageRecordId: row.usage_record_id,
      status: row.status,
      userNote: row.user_note,
      updatedAt: row.updated_at,
    };
  }

  const calendarEvents = (eventsRes.data ?? []).map((ev) => ({
    id: ev.id as string,
    siteId: ev.site_id as string,
    title: ev.title as string,
    eventType: ev.event_type as
      | 'holiday'
      | 'exam'
      | 'vacation'
      | 'weather'
      | 'schedule_change'
      | 'other',
    startDate: ev.start_date as string,
    endDate: ev.end_date as string,
    notes: (ev.notes as string | null) ?? null,
  }));

  return {
    site,
    profile,
    records,
    tariff,
    emissionFactor,
    calendarEvents,
    anomalyReviews,
    isSyntheticDemo: false,
  };
}

export async function createSiteViaRpc(params: {
  name: string;
  siteType: WorkspaceMode;
  defaultRatePerKwh: number;
  operatingDaysPerWeek: number | null;
  scheduleNotes: string | null;
  holidayNotes: string | null;
  initialRecord?: UsageRecordInput | null;
}): Promise<string> {
  const client = requireClient();
  const { data: siteId, error } = await client.rpc('create_site_with_owner', {
    p_name: params.name.trim(),
    p_site_type: params.siteType,
    p_default_rate_per_kwh: params.defaultRatePerKwh,
    p_operating_days_per_week: params.operatingDaysPerWeek,
    p_schedule_notes: params.scheduleNotes,
    p_holiday_notes: params.holidayNotes,
  });

  if (error || !siteId) {
    throw new Error(formatSupabaseError(error, 'Could not create workspace.'));
  }

  if (params.initialRecord) {
    await insertUsageRecord(String(siteId), {
      ...params.initialRecord,
      source: 'onboarding',
    });
  }

  return String(siteId);
}

export async function insertUsageRecord(
  siteId: string,
  input: UsageRecordInput,
  userId?: string
): Promise<UsageRecord> {
  const client = requireClient();
  const { data, error } = await client
    .from('usage_records')
    .insert({
      site_id: siteId,
      period_start: input.periodStart,
      period_end: input.periodEnd,
      consumption_kwh: input.consumptionKwh,
      actual_cost_inr: input.actualCostInr,
      source: input.source ?? 'manual',
      notes: input.notes,
      created_by: userId ?? null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Could not save electricity record.'));
  }
  return mapUsageRow(data as RawUsageRow);
}

export async function insertUsageRecordsBatch(
  siteId: string,
  inputs: UsageRecordInput[],
  userId?: string
): Promise<UsageRecord[]> {
  if (inputs.length === 0) return [];
  const client = requireClient();
  const payload = inputs.map((input) => ({
    site_id: siteId,
    period_start: input.periodStart,
    period_end: input.periodEnd,
    consumption_kwh: input.consumptionKwh,
    actual_cost_inr: input.actualCostInr,
    source: input.source ?? 'csv_import',
    notes: input.notes,
    created_by: userId ?? null,
  }));

  const { data, error } = await client.from('usage_records').insert(payload).select('*');

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Could not import electricity records.'));
  }
  return (data as RawUsageRow[]).map(mapUsageRow);
}

export async function updateUsageRecord(
  siteId: string,
  recordId: string,
  input: UsageRecordInput
): Promise<UsageRecord> {
  const client = requireClient();
  const { data, error } = await client
    .from('usage_records')
    .update({
      period_start: input.periodStart,
      period_end: input.periodEnd,
      consumption_kwh: input.consumptionKwh,
      actual_cost_inr: input.actualCostInr,
      notes: input.notes,
    })
    .eq('id', recordId)
    .eq('site_id', siteId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Could not update electricity record.'));
  }
  return mapUsageRow(data as RawUsageRow);
}

export async function deleteUsageRecord(siteId: string, recordId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('usage_records')
    .delete()
    .eq('id', recordId)
    .eq('site_id', siteId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not delete electricity record.'));
  }
}

export async function updateWorkspaceSettings(params: {
  siteId: string;
  name: string;
  siteType: WorkspaceMode;
  defaultRatePerKwh: number;
  operatingDaysPerWeek: number | null;
  scheduleNotes: string | null;
  holidayNotes: string | null;
}): Promise<void> {
  const client = requireClient();

  const siteRes = await client
    .from('sites')
    .update({
      name: params.name.trim(),
      site_type: params.siteType,
      default_rate_per_kwh: params.defaultRatePerKwh,
    })
    .eq('id', params.siteId);

  if (siteRes.error) {
    throw new Error(formatSupabaseError(siteRes.error, 'Could not update workspace settings.'));
  }

  const profileRes = await client.from('site_profiles').upsert(
    {
      site_id: params.siteId,
      operating_days_per_week: params.operatingDaysPerWeek,
      schedule_notes: params.scheduleNotes,
      holiday_notes: params.holidayNotes,
    },
    { onConflict: 'site_id' }
  );

  if (profileRes.error) {
    throw new Error(formatSupabaseError(profileRes.error, 'Could not save schedule profile.'));
  }
}

export async function saveTariffConfig(
  siteId: string,
  existingTariffId: string | null,
  input: Omit<TariffConfig, 'id' | 'siteId' | 'isActive' | 'updatedAt'>
): Promise<TariffConfig> {
  const client = requireClient();
  const isRealUuid = Boolean(
    existingTariffId && !existingTariffId.startsWith('illustrative-')
  );

  let tariffId: string;
  let updatedAt: string;

  if (isRealUuid && existingTariffId) {
    const { data, error } = await client
      .from('tariffs')
      .update({
        name: input.name.trim(),
        tariff_type: input.tariffType,
        flat_rate_per_kwh: input.flatRatePerKwh,
        fixed_charge_inr: input.fixedChargeInr,
        is_illustrative: input.isIllustrative,
        notes: input.notes,
      })
      .eq('id', existingTariffId)
      .eq('site_id', siteId)
      .select('id, updated_at')
      .single();

    if (error || !data) {
      throw new Error(formatSupabaseError(error, 'Could not save tariff configuration.'));
    }
    tariffId = data.id;
    updatedAt = data.updated_at;
  } else {
    const { data, error } = await client
      .from('tariffs')
      .insert({
        site_id: siteId,
        name: input.name.trim(),
        tariff_type: input.tariffType,
        flat_rate_per_kwh: input.flatRatePerKwh,
        fixed_charge_inr: input.fixedChargeInr,
        is_active: true,
        is_illustrative: input.isIllustrative,
        notes: input.notes,
      })
      .select('id, updated_at')
      .single();

    if (error || !data) {
      throw new Error(formatSupabaseError(error, 'Could not create tariff configuration.'));
    }
    tariffId = data.id;
    updatedAt = data.updated_at;
  }

  // Replace slabs atomically-by-tariff when progressive slabs are provided
  const delRes = await client.from('tariff_slabs').delete().eq('tariff_id', tariffId);
  if (delRes.error) {
    throw new Error(formatSupabaseError(delRes.error, 'Could not update tariff slabs.'));
  }

  let savedSlabs: TariffSlab[] = input.slabs;
  if (input.slabs.length > 0) {
    const { data: slabData, error: slabError } = await client
      .from('tariff_slabs')
      .insert(
        input.slabs.map((slab, idx) => ({
          tariff_id: tariffId,
          slab_order: idx,
          min_kwh: slab.minKwh,
          max_kwh: slab.maxKwh,
          rate_per_kwh: slab.ratePerKwh,
        }))
      )
      .select('id, slab_order, min_kwh, max_kwh, rate_per_kwh');

    if (slabError) {
      throw new Error(formatSupabaseError(slabError, 'Could not save progressive slabs.'));
    }
    savedSlabs = (slabData ?? [])
      .map((s) => ({
        id: s.id as string,
        slabOrder: Number(s.slab_order),
        minKwh: Number(s.min_kwh),
        maxKwh: s.max_kwh === null ? null : Number(s.max_kwh),
        ratePerKwh: Number(s.rate_per_kwh),
      }))
      .sort((a, b) => a.slabOrder - b.slabOrder);
  }

  return {
    id: tariffId,
    siteId,
    name: input.name.trim(),
    tariffType: input.tariffType,
    flatRatePerKwh: input.flatRatePerKwh,
    fixedChargeInr: input.fixedChargeInr,
    isActive: true,
    isIllustrative: input.isIllustrative,
    notes: input.notes,
    slabs: savedSlabs,
    updatedAt,
  };
}

export async function saveEmissionFactorConfig(
  siteId: string,
  existingFactorId: string | null,
  input: Omit<EmissionFactor, 'id' | 'siteId' | 'isActive' | 'updatedAt'>
): Promise<EmissionFactor> {
  const client = requireClient();
  const isRealUuid = Boolean(
    existingFactorId && !existingFactorId.startsWith('illustrative-')
  );

  const payload = {
    value_kg_co2e_per_kwh: input.valueKgCo2ePerKwh,
    unit: input.unit.trim(),
    region: input.region.trim(),
    reference_year: input.referenceYear,
    source_name: input.sourceName.trim(),
    source_url: input.sourceUrl,
    provenance_status: input.provenanceStatus,
  };

  if (isRealUuid && existingFactorId) {
    const { data, error } = await client
      .from('emission_factors')
      .update(payload)
      .eq('id', existingFactorId)
      .eq('site_id', siteId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(formatSupabaseError(error, 'Could not save emission factor.'));
    }
    return {
      id: data.id,
      siteId: data.site_id,
      valueKgCo2ePerKwh: Number(data.value_kg_co2e_per_kwh),
      unit: data.unit,
      region: data.region,
      referenceYear: Number(data.reference_year),
      sourceName: data.source_name,
      sourceUrl: data.source_url,
      provenanceStatus: data.provenance_status,
      isActive: Boolean(data.is_active),
      updatedAt: data.updated_at,
    };
  }

  const { data, error } = await client
    .from('emission_factors')
    .insert({ ...payload, site_id: siteId, is_active: true })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Could not create emission factor.'));
  }
  return {
    id: data.id,
    siteId: data.site_id,
    valueKgCo2ePerKwh: Number(data.value_kg_co2e_per_kwh),
    unit: data.unit,
    region: data.region,
    referenceYear: Number(data.reference_year),
    sourceName: data.source_name,
    sourceUrl: data.source_url,
    provenanceStatus: data.provenance_status,
    isActive: Boolean(data.is_active),
    updatedAt: data.updated_at,
  };
}

export async function upsertAnomalyReview(
  siteId: string,
  evaluation: AnomalyEvaluation,
  status: AnomalyReviewStatus,
  userNote: string | null
): Promise<AnomalyReviewRecord> {
  const client = requireClient();
  const { data, error } = await client
    .from('anomalies')
    .upsert(
      {
        site_id: siteId,
        usage_record_id: evaluation.usageRecordId,
        classification: evaluation.classification,
        baseline_median_daily_kwh: evaluation.baselineMedianDailyKwh,
        baseline_mad_daily_kwh: evaluation.baselineMadDailyKwh,
        deviation_percent: evaluation.deviationPercent,
        modified_z_score: evaluation.modifiedZScore,
        comparable_count: evaluation.comparableCount,
        status,
        user_note: userNote,
      },
      { onConflict: 'usage_record_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Could not update investigation note.'));
  }

  return {
    id: data.id,
    siteId: data.site_id,
    usageRecordId: data.usage_record_id,
    status: data.status,
    userNote: data.user_note,
    updatedAt: data.updated_at,
  };
}
