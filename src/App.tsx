import React, { useEffect, useState } from 'react';
import { apiFetch, setApiUserId } from './lib/api';
import { NavFilter, NavSection, UserAccount } from './types';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { SitesPage } from './pages/SitesPage';
import { PatientsPage } from './pages/PatientsPage';
import { FollowupsPage } from './pages/FollowupsPage';
import { QueriesPage } from './pages/QueriesPage';
import { SafetyPage } from './pages/SafetyPage';
import {
  DevicesPage,
  MonitoringPage,
  DeviationsPage,
  DocumentsPage,
  LocksPage,
  ReportsPage,
  AuditTrailPage,
  Phase0Page,
} from './pages/OperationsPages';

export function App() {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [filter, setFilter] = useState<NavFilter | undefined>(undefined);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadUsers = () => {
    apiFetch<{ users: UserAccount[]; currentUser: UserAccount }>('/api/users')
      .then((res) => {
        setUsers(res.users);
        setCurrentUser(res.currentUser);
      })
      .catch(() => {});
  };

  useEffect(loadUsers, []);

  const handleSwitchUser = async (userId: string) => {
    setApiUserId(userId);
    await apiFetch('/api/auth/switch', { method: 'POST', body: JSON.stringify({ userId }) }).catch(() => {});
    loadUsers();
    setRefreshKey((k) => k + 1);
  };

  const handleNavigate = (next: NavSection, nextFilter?: NavFilter) => {
    setSection(next);
    setFilter(nextFilter);
  };

  return (
    <Layout
      activeSection={section}
      onNavigate={(s) => handleNavigate(s)}
      users={users}
      currentUser={currentUser}
      onSwitchUser={handleSwitchUser}
    >
      <div key={refreshKey}>
        {section === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
        {section === 'sites' && <SitesPage />}
        {section === 'patients' && <PatientsPage initialFilter={filter} />}
        {section === 'followups' && <FollowupsPage initialFilter={filter} />}
        {section === 'queries' && <QueriesPage initialFilter={filter} />}
        {section === 'safety' && <SafetyPage initialFilter={filter} />}
        {section === 'devices' && <DevicesPage />}
        {section === 'monitoring' && <MonitoringPage />}
        {section === 'deviations' && <DeviationsPage />}
        {section === 'documents' && <DocumentsPage />}
        {section === 'locks' && <LocksPage />}
        {section === 'reports' && <ReportsPage />}
        {section === 'audit' && <AuditTrailPage />}
        {section === 'phase0' && <Phase0Page />}
      </div>
    </Layout>
  );
}

export default App;
