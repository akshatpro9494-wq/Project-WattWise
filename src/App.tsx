import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { EnergyAnalysisPage } from './features/analysis/EnergyAnalysisPage';
import { AuthPage } from './features/auth/AuthPage';
import { VirtualAuditor } from './features/calculator/VirtualAuditor';
import { OverviewDashboard } from './features/dashboard/OverviewDashboard';
import { LandingPage } from './features/landing/LandingPage';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { CsvImportDialog } from './features/records/CsvImportDialog';
import { DeleteRecordDialog } from './features/records/DeleteRecordDialog';
import { RecordDialog } from './features/records/RecordDialog';
import { SettingsPage } from './features/settings/SettingsPage';
import type {
  ActionResult,
  AnalysisTab,
  AppRoute,
  UsageRecord,
  UsageRecordInput,
  WorkspaceMode,
} from './types/energy';

function WattWiseAppContent() {
  const {
    user,
    authLoading,
    supabaseConfigured,
    isDemoPreview,
    demoMode,
    sites,
    needsOnboarding,
    bundle,
    switchToDemoMode,
    useRealWorkspaceMode,
    addRecord,
    editRecord,
    removeRecord,
    importRecordsBatch,
  } = useWorkspace();

  const [route, setRoute] = useState<AppRoute>('landing');
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('history');
  const [pendingInvestigationId, setPendingInvestigationId] = useState<string | null>(null);
  const [authReason, setAuthReason] = useState<string | null>(null);

  // Shared record CRUD dialogs
  const [recordDialogState, setRecordDialogState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record: UsageRecord | null;
  }>({ open: false, mode: 'create', record: null });
  const [deletingRecord, setDeletingRecord] = useState<UsageRecord | null>(null);
  const [csvDialogOpen, setCsvDialogOpen] = useState(false);

  // Confirmed feedback toast (only displayed after persistence resolves ok: true)
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Automatic routing for signed-in users needing onboarding or completing OAuth callback
  useEffect(() => {
    if (authLoading) return;
    if (needsOnboarding && (route === 'auth' || route === 'overview' || route === 'analysis' || route === 'settings')) {
      setRoute('onboarding');
      return;
    }
    if (user && !isDemoPreview && sites.length > 0 && route === 'auth') {
      setRoute('overview');
    }
  }, [authLoading, needsOnboarding, user, isDemoPreview, sites.length, route]);

  // Protected route guard for onboarding (requires authenticated user)
  useEffect(() => {
    if (!authLoading && route === 'onboarding' && (!supabaseConfigured || !user)) {
      setAuthReason('Sign in to create and save a new WattWise workspace.');
      setRoute('auth');
    }
  }, [authLoading, route, supabaseConfigured, user]);

  const handleNavigate = (
    target: AppRoute,
    options?: { tab?: AnalysisTab; investigationId?: string }
  ) => {
    if (target === 'onboarding' && (!supabaseConfigured || !user)) {
      setAuthReason('Sign in to create a persistent workspace.');
      setRoute('auth');
      return;
    }
    if (target !== 'auth') {
      setAuthReason(null);
    }
    if (options?.tab) {
      setAnalysisTab(options.tab);
    }
    if (options?.investigationId) {
      setPendingInvestigationId(options.investigationId);
    }
    setRoute(target);
  };

  const handleEnterDemo = (target: 'overview' | 'auditor', selectedMode: WorkspaceMode) => {
    switchToDemoMode(selectedMode);
    setAuthReason(null);
    setRoute(target);
  };

  const handleOpenSavedWorkspace = () => {
    useRealWorkspaceMode();
    if (needsOnboarding) {
      setRoute('onboarding');
    } else {
      setRoute('overview');
    }
  };

  const handleSaveRecord = async (
    input: UsageRecordInput
  ): Promise<ActionResult<UsageRecord>> => {
    const res =
      recordDialogState.mode === 'edit' && recordDialogState.record
        ? await editRecord(recordDialogState.record.id, input)
        : await addRecord(input);

    if (res.ok) {
      if (res.isUnsavedPreview) {
        setToast(
          recordDialogState.mode === 'edit'
            ? 'Record updated in temporary demo preview (unsaved).'
            : 'Record added to temporary demo preview (unsaved).'
        );
      } else {
        setToast(
          recordDialogState.mode === 'edit'
            ? 'Electricity record updated and saved.'
            : 'Electricity record saved to your workspace.'
        );
      }
    }
    return res;
  };

  const handleDeleteRecord = async (recordId: string): Promise<ActionResult> => {
    const res = await removeRecord(recordId);
    if (res.ok) {
      setToast(
        res.isUnsavedPreview
          ? 'Record removed from temporary demo preview (unsaved).'
          : 'Electricity record deleted.'
      );
    }
    return res;
  };

  const isCallbackPath =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/auth/callback');

  if (authLoading && (isCallbackPath || route === 'auth' || route === 'onboarding')) {
    return (
      <div className="min-h-screen bg-[#F4F3EC] text-[#193C31] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium" role="status">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Restoring authentication session…</span>
        </div>
      </div>
    );
  }

  if (route === 'landing') {
    return (
      <LandingPage
        mode={demoMode}
        isSignedIn={Boolean(user)}
        onEnterDemo={handleEnterDemo}
        onOpenAuth={() => handleNavigate('auth')}
        onOpenWorkspace={handleOpenSavedWorkspace}
      />
    );
  }

  if (route === 'auth') {
    return (
      <AuthPage
        reasonMessage={authReason}
        onBackToLanding={() => handleNavigate('landing')}
        onEnterDemo={(selectedMode) => handleEnterDemo('overview', selectedMode)}
        onAuthenticated={() => {
          setAuthReason(null);
          setRoute('overview');
        }}
      />
    );
  }

  if (route === 'onboarding') {
    return (
      <OnboardingFlow
        canCancel={sites.length > 0}
        onCancel={() => handleNavigate('overview')}
        onComplete={() => {
          setToast('Workspace created and saved.');
          setRoute('overview');
        }}
      />
    );
  }

  return (
    <>
      <AppShell route={route} onNavigate={(next) => handleNavigate(next)}>
        {route === 'overview' && (
          <OverviewDashboard
            onNavigate={handleNavigate}
            onOpenAddRecord={() =>
              setRecordDialogState({ open: true, mode: 'create', record: null })
            }
            onOpenCsvImport={() => setCsvDialogOpen(true)}
          />
        )}

        {route === 'analysis' && (
          <EnergyAnalysisPage
            activeTab={analysisTab}
            onTabChange={setAnalysisTab}
            initialInvestigationId={pendingInvestigationId}
            onConsumeInitialInvestigation={() => setPendingInvestigationId(null)}
            onOpenAddRecord={() =>
              setRecordDialogState({ open: true, mode: 'create', record: null })
            }
            onOpenEditRecord={(rec) =>
              setRecordDialogState({ open: true, mode: 'edit', record: rec })
            }
            onOpenDeleteRecord={(rec) => setDeletingRecord(rec)}
            onOpenCsvImport={() => setCsvDialogOpen(true)}
          />
        )}

        {route === 'auditor' && <VirtualAuditor />}

        {route === 'settings' && (
          <SettingsPage
            onOpenAuth={() => handleNavigate('auth')}
            onOpenNewWorkspace={() => handleNavigate('onboarding')}
          />
        )}
      </AppShell>

      {/* Shared validated CRUD dialogs */}
      <RecordDialog
        open={recordDialogState.open}
        mode={recordDialogState.mode}
        initialRecord={recordDialogState.record}
        existingRecords={bundle.records}
        tariff={bundle.tariff}
        isDemoPreview={isDemoPreview}
        onClose={() => setRecordDialogState({ open: false, mode: 'create', record: null })}
        onSave={handleSaveRecord}
      />

      <DeleteRecordDialog
        record={deletingRecord}
        isDemoPreview={isDemoPreview}
        onClose={() => setDeletingRecord(null)}
        onConfirm={handleDeleteRecord}
      />

      <CsvImportDialog
        open={csvDialogOpen}
        existingRecords={bundle.records}
        isDemoPreview={isDemoPreview}
        onClose={() => setCsvDialogOpen(false)}
        onImport={importRecordsBatch}
      />

      {/* Confirmed action toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm bg-[#193C31] text-[#FFFFFF] px-4 py-3 rounded-[8px] border border-[#222925] text-xs font-medium flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-[#FFFFFF]/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}

export function App() {
  return (
    <WorkspaceProvider>
      <WattWiseAppContent />
    </WorkspaceProvider>
  );
}

export default App;
