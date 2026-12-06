import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckSquare,
  FileText,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MoreHorizontal,
  Plus,
  RotateCcw,
  School,
  Settings,
  SlidersHorizontal,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute } from '../types/energy';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ route, onNavigate, children }) => {
  const { language, setLanguage, t } = useLanguage();
  const {
    bundle,
    user,
    emailVerified,
    isDemoPreview,
    demoMode,
    hasUnsavedPreviewChanges,
    sites,
    switchToDemoMode,
    useRealWorkspaceMode,
    selectSite,
    resetDemoPreview,
    signOut,
  } = useWorkspace();

  const [moreOpen, setMoreOpen] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const primaryNav: Array<{
    id: AppRoute;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'overview', label: t.nav.overview, shortLabel: t.nav.overview, icon: LayoutDashboard },
    { id: 'analysis', label: t.nav.analysis, shortLabel: t.nav.analysisShort, icon: BarChart3 },
    { id: 'auditor', label: t.nav.auditor, shortLabel: t.nav.auditorShort, icon: SlidersHorizontal },
    { id: 'actions', label: t.nav.actions, shortLabel: t.nav.actionsShort, icon: CheckSquare },
    { id: 'reports', label: t.nav.reports, shortLabel: t.nav.reports, icon: FileText },
  ];

  const secondaryNav: Array<{
    id: AppRoute;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'learn', label: t.nav.learn, icon: BookOpen },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const mobileBottomItems = primaryNav.slice(0, 4);
  const isMoreActive = route === 'reports' || route === 'learn' || route === 'settings';

  const handleGo = (next: AppRoute) => {
    setMoreOpen(false);
    onNavigate(next);
  };

  return (
    <div className="min-h-screen bg-[#F4F3EC] text-[#222925] flex flex-col lg:flex-row">
      {/* WCAG 2.2 AA Skip to main content */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-[#193C31] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white"
      >
        {t.skipToContent}
      </a>

      {/* Desktop Fixed Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 bg-[#FFFFFF] border-r border-[#D8DED3] no-print">
        {/* Brand */}
        <div className="px-5 pt-5 pb-4 border-b border-[#D8DED3]">
          <button
            type="button"
            onClick={() => handleGo('landing')}
            className="flex items-center gap-2.5 text-left min-h-[44px] w-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C31] rounded-lg"
          >
            <span className="h-8 w-8 rounded-lg bg-[#193C31] text-[#D6E7BA] flex items-center justify-center shrink-0">
              <Zap className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-base font-semibold tracking-tight text-[#193C31] leading-none">
                {t.brand}
              </span>
              <span className="block text-[11px] text-[#586B60] mt-1 truncate">
                {bundle.site.name}
              </span>
            </span>
          </button>

          {/* Compact Mode / Workspace Selector */}
          <div className="mt-3">
            {user && emailVerified && sites.length > 0 && !isDemoPreview ? (
              <div className="space-y-1.5">
                <select
                  aria-label="Active workspace"
                  value={bundle.site.id}
                  onChange={(e) => {
                    if (e.target.value === '__new__') {
                      handleGo('onboarding');
                    } else if (e.target.value === '__demo_school__') {
                      switchToDemoMode('school');
                    } else if (e.target.value === '__demo_home__') {
                      switchToDemoMode('household');
                    } else {
                      void selectSite(e.target.value);
                    }
                  }}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D8DED3] bg-[#F4F3EC] text-xs font-medium text-[#193C31]"
                >
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="__new__">+ {t.nav.addWorkspace}</option>
                  <option value="__demo_school__">{t.nav.schoolDemo} (preview)</option>
                  <option value="__demo_home__">{t.nav.homeDemo} (preview)</option>
                </select>
              </div>
            ) : (
              <div
                className="grid grid-cols-2 rounded-lg border border-[#D8DED3] bg-[#F4F3EC] p-0.5"
                role="group"
                aria-label="Demonstration mode"
              >
                <button
                  type="button"
                  onClick={() => switchToDemoMode('school')}
                  aria-pressed={demoMode === 'school'}
                  className={`min-h-[34px] px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors duration-150 ${
                    demoMode === 'school'
                      ? 'bg-[#193C31] text-white'
                      : 'text-[#586B60] hover:text-[#193C31]'
                  }`}
                >
                  <School className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>School</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchToDemoMode('household')}
                  aria-pressed={demoMode === 'household'}
                  className={`min-h-[34px] px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors duration-150 ${
                    demoMode === 'household'
                      ? 'bg-[#193C31] text-white'
                      : 'text-[#586B60] hover:text-[#193C31]'
                  }`}
                >
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Home</span>
                </button>
              </div>
            )}

            {user && emailVerified && isDemoPreview && sites.length > 0 && (
              <button
                type="button"
                onClick={useRealWorkspaceMode}
                className="mt-1.5 w-full text-left text-[11px] font-medium text-[#193C31] underline underline-offset-4 px-1 py-1"
              >
                Return to {t.nav.yourWorkspace}
              </button>
            )}
          </div>
        </div>

        {/* Primary & Secondary Nav */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <nav aria-label={t.nav.primaryLabel} className="space-y-0.5">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleGo(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors duration-150 ${
                    active
                      ? 'bg-[#E2EBD6] text-[#193C31]'
                      : 'text-[#586B60] hover:bg-[#F4F3EC] hover:text-[#193C31]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-[#193C31]' : 'text-[#648575]'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[#D8DED3] pt-4">
            <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#586B60]">
              {t.nav.secondaryLabel}
            </p>
            <nav aria-label={t.nav.secondaryLabel} className="space-y-0.5">
              {secondaryNav.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleGo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[44px] px-3 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors duration-150 ${
                      active
                        ? 'bg-[#E2EBD6] text-[#193C31]'
                        : 'text-[#586B60] hover:bg-[#F4F3EC] hover:text-[#193C31]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${active ? 'text-[#193C31]' : 'text-[#648575]'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Footer: Language toggle + Account */}
        <div className="px-3 py-3 border-t border-[#D8DED3] space-y-2">
          <div
            className="grid grid-cols-2 rounded-lg border border-[#D8DED3] bg-[#F4F3EC] p-0.5"
            role="group"
            aria-label={t.status.language}
          >
            <button
              type="button"
              aria-pressed={language === 'en'}
              onClick={() => setLanguage('en')}
              className={`min-h-[34px] rounded-md text-xs font-medium transition-colors duration-150 ${
                language === 'en' ? 'bg-white text-[#193C31]' : 'text-[#586B60] hover:text-[#193C31]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              aria-pressed={language === 'hi'}
              onClick={() => setLanguage('hi')}
              className={`min-h-[34px] rounded-md text-xs font-medium transition-colors duration-150 ${
                language === 'hi' ? 'bg-white text-[#193C31]' : 'text-[#586B60] hover:text-[#193C31]'
              }`}
            >
              हिन्दी
            </button>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#222925] truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-[11px] text-[#586B60] truncate">
                  {emailVerified ? bundle.site.role : 'Unverified email'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label={t.nav.signOut}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#586B60] hover:bg-[#F4F3EC] hover:text-[#193C31]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('auth')}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#193C31] text-xs font-medium text-[#193C31] hover:bg-[#193C31] hover:text-white inline-flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.985]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.nav.signIn}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#D8DED3] px-4 h-14 flex items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={() => handleGo('landing')}
          className="flex items-center gap-2 min-h-[44px] min-w-0"
        >
          <span className="h-7 w-7 rounded-md bg-[#193C31] text-[#D6E7BA] flex items-center justify-center shrink-0">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold text-[#193C31] truncate">{t.brand}</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {isDemoPreview && (
            <button
              type="button"
              onClick={() => switchToDemoMode(demoMode === 'school' ? 'household' : 'school')}
              className="min-h-[44px] px-3 rounded-lg border border-[#D8DED3] bg-[#F4F3EC] text-xs font-medium text-[#193C31]"
            >
              {demoMode === 'school' ? 'School' : 'Home'}
            </button>
          )}
          {!user && (
            <button
              type="button"
              onClick={() => handleGo('auth')}
              className="min-h-[44px] px-3.5 rounded-lg bg-[#193C31] text-xs font-medium text-white"
            >
              {t.nav.signIn}
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[248px] min-w-0 flex flex-col">
        {/* Honest offline alert (only when actually offline) */}
        {isOffline && (
          <div
            role="status"
            aria-live="polite"
            className="bg-[#193C31] text-white px-4 py-2 text-xs flex items-center justify-center gap-2 no-print"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.status.offline}</span>
          </div>
        )}

        {/* Discreet inline disclosure bar for synthetic demo mode (never loud/blocking) */}
        {isDemoPreview && (
          <div className="border-b border-[#D8DED3] bg-[#F4F3EC] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#586B60] no-print">
            <span>
              {hasUnsavedPreviewChanges ? t.status.demoUnsaved : t.status.demoQuiet}
            </span>
            <div className="flex items-center gap-3">
              {hasUnsavedPreviewChanges && (
                <button
                  type="button"
                  onClick={resetDemoPreview}
                  className="inline-flex items-center gap-1 font-medium text-[#193C31] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{t.nav.resetDemo}</span>
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => handleGo('auth')}
                  className="font-medium text-[#193C31] underline underline-offset-4"
                >
                  {t.nav.signIn}
                </button>
              )}
            </div>
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-12 min-w-0 focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Compact Fixed Mobile Bottom Navigation (5 items: Overview, Analysis, Auditor, Actions, More) */}
      <nav
        aria-label="Mobile primary navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF] border-t border-[#D8DED3] grid grid-cols-5 pt-1 atlas-mobile-nav-pad no-print"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleGo(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors duration-100 ${
                active ? 'text-[#193C31]' : 'text-[#586B60]'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? 'text-[#193C31] stroke-[2.2]' : 'text-[#648575]'}`}
                aria-hidden="true"
              />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors duration-100 ${
            isMoreActive || moreOpen ? 'text-[#193C31]' : 'text-[#586B60]'
          }`}
        >
          <MoreHorizontal
            className={`h-5 w-5 ${isMoreActive || moreOpen ? 'text-[#193C31]' : 'text-[#648575]'}`}
            aria-hidden="true"
          />
          <span className="truncate max-w-full">{t.nav.more}</span>
        </button>
      </nav>

      {/* Accessible Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-[#222925]/45 no-print"
          role="dialog"
          aria-modal="true"
          id="mobile-more-sheet"
          aria-label="More destinations and settings"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full rounded-t-2xl bg-[#FFFFFF] border-t border-[#D8DED3] p-5 space-y-4 atlas-sheet-up atlas-mobile-nav-pad max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#D8DED3] pb-3">
              <div>
                <p className="text-sm font-semibold text-[#193C31]">{bundle.site.name}</p>
                <p className="text-xs text-[#586B60]">
                  {isDemoPreview ? 'Synthetic demo preview' : user?.email ?? ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t.nav.closeMenu}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#586B60] hover:bg-[#F4F3EC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1">
              {(
                [
                  { id: 'reports' as const, label: t.nav.reports, icon: FileText },
                  { id: 'learn' as const, label: t.nav.learn, icon: BookOpen },
                  { id: 'settings' as const, label: t.nav.settings, icon: Settings },
                  { id: 'landing' as const, label: t.nav.backHome, icon: ArrowLeft },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleGo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[48px] px-3 rounded-lg text-sm font-medium flex items-center gap-3 ${
                      active
                        ? 'bg-[#E2EBD6] text-[#193C31]'
                        : 'text-[#222925] hover:bg-[#F4F3EC]'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#648575]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Workspace / Demo switching */}
            {user && emailVerified && sites.length > 0 && (
              <div className="border-t border-[#D8DED3] pt-3 space-y-2">
                {isDemoPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      useRealWorkspaceMode();
                      setMoreOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#E2EBD6] text-xs font-medium text-[#193C31] text-left"
                  >
                    Return to {t.nav.yourWorkspace}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleGo('onboarding')}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#D8DED3] text-xs font-medium text-[#193C31] inline-flex items-center gap-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.nav.addWorkspace}</span>
                  </button>
                )}
              </div>
            )}

            {/* Language toggle */}
            <div className="border-t border-[#D8DED3] pt-3 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#586B60]">{t.status.language}</span>
              <div className="inline-flex rounded-lg border border-[#D8DED3] bg-[#F4F3EC] p-0.5">
                <button
                  type="button"
                  aria-pressed={language === 'en'}
                  onClick={() => setLanguage('en')}
                  className={`min-h-[38px] px-3 rounded-md text-xs font-medium ${
                    language === 'en' ? 'bg-white text-[#193C31]' : 'text-[#586B60]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  aria-pressed={language === 'hi'}
                  onClick={() => setLanguage('hi')}
                  className={`min-h-[38px] px-3 rounded-md text-xs font-medium ${
                    language === 'hi' ? 'bg-white text-[#193C31]' : 'text-[#586B60]'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>

            {user && (
              <button
                type="button"
                onClick={async () => {
                  setMoreOpen(false);
                  await signOut();
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D8DED3] text-sm font-medium text-[#991B1B] inline-flex items-center justify-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.nav.signOut}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
