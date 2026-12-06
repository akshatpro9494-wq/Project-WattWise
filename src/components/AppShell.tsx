import React from 'react';
import {
  BarChart3,
  LineChart,
  LogIn,
  LogOut,
  RotateCcw,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute, WorkspaceMode } from '../types/energy';

type ShellRoute = 'overview' | 'analysis' | 'auditor' | 'settings';

interface AppShellProps {
  route: ShellRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: ShellRoute;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Overview', icon: BarChart3 },
  { id: 'analysis', label: 'Energy analysis', mobileLabel: 'Analysis', icon: LineChart },
  { id: 'auditor', label: 'Virtual auditor', mobileLabel: 'Auditor', icon: SlidersHorizontal },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({ route, onNavigate, children }) => {
  const {
    user,
    sites,
    bundle,
    supabaseConfigured,
    isDemoPreview,
    demoMode,
    hasUnsavedPreviewChanges,
    switchToDemoMode,
    useRealWorkspaceMode,
    resetDemoPreview,
    selectSite,
    signOut,
  } = useWorkspace();

  const handleDemoToggle = (nextMode: WorkspaceMode) => {
    switchToDemoMode(nextMode);
  };

  return (
    <div className="min-h-screen bg-[#F4F3EC] text-[#222925] flex flex-col lg:flex-row">
      {/* Desktop sidebar (~248px) */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col bg-[#FFFFFF] border-r border-[#D8DED3] px-6 py-8 justify-between">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-left text-2xl font-semibold tracking-tight text-[#193C31] min-h-[44px] flex items-center rounded-[8px] whitespace-nowrap"
          >
            wattwise.
          </button>

          {/* Workspace context block */}
          {isDemoPreview ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#586B60]">Demo workspace (unsaved)</p>
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]"
                role="group"
                aria-label="Demonstration workspace mode"
              >
                <button
                  type="button"
                  onClick={() => handleDemoToggle('school')}
                  className={`min-h-[44px] rounded-[6px] text-sm font-medium transition-colors whitespace-nowrap ${
                    demoMode === 'school'
                      ? 'bg-[#193C31] text-[#FFFFFF]'
                      : 'text-[#586B60] hover:text-[#222925]'
                  }`}
                >
                  School
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoToggle('household')}
                  className={`min-h-[44px] rounded-[6px] text-sm font-medium transition-colors whitespace-nowrap ${
                    demoMode === 'household'
                      ? 'bg-[#193C31] text-[#FFFFFF]'
                      : 'text-[#586B60] hover:text-[#222925]'
                  }`}
                >
                  Household
                </button>
              </div>
              {user && sites.length > 0 && (
                <button
                  type="button"
                  onClick={useRealWorkspaceMode}
                  className="text-xs font-medium text-[#193C31] hover:underline underline-offset-2 pt-1"
                >
                  Return to my workspace
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="sidebar-site-select" className="block text-xs font-medium text-[#586B60]">
                Workspace ({bundle.site.siteType})
              </label>
              {sites.length > 1 ? (
                <select
                  id="sidebar-site-select"
                  value={bundle.site.id}
                  onChange={(e) => void selectSite(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#F4F3EC] text-sm font-medium text-[#193C31]"
                >
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2.5 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]">
                  <p className="text-sm font-semibold text-[#193C31] truncate">{bundle.site.name}</p>
                </div>
              )}
              <button
                type="button"
                onClick={() => switchToDemoMode(demoMode)}
                className="text-xs text-[#586B60] hover:text-[#193C31] hover:underline underline-offset-2 pt-0.5"
              >
                Explore synthetic demo
              </button>
            </div>
          )}

          {/* Primary navigation (only functional P1A destinations) */}
          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3 rounded-[8px] flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#E2EBD6] text-[#193C31]'
                      : 'text-[#586B60] hover:bg-[#F4F3EC] hover:text-[#222925]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account footer */}
        <div className="pt-6 border-t border-[#D8DED3] space-y-3">
          {user ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#222925] truncate" title={user.email ?? ''}>
                {user.email ?? 'Signed-in account'}
              </p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[#D8DED3] text-xs font-medium text-[#586B60] hover:text-[#193C31] hover:bg-[#F4F3EC] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#F4F3EC] text-xs font-medium text-[#193C31] hover:bg-[#E2EBD6] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{supabaseConfigured ? 'Sign in' : 'Connect / Sign in'}</span>
            </button>
          )}
          <p className="text-xs text-[#586B60] leading-relaxed">
            Software-only analysis · No hardware or live meters required.
          </p>
        </div>
      </aside>

      {/* Compact mobile navigation (non-bloated, <=15% viewport budget) */}
      <header className="lg:hidden bg-[#FFFFFF] border-b border-[#D8DED3] px-4 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-xl font-semibold tracking-tight text-[#193C31] min-h-[44px] flex items-center rounded-[8px] whitespace-nowrap shrink-0"
          >
            wattwise.
          </button>

          <div className="flex items-center gap-2 min-w-0">
            {isDemoPreview ? (
              <div
                className="inline-flex p-0.5 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]"
                role="group"
                aria-label="Demonstration workspace mode"
              >
                <button
                  type="button"
                  onClick={() => handleDemoToggle('school')}
                  className={`min-h-[36px] px-2.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap ${
                    demoMode === 'school'
                      ? 'bg-[#193C31] text-[#FFFFFF]'
                      : 'text-[#586B60]'
                  }`}
                >
                  School
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoToggle('household')}
                  className={`min-h-[36px] px-2.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap ${
                    demoMode === 'household'
                      ? 'bg-[#193C31] text-[#FFFFFF]'
                      : 'text-[#586B60]'
                  }`}
                >
                  Home
                </button>
              </div>
            ) : (
              <span className="text-xs font-medium text-[#193C31] truncate max-w-[130px]">
                {bundle.site.name}
              </span>
            )}

            {!user && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="min-h-[36px] px-2.5 rounded-[6px] border border-[#D8DED3] text-xs font-medium text-[#193C31] whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </div>

        <nav aria-label="Mobile navigation" className="grid grid-cols-4 gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] px-1.5 rounded-[8px] flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] sm:text-xs font-medium border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E2EBD6] border-[#648575] text-[#193C31]'
                    : 'bg-[#FFFFFF] border-[#D8DED3] text-[#586B60]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main content area */}
      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Honest unsaved in-memory preview strip (only shown in demo preview when relevant) */}
          {isDemoPreview && (hasUnsavedPreviewChanges || !supabaseConfigured) && (
            <div
              role="status"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-[8px] bg-[#FFFFFF] border border-[#D8DED3] text-xs text-[#586B60]"
            >
              <p className="leading-relaxed">
                <strong className="text-[#193C31]">
                  {hasUnsavedPreviewChanges
                    ? 'Unsaved preview changes:'
                    : 'Interactive demo preview:'}
                </strong>{' '}
                {hasUnsavedPreviewChanges
                  ? 'Edits stay in memory only and reset when you reload. Nothing has been saved to a database.'
                  : !supabaseConfigured
                    ? 'Supabase is not configured in this environment, so edits run as an unsaved in-memory preview.'
                    : 'Browsing synthetic demonstration data without an account.'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {hasUnsavedPreviewChanges && (
                  <button
                    type="button"
                    onClick={resetDemoPreview}
                    className="min-h-[36px] px-3 rounded-[6px] border border-[#D8DED3] bg-[#F4F3EC] text-[#193C31] font-medium inline-flex items-center gap-1.5 hover:bg-[#E2EBD6] whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset demo</span>
                  </button>
                )}
                {!user && (
                  <button
                    type="button"
                    onClick={() => onNavigate('auth')}
                    className="min-h-[36px] px-3 rounded-[6px] text-[#193C31] font-medium hover:underline underline-offset-2 whitespace-nowrap"
                  >
                    {supabaseConfigured ? 'Sign in to save' : 'Setup info'}
                  </button>
                )}
              </div>
            </div>
          )}

          {children}
        </div>
      </main>
    </div>
  );
};
