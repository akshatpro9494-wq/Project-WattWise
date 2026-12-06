import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { createInitialDemoBundle } from '../data/demo';
import { analyzeUsageAnomalies } from '../engine/anomaly';
import { detectDatasetOverlaps, findDuplicateAndOverlappingRecords } from '../engine/normalization';
import {
  getOAuthCallbackUrl,
  isEmbeddedInIframe,
  isSupabaseConfigured,
  supabase,
  supabaseConfigStatus,
} from '../lib/supabase';
import {
  createSiteViaRpc,
  deleteUsageRecord,
  fetchUserSites,
  fetchWorkspaceBundle,
  formatSupabaseError,
  insertUsageRecord,
  insertUsageRecordsBatch,
  saveEmissionFactorConfig,
  saveTariffConfig,
  updateUsageRecord,
  updateWorkspaceSettings,
  upsertAnomalyReview,
} from '../services/repository';
import type {
  ActionResult,
  AnomalyEvaluation,
  AnomalyReviewStatus,
  DatasetOverlapAudit,
  EmissionFactor,
  Site,
  TariffConfig,
  UsageRecord,
  UsageRecordInput,
  WorkspaceBundle,
  WorkspaceMode,
} from '../types/energy';

interface WorkspaceContextValue {
  // Supabase config & auth state
  supabaseConfigured: boolean;
  missingEnvVars: string[];
  configInvalidReason: string | null;
  oauthCallbackUrl: string;
  embeddedInIframe: boolean;
  session: Session | null;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;

  // Session mode (real Supabase workspace vs synthetic in-memory preview)
  isDemoPreview: boolean;
  demoMode: WorkspaceMode;
  hasUnsavedPreviewChanges: boolean;
  switchToDemoMode: (mode: WorkspaceMode) => void;
  resetDemoPreview: () => void;
  useRealWorkspaceMode: () => void;

  // Real workspaces list & loading/error states
  sites: Site[];
  activeSiteId: string | null;
  needsOnboarding: boolean;
  workspaceLoading: boolean;
  workspaceError: string | null;
  refreshActiveWorkspace: () => Promise<void>;
  selectSite: (siteId: string) => Promise<void>;

  // Active workspace data + deterministic derived analyses
  bundle: WorkspaceBundle;
  anomalies: AnomalyEvaluation[];
  anomaliesByRecordId: Record<string, AnomalyEvaluation>;
  overlapAudit: DatasetOverlapAudit;
  canWrite: boolean;
  canManageSettings: boolean;

  // Auth actions
  signInWithGoogle: () => Promise<ActionResult<{ externalUrl?: string }>>;
  signInWithPassword: (email: string, password: string) => Promise<ActionResult>;
  signUpWithPassword: (
    email: string,
    password: string
  ) => Promise<ActionResult<{ requiresEmailConfirmation: boolean }>>;
  sendMagicLink: (email: string) => Promise<ActionResult>;
  signOut: () => Promise<ActionResult>;

  // Workspace & onboarding actions
  createWorkspace: (params: {
    name: string;
    siteType: WorkspaceMode;
    defaultRatePerKwh: number;
    operatingDaysPerWeek: number | null;
    scheduleNotes: string | null;
    holidayNotes: string | null;
    initialRecord?: UsageRecordInput | null;
  }) => Promise<ActionResult<string>>;

  // Usage record CRUD
  addRecord: (input: UsageRecordInput) => Promise<ActionResult<UsageRecord>>;
  editRecord: (recordId: string, input: UsageRecordInput) => Promise<ActionResult<UsageRecord>>;
  removeRecord: (recordId: string) => Promise<ActionResult>;
  importRecordsBatch: (inputs: UsageRecordInput[]) => Promise<ActionResult<UsageRecord[]>>;

