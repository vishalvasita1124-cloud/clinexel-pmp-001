import React from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  CalendarClock,
  MessageSquareWarning,
  ShieldAlert,
  Cpu,
  ClipboardCheck,
  AlertTriangle,
  FolderLock,
  Lock,
  BarChart3,
  History,
  FileSpreadsheet,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { NavSection, UserAccount } from '../types';

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  users: UserAccount[];
  currentUser: UserAccount | null;
  onSwitchUser: (userId: string) => void;
  children: React.ReactNode;
}

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: NavSection; title: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    label: 'Command Center',
    items: [
      { id: 'dashboard', title: 'Live Dashboard', icon: LayoutDashboard },
      { id: 'sites', title: 'Site Master & EC', icon: Building2 },
    ],
  },
  {
    label: 'EDC & Follow-up',
    items: [
      { id: 'patients', title: 'Patients & Profile', icon: Users },
      { id: 'followups', title: 'Auto Follow-ups', icon: CalendarClock },
      { id: 'queries', title: 'Query Management', icon: MessageSquareWarning },
      { id: 'devices', title: 'Devices & IFU (8)', icon: Cpu },
    ],
  },
  {
    label: 'Safety & Quality',
    items: [
      { id: 'safety', title: 'AE/SAE & Incident', icon: ShieldAlert },
      { id: 'monitoring', title: 'CRA Monitoring & SDV', icon: ClipboardCheck },
      { id: 'deviations', title: 'Deviations & CAPA', icon: AlertTriangle },
      { id: 'documents', title: 'eTMF & Documents', icon: FolderLock },
    ],
  },
  {
    label: 'Governance & Stats',
    items: [
      { id: 'locks', title: 'Freeze & DB Lock', icon: Lock },
      { id: 'reports', title: 'Biostats & Export', icon: BarChart3 },
      { id: 'audit', title: 'Audit Trail', icon: History },
      { id: 'phase0', title: 'Phase 0 RTM & Gaps', icon: FileSpreadsheet },
    ],
  },
];

export const Layout: React.FC<LayoutProps> = ({
  activeSection,
  onNavigate,
  users,
  currentUser,
  onSwitchUser,
  children,
}) => {
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="no-print w-64 bg-navy-900 text-slate-100 flex flex-col shrink-0 border-r border-navy-800 shadow-lg">
        <div className="px-5 py-4 border-b border-navy-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 font-bold text-sm">
              PMP
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white leading-tight">
                PMP – CRMS
              </h1>
              <p className="text-[11px] text-teal-300 font-medium">Clinexel-PMP-001 v2.0</p>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-slate-400 bg-navy-800/80 rounded-md px-2.5 py-1.5 border border-slate-700/60">
            <div className="flex justify-between">
              <span>CTRI:</span>
              <span className="text-slate-200 font-mono">2024/09/073861</span>
            </div>
            <div className="flex justify-between mt-0.5">
              <span>Sponsor:</span>
              <span className="text-slate-200 truncate max-w-[130px]" title="Purple MicroPort Cardiovascular Pvt. Ltd.">
                Purple MicroPort
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onNavigate(item.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                        active
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                        {item.title}
                      </span>
                      {active && <ChevronRight className="w-3.5 h-3.5 opacity-80" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-navy-800 bg-navy-900/90 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>21 CFR Part 11 Audit Active</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">
            CRO: Clinexel Life Sciences Pvt. Ltd.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-200">
              PMCF / PASS Registry
            </span>
            <p className="text-xs text-slate-500 truncate hidden md:block">
              Biodegradable Polymer Sirolimus Eluting Coronary Stent System • 60-Month Follow-up • Target: 1,500
            </p>
          </div>

          <div className="flex items-center gap-3">
            {currentUser && (
              <div className="hidden sm:flex items-center gap-2 text-xs">
                <span
                  className={`px-2 py-0.5 rounded-full font-medium border ${
                    currentUser.can_access_pii
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {currentUser.can_access_pii ? 'PII Authorized' : 'PII Masked'}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-medium text-slate-500 hidden lg:inline">Active Role:</label>
              <select
                value={currentUser?.id || 'USR-01'}
                onChange={(e) => onSwitchUser(e.target.value)}
                className="text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.role} — {u.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
};
