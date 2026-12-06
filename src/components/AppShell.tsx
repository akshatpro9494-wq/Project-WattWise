import React from 'react';
import { BarChart3, SlidersHorizontal } from 'lucide-react';
import type { AppRoute, WorkspaceMode } from '../types/energy';

interface AppShellProps {
  route: Exclude<AppRoute, 'landing'>;
  mode: WorkspaceMode;
  onNavigate: (route: AppRoute) => void;
  onModeChange: (mode: WorkspaceMode) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: Exclude<AppRoute, 'landing'>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'auditor', label: 'Virtual auditor', icon: SlidersHorizontal },
];

export const AppShell: React.FC<AppShellProps> = ({
  route,
  mode,
  onNavigate,
  onModeChange,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#F4F3EC] text-[#222925] flex flex-col lg:flex-row">
      {/* Desktop sidebar (~248px) */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col bg-[#FFFFFF] border-r border-[#D8DED3] px-6 py-8 justify-between">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-left text-2xl font-semibold tracking-tight text-[#193C31] min-h-[44px] flex items-center rounded-[8px] focus-visible:outline-2 focus-visible:outline-[#193C31]"
          >
            wattwise.
          </button>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[#586B60]">
              Demo workspace
            </p>
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]"
              role="group"
              aria-label="Workspace mode"
            >
              <button
                type="button"
                onClick={() => onModeChange('school')}
                className={`min-h-[44px] rounded-[6px] text-sm font-medium transition-colors ${
                  mode === 'school'
                    ? 'bg-[#193C31] text-[#FFFFFF]'
                    : 'text-[#586B60] hover:text-[#222925]'
                }`}
              >
                School
              </button>
              <button
                type="button"
                onClick={() => onModeChange('household')}
                className={`min-h-[44px] rounded-[6px] text-sm font-medium transition-colors ${
                  mode === 'household'
                    ? 'bg-[#193C31] text-[#FFFFFF]'
                    : 'text-[#586B60] hover:text-[#222925]'
                }`}
              >
                Household
              </button>
            </div>
          </div>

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
                  className={`w-full min-h-[44px] px-3 rounded-[8px] flex items-center gap-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E2EBD6] text-[#193C31]'
                      : 'text-[#586B60] hover:bg-[#F4F3EC] hover:text-[#222925]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-[#D8DED3]">
          <p className="text-xs text-[#586B60] leading-relaxed">
            P0 foundation · Synthetic demonstration mode. No hardware required.
          </p>
        </div>
      </aside>

      {/* Compact mobile navigation */}
      <header className="lg:hidden bg-[#FFFFFF] border-b border-[#D8DED3] px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-xl font-semibold tracking-tight text-[#193C31] min-h-[44px] flex items-center rounded-[8px]"
          >
            wattwise.
          </button>

          <div
            className="inline-flex p-1 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]"
            role="group"
            aria-label="Workspace mode"
          >
            <button
              type="button"
              onClick={() => onModeChange('school')}
              className={`min-h-[36px] px-3 rounded-[6px] text-xs font-medium transition-colors ${
                mode === 'school'
                  ? 'bg-[#193C31] text-[#FFFFFF]'
                  : 'text-[#586B60]'
              }`}
            >
              School
            </button>
            <button
              type="button"
              onClick={() => onModeChange('household')}
              className={`min-h-[36px] px-3 rounded-[6px] text-xs font-medium transition-colors ${
                mode === 'household'
                  ? 'bg-[#193C31] text-[#FFFFFF]'
                  : 'text-[#586B60]'
              }`}
            >
              Household
            </button>
          </div>
        </div>

        <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] px-3 rounded-[8px] flex items-center justify-center gap-2 text-sm font-medium border transition-colors ${
                  isActive
                    ? 'bg-[#E2EBD6] border-[#648575] text-[#193C31]'
                    : 'bg-[#FFFFFF] border-[#D8DED3] text-[#586B60]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main content */}
      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
        <div className="max-w-5xl mx-auto">{children}</div>
      </main>
    </div>
  );
};