  // Settings & investigation notes
  saveWorkspaceProfile: (params: {
    name: string;
    siteType: WorkspaceMode;
    defaultRatePerKwh: number;
    operatingDaysPerWeek: number | null;
    scheduleNotes: string | null;
    holidayNotes: string | null;
  }) => Promise<ActionResult>;
  saveTariff: (
    input: Omit<TariffConfig, 'id' | 'siteId' | 'isActive' | 'updatedAt'>
  ) => Promise<ActionResult<TariffConfig>>;
  saveEmissionFactor: (
    input: Omit<EmissionFactor, 'id' | 'siteId' | 'isActive' | 'updatedAt'>
  ) => Promise<ActionResult<EmissionFactor>>;
  saveAnomalyReview: (
    evaluation: AnomalyEvaluation,
    status: AnomalyReviewStatus,
    userNote: string | null
  ) => Promise<ActionResult>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makePreviewId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  // Interactive in-memory preview bundles (isolated per demo mode; never persisted as fake DB)
  const [demoMode, setDemoMode] = useState<WorkspaceMode>('school');
  const [demoBundles, setDemoBundles] = useState<Record<WorkspaceMode, WorkspaceBundle>>(() => ({
    school: createInitialDemoBundle('school'),
    household: createInitialDemoBundle('household'),
  }));
  const [demoDirty, setDemoDirty] = useState<Record<WorkspaceMode, boolean>>({
    school: false,
    household: false,
  });

  // When a signed-in user deliberately explores demo mode, allow switching back
  const [forceDemoMode, setForceDemoMode] = useState<boolean>(!isSupabaseConfigured);

  // Real authenticated Supabase workspace state
  const [sites, setSites] = useState<Site[]>([]);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [realBundle, setRealBundle] = useState<WorkspaceBundle | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [sitesLoadedOnce, setSitesLoadedOnce] = useState<boolean>(false);

  const user = session?.user ?? null;
  const isDemoPreview = !isSupabaseConfigured || !user || forceDemoMode;

