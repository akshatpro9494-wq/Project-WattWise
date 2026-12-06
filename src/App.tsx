import { useState } from 'react';
import { AppShell } from './components/AppShell';
import { VirtualAuditor } from './features/calculator/VirtualAuditor';
import { OverviewDashboard } from './features/dashboard/OverviewDashboard';
import { LandingPage } from './features/landing/LandingPage';
import type { AppRoute, WorkspaceMode } from './types/energy';

export function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [mode, setMode] = useState<WorkspaceMode>('school');

  const handleEnterWorkspace = (
    targetRoute: Exclude<AppRoute, 'landing'>,
    selectedMode: WorkspaceMode
  ) => {
    setMode(selectedMode);
    setRoute(targetRoute);
  };

  if (route === 'landing') {
    return <LandingPage mode={mode} onEnterWorkspace={handleEnterWorkspace} />;
  }

  return (
    <AppShell
      route={route}
      mode={mode}
      onNavigate={setRoute}
      onModeChange={setMode}
    >
      {route === 'overview' ? (
        <OverviewDashboard mode={mode} onNavigate={setRoute} />
      ) : (
        <VirtualAuditor />
      )}
    </AppShell>
  );
}

export default App;