  const loadSitesAndBundle = useCallback(async (preferredSiteId?: string | null) => {
    if (!supabase) return;
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const fetchedSites = await fetchUserSites();
      setSites(fetchedSites);
      setSitesLoadedOnce(true);

      if (fetchedSites.length === 0) {
        setActiveSiteId(null);
        setRealBundle(null);
        return;
      }

      const targetSite =
        (preferredSiteId && fetchedSites.find((s) => s.id === preferredSiteId)) ||
        fetchedSites[0];

      setActiveSiteId(targetSite.id);
      const loadedBundle = await fetchWorkspaceBundle(targetSite);
      setRealBundle(loadedBundle);
    } catch (err) {
      setWorkspaceError(formatSupabaseError(err, 'Failed to load workspace data.'));
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  // Restore Supabase session & subscribe to auth state changes
  useEffect(() => {
    const client = supabase;
    if (!client) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;

    const initSession = async () => {
      try {
        // Check for OAuth error parameters in callback URL
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const errDesc =
            params.get('error_description') ||
            hashParams.get('error_description') ||
            params.get('error') ||
            hashParams.get('error');
          if (errDesc && !cancelled) {
            setAuthError(`Sign-in could not be completed: ${errDesc}`);
          }
        }

        const { data, error } = await client.auth.getSession();
        if (cancelled) return;
        if (error) {
          setAuthError(formatSupabaseError(error, 'Could not restore authentication session.'));
        }
        setSession(data.session ?? null);
        if (data.session?.user) {
          setForceDemoMode(false);
          // Clean up /auth/callback path after successful exchange
          if (
            typeof window !== 'undefined' &&
            window.location.pathname.startsWith('/auth/callback')
          ) {
            window.history.replaceState({}, document.title, '/');
          }
          await loadSitesAndBundle();
        }
      } catch (err) {
        if (!cancelled) {
          setAuthError(formatSupabaseError(err, 'Unable to verify authentication state.'));
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    void initSession();

    const { data: listener } = client.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled) return;
      setSession(nextSession ?? null);
      if (event === 'SIGNED_IN' && nextSession?.user) {
        setAuthError(null);
        setForceDemoMode(false);
        void loadSitesAndBundle();
      } else if (event === 'SIGNED_OUT') {
        setSites([]);
        setActiveSiteId(null);
        setRealBundle(null);
        setSitesLoadedOnce(false);
        setWorkspaceError(null);
      }
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [loadSitesAndBundle]);

  const activeBundle: WorkspaceBundle = useMemo(() => {
    if (!isDemoPreview && realBundle) {
      return realBundle;
    }
    return demoBundles[demoMode];
  }, [isDemoPreview, realBundle, demoBundles, demoMode]);

  const anomalies = useMemo(
    () => analyzeUsageAnomalies(activeBundle.records, undefined, activeBundle.anomalyReviews),
    [activeBundle.records, activeBundle.anomalyReviews]
  );

  const anomaliesByRecordId = useMemo(() => {
    const map: Record<string, AnomalyEvaluation> = {};
    for (const item of anomalies) {
      map[item.usageRecordId] = item;
    }
    return map;
  }, [anomalies]);

  const overlapAudit = useMemo(
    () => detectDatasetOverlaps(activeBundle.records),
    [activeBundle.records]
  );

  const role = activeBundle.site.role;
  const canWrite = isDemoPreview || role === 'owner' || role === 'admin' || role === 'member';
  const canManageSettings = isDemoPreview || role === 'owner' || role === 'admin';
  const needsOnboarding = Boolean(
    isSupabaseConfigured && user && !forceDemoMode && sitesLoadedOnce && sites.length === 0
  );

  const switchToDemoMode = useCallback((mode: WorkspaceMode) => {
    setDemoMode(mode);
    setForceDemoMode(true);
  }, []);

  const useRealWorkspaceMode = useCallback(() => {
    if (isSupabaseConfigured && user) {
      setForceDemoMode(false);
      if (!realBundle && !workspaceLoading) {
        void loadSitesAndBundle(activeSiteId);
      }
    }
  }, [user, realBundle, workspaceLoading, loadSitesAndBundle, activeSiteId]);

  const resetDemoPreview = useCallback(() => {
    setDemoBundles((prev) => ({
      ...prev,
      [demoMode]: createInitialDemoBundle(demoMode),
    }));
    setDemoDirty((prev) => ({
      ...prev,
      [demoMode]: false,
    }));
  }, [demoMode]);

  const selectSite = useCallback(
    async (siteId: string) => {
      const target = sites.find((s) => s.id === siteId);
      if (!target) return;
      setForceDemoMode(false);
      setActiveSiteId(target.id);
      setWorkspaceLoading(true);
      setWorkspaceError(null);
      try {
        const nextBundle = await fetchWorkspaceBundle(target);
        setRealBundle(nextBundle);
      } catch (err) {
        setWorkspaceError(formatSupabaseError(err, 'Could not load selected workspace.'));
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [sites]
  );

  const refreshActiveWorkspace = useCallback(async () => {
    if (isDemoPreview) return;
    await loadSitesAndBundle(activeSiteId);
  }, [isDemoPreview, loadSitesAndBundle, activeSiteId]);

  // -------------------------------------------------------------------------
  // Authentication Actions
  // -------------------------------------------------------------------------
  const signInWithGoogle = useCallback(async (): Promise<
    ActionResult<{ externalUrl?: string }>
  > => {
    setAuthError(null);
    if (!supabase) {
      const msg =
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable Google Sign-In.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }

    try {
      const redirectTo = getOAuthCallbackUrl();
      const embedded = isEmbeddedInIframe();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: embedded,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        const msg = formatSupabaseError(error, 'Google Sign-In could not be started.');
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      if (embedded && data?.url) {
        return {
          ok: true,
          data: { externalUrl: data.url },
        };
      }

      return { ok: true };
    } catch (err) {
      const msg = formatSupabaseError(err, 'Network error starting Google Sign-In.');
      setAuthError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      setAuthError(null);
      if (!supabase) {
        const msg = 'Supabase is not configured. Email sign-in requires a connected project.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          const msg = formatSupabaseError(error, 'Invalid email or password.');
          setAuthError(msg);
          return { ok: false, error: msg };
        }
        return { ok: true };
      } catch (err) {
        const msg = formatSupabaseError(err, 'Network error signing in.');
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    []
  );

  const signUpWithPassword = useCallback(
    async (
      email: string,
      password: string
    ): Promise<ActionResult<{ requiresEmailConfirmation: boolean }>> => {
      setAuthError(null);
      if (!supabase) {
        const msg = 'Supabase is not configured. Account creation requires a connected project.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      try {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: getOAuthCallbackUrl(),
          },
        });
        if (error) {
          const msg = formatSupabaseError(error, 'Could not create account.');
          setAuthError(msg);
          return { ok: false, error: msg };
        }
        return {
          ok: true,
          data: { requiresEmailConfirmation: !data.session },
        };
      } catch (err) {
        const msg = formatSupabaseError(err, 'Network error creating account.');
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    []
  );

  const sendMagicLink = useCallback(async (email: string): Promise<ActionResult> => {
    setAuthError(null);
    if (!supabase) {
      const msg = 'Supabase is not configured. Magic link sign-in requires a connected project.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: getOAuthCallbackUrl(),
        },
      });
      if (error) {
        const msg = formatSupabaseError(error, 'Could not send magic link email.');
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      return { ok: true };
    } catch (err) {
      const msg = formatSupabaseError(err, 'Network error sending magic link.');
      setAuthError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const signOut = useCallback(async (): Promise<ActionResult> => {
    setAuthError(null);
    if (!supabase) {
      setForceDemoMode(true);
      return { ok: true };
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        const msg = formatSupabaseError(error, 'Could not sign out.');
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      setForceDemoMode(true);
      return { ok: true };
    } catch (err) {
      const msg = formatSupabaseError(err, 'Network error signing out.');
      setAuthError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  // -------------------------------------------------------------------------
  // Workspace Creation (Onboarding — Real Workspaces Only)
  // -------------------------------------------------------------------------
  const createWorkspace = useCallback(
    async (params: {
      name: string;
      siteType: WorkspaceMode;
      defaultRatePerKwh: number;
      operatingDaysPerWeek: number | null;
      scheduleNotes: string | null;
      holidayNotes: string | null;
      initialRecord?: UsageRecordInput | null;
    }): Promise<ActionResult<string>> => {
      if (!supabase || !user) {
        return {
          ok: false,
          error: 'Sign in with a connected Supabase project to create a persistent workspace.',
        };
      }
      try {
        const siteId = await createSiteViaRpc(params);
        setForceDemoMode(false);
        await loadSitesAndBundle(siteId);
        return { ok: true, data: siteId };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not create workspace.'),
        };
      }
    },
    [user, loadSitesAndBundle]
  );

  // -------------------------------------------------------------------------
  // Usage Record CRUD (Confirmed DB Persistence OR Unsaved In-Memory Preview)
  // -------------------------------------------------------------------------
  const addRecord = useCallback(
    async (input: UsageRecordInput): Promise<ActionResult<UsageRecord>> => {
      const dupCheck = findDuplicateAndOverlappingRecords(
        { periodStart: input.periodStart, periodEnd: input.periodEnd },
        activeBundle.records
      );
      if (dupCheck.exactDuplicates.length > 0) {
        return {
          ok: false,
          error: 'A record with this exact start and end date already exists in this workspace.',
        };
      }

      if (isDemoPreview) {
        const now = new Date().toISOString();
        const created: UsageRecord = {
          id: makePreviewId('preview-rec'),
          siteId: activeBundle.site.id,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          consumptionKwh: input.consumptionKwh,
          actualCostInr: input.actualCostInr,
          source: input.source ?? 'manual',
          notes: input.notes,
          isSynthetic: false,
          createdAt: now,
          updatedAt: now,
        };
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            records: [...prev[demoMode].records, created],
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, data: created, isUnsavedPreview: true };
      }

      if (!canWrite) {
        return { ok: false, error: 'Your role does not permit adding records to this workspace.' };
      }

      try {
        const persisted = await insertUsageRecord(activeBundle.site.id, input, user?.id);
        setRealBundle((prev) =>
          prev ? { ...prev, records: [...prev.records, persisted] } : prev
        );
        return { ok: true, data: persisted, isUnsavedPreview: false };
      } catch (err) {
        return { ok: false, error: formatSupabaseError(err, 'Could not save electricity record.') };
      }
    },
    [activeBundle.records, activeBundle.site.id, isDemoPreview, demoMode, canWrite, user?.id]
  );

  const editRecord = useCallback(
    async (recordId: string, input: UsageRecordInput): Promise<ActionResult<UsageRecord>> => {
      const dupCheck = findDuplicateAndOverlappingRecords(
        { periodStart: input.periodStart, periodEnd: input.periodEnd },
        activeBundle.records,
        recordId
      );
      if (dupCheck.exactDuplicates.length > 0) {
        return {
          ok: false,
          error: 'Another record with this exact start and end date already exists.',
        };
      }

      if (isDemoPreview) {
        const existing = activeBundle.records.find((r) => r.id === recordId);
        if (!existing) {
          return { ok: false, error: 'Record not found in preview.' };
        }
        const updated: UsageRecord = {
          ...existing,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          consumptionKwh: input.consumptionKwh,
          actualCostInr: input.actualCostInr,
          notes: input.notes,
          updatedAt: new Date().toISOString(),
        };
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            records: prev[demoMode].records.map((r) => (r.id === recordId ? updated : r)),
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, data: updated, isUnsavedPreview: true };
      }

      if (!canWrite) {
        return { ok: false, error: 'Your role does not permit editing records.' };
      }

      try {
        const persisted = await updateUsageRecord(activeBundle.site.id, recordId, input);
        setRealBundle((prev) =>
          prev
            ? {
                ...prev,
                records: prev.records.map((r) => (r.id === recordId ? persisted : r)),
              }
            : prev
        );
        return { ok: true, data: persisted, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not update electricity record.'),
        };
      }
    },
    [activeBundle.records, activeBundle.site.id, isDemoPreview, demoMode, canWrite]
  );

  const removeRecord = useCallback(
    async (recordId: string): Promise<ActionResult> => {
      if (isDemoPreview) {
        setDemoBundles((prev) => {
          const nextReviews = { ...prev[demoMode].anomalyReviews };
          delete nextReviews[recordId];
          return {
            ...prev,
            [demoMode]: {
              ...prev[demoMode],
              records: prev[demoMode].records.filter((r) => r.id !== recordId),
              anomalyReviews: nextReviews,
            },
          };
        });
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, isUnsavedPreview: true };
      }

      if (!canWrite) {
        return { ok: false, error: 'Your role does not permit deleting records.' };
      }

      try {
        await deleteUsageRecord(activeBundle.site.id, recordId);
        setRealBundle((prev) => {
          if (!prev) return prev;
          const nextReviews = { ...prev.anomalyReviews };
          delete nextReviews[recordId];
          return {
            ...prev,
            records: prev.records.filter((r) => r.id !== recordId),
            anomalyReviews: nextReviews,
          };
        });
        return { ok: true, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not delete electricity record.'),
        };
      }
    },
    [activeBundle.site.id, isDemoPreview, demoMode, canWrite]
  );

  const importRecordsBatch = useCallback(
    async (inputs: UsageRecordInput[]): Promise<ActionResult<UsageRecord[]>> => {
      if (inputs.length === 0) {
        return { ok: true, data: [], isUnsavedPreview: isDemoPreview };
      }

      if (isDemoPreview) {
        const now = new Date().toISOString();
        const created: UsageRecord[] = inputs.map((input) => ({
          id: makePreviewId('preview-csv'),
          siteId: activeBundle.site.id,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          consumptionKwh: input.consumptionKwh,
          actualCostInr: input.actualCostInr,
          source: 'csv_import',
          notes: input.notes,
          isSynthetic: false,
          createdAt: now,
          updatedAt: now,
        }));
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            records: [...prev[demoMode].records, ...created],
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, data: created, isUnsavedPreview: true };
      }

      if (!canWrite) {
        return { ok: false, error: 'Your role does not permit importing records.' };
      }

      try {
        const persisted = await insertUsageRecordsBatch(activeBundle.site.id, inputs, user?.id);
        setRealBundle((prev) =>
          prev ? { ...prev, records: [...prev.records, ...persisted] } : prev
        );
        return { ok: true, data: persisted, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not save imported CSV records.'),
        };
      }
    },
    [activeBundle.site.id, isDemoPreview, demoMode, canWrite, user?.id]
  );

  // -------------------------------------------------------------------------
  // Settings & Investigation Reviews
  // -------------------------------------------------------------------------
  const saveWorkspaceProfile = useCallback(
    async (params: {
      name: string;
      siteType: WorkspaceMode;
      defaultRatePerKwh: number;
      operatingDaysPerWeek: number | null;
      scheduleNotes: string | null;
      holidayNotes: string | null;
    }): Promise<ActionResult> => {
      if (isDemoPreview) {
        const now = new Date().toISOString();
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            site: {
              ...prev[demoMode].site,
              name: params.name.trim(),
              siteType: params.siteType,
              defaultRatePerKwh: params.defaultRatePerKwh,
              updatedAt: now,
            },
            profile: {
              ...prev[demoMode].profile,
              operatingDaysPerWeek: params.operatingDaysPerWeek,
              scheduleNotes: params.scheduleNotes,
              holidayNotes: params.holidayNotes,
              updatedAt: now,
            },
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, isUnsavedPreview: true };
      }

      if (!canManageSettings) {
        return { ok: false, error: 'Only workspace owners or admins can update settings.' };
      }

      try {
        await updateWorkspaceSettings({
          siteId: activeBundle.site.id,
          ...params,
        });
        await loadSitesAndBundle(activeBundle.site.id);
        return { ok: true, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not save workspace settings.'),
        };
      }
    },
    [isDemoPreview, demoMode, canManageSettings, activeBundle.site.id, loadSitesAndBundle]
  );

  const saveTariff = useCallback(
    async (
      input: Omit<TariffConfig, 'id' | 'siteId' | 'isActive' | 'updatedAt'>
    ): Promise<ActionResult<TariffConfig>> => {
      if (isDemoPreview) {
        const updated: TariffConfig = {
          ...activeBundle.tariff,
          ...input,
          name: input.name.trim(),
          updatedAt: new Date().toISOString(),
        };
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            tariff: updated,
            site:
              input.tariffType === 'flat'
                ? { ...prev[demoMode].site, defaultRatePerKwh: input.flatRatePerKwh }
                : prev[demoMode].site,
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, data: updated, isUnsavedPreview: true };
      }

      if (!canManageSettings) {
        return { ok: false, error: 'Only workspace owners or admins can change tariffs.' };
      }

      try {
        const saved = await saveTariffConfig(
          activeBundle.site.id,
          activeBundle.tariff.id,
          input
        );
        setRealBundle((prev) => (prev ? { ...prev, tariff: saved } : prev));
        return { ok: true, data: saved, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not save tariff configuration.'),
        };
      }
    },
    [isDemoPreview, demoMode, activeBundle.tariff, activeBundle.site.id, canManageSettings]
  );

  const saveEmissionFactor = useCallback(
    async (
      input: Omit<EmissionFactor, 'id' | 'siteId' | 'isActive' | 'updatedAt'>
    ): Promise<ActionResult<EmissionFactor>> => {
      if (isDemoPreview) {
        const updated: EmissionFactor = {
          ...activeBundle.emissionFactor,
          ...input,
          updatedAt: new Date().toISOString(),
        };
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            emissionFactor: updated,
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, data: updated, isUnsavedPreview: true };
      }

      if (!canManageSettings) {
        return {
          ok: false,
          error: 'Only workspace owners or admins can change emission factors.',
        };
      }

      try {
        const saved = await saveEmissionFactorConfig(
          activeBundle.site.id,
          activeBundle.emissionFactor.id,
          input
        );
        setRealBundle((prev) => (prev ? { ...prev, emissionFactor: saved } : prev));
        return { ok: true, data: saved, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not save emission factor.'),
        };
      }
    },
    [
      isDemoPreview,
      demoMode,
      activeBundle.emissionFactor,
      activeBundle.site.id,
      canManageSettings,
    ]
  );

  const saveAnomalyReview = useCallback(
    async (
      evaluation: AnomalyEvaluation,
      status: AnomalyReviewStatus,
      userNote: string | null
    ): Promise<ActionResult> => {
      if (isDemoPreview) {
        const now = new Date().toISOString();
        setDemoBundles((prev) => ({
          ...prev,
          [demoMode]: {
            ...prev[demoMode],
            anomalyReviews: {
              ...prev[demoMode].anomalyReviews,
              [evaluation.usageRecordId]: {
                id: makePreviewId('preview-anom'),
                siteId: activeBundle.site.id,
                usageRecordId: evaluation.usageRecordId,
                status,
                userNote,
                updatedAt: now,
              },
            },
          },
        }));
        setDemoDirty((prev) => ({ ...prev, [demoMode]: true }));
        return { ok: true, isUnsavedPreview: true };
      }

      if (!canWrite) {
        return { ok: false, error: 'Your role does not permit updating investigation notes.' };
      }

      try {
        const saved = await upsertAnomalyReview(
          activeBundle.site.id,
          evaluation,
          status,
          userNote
        );
        setRealBundle((prev) =>
          prev
            ? {
                ...prev,
                anomalyReviews: {
                  ...prev.anomalyReviews,
                  [evaluation.usageRecordId]: saved,
                },
              }
            : prev
        );
        return { ok: true, isUnsavedPreview: false };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError(err, 'Could not save investigation note.'),
        };
      }
    },
    [isDemoPreview, demoMode, activeBundle.site.id, canWrite]
  );

  const value: WorkspaceContextValue = {
    supabaseConfigured: isSupabaseConfigured,
    missingEnvVars: supabaseConfigStatus.missingVars,
    configInvalidReason: supabaseConfigStatus.invalidReason,
    oauthCallbackUrl: getOAuthCallbackUrl(),
    embeddedInIframe: isEmbeddedInIframe(),
    session,
    user,
    authLoading,
    authError,
    clearAuthError: () => setAuthError(null),
    isDemoPreview,
    demoMode,
    hasUnsavedPreviewChanges: demoDirty[demoMode],
    switchToDemoMode,
    resetDemoPreview,
    useRealWorkspaceMode,
    sites,
    activeSiteId,
    needsOnboarding,
    workspaceLoading,
    workspaceError,
    refreshActiveWorkspace,
    selectSite,
    bundle: activeBundle,
    anomalies,
    anomaliesByRecordId,
    overlapAudit,
    canWrite,
    canManageSettings,
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
    sendMagicLink,
    signOut,
    createWorkspace,
    addRecord,
    editRecord,
    removeRecord,
    importRecordsBatch,
    saveWorkspaceProfile,
    saveTariff,
    saveEmissionFactor,
    saveAnomalyReview,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside a WorkspaceProvider.');
  }
  return ctx;
}
