import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  Building2,
  Users,
  CalendarClock,
  MessageSquareWarning,
  ShieldAlert,
  FileCheck2,
  Lock,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartPulse,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { NavFilter, NavSection } from '../types';

interface DashboardData {
  kpis: Record<string, number>;
  charts: {
    siteRecruitment: Array<{ site_code: string; hospital_name: string; enrolled: number; enrolment_target: number }>;
    disposition: Array<{ status: string; count: number }>;
    visitCompletion: Array<{ visit_number: string; completed: number; pending: number; missed: number }>;
    queryByStatus: Array<{ status: string; count: number }>;
  };
}

interface DashboardPageProps {
  onNavigate: (section: NavSection, filter?: NavFilter) => void;
}

const COLORS = ['#0d9488', '#0284c7', '#f59e0b', '#e11d48', '#6366f1', '#64748b'];

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 bg-rose-50 text-rose-700 rounded-lg text-sm">{error}</div>;
  if (!data) return <div className="p-8 text-center text-slate-500 text-sm">Loading live clinical study metrics...</div>;

  const { kpis, charts } = data;
  const progressPct = Math.min(100, Number(((kpis.totalEnrolled / kpis.enrolmentTarget) * 100).toFixed(2)));

  const kpiGroups = [
    {
      title: 'Sites & Recruitment',
      cards: [
        { label: 'Total Study Sites', val: kpis.totalSites, icon: Building2, tone: 'slate', go: () => onNavigate('sites') },
        { label: 'Active Sites', val: kpis.activeSites, icon: CheckCircle2, tone: 'teal', go: () => onNavigate('sites', { status: 'Active' }) },
        { label: 'Pending Site Approvals', val: kpis.pendingSiteApprovals, icon: Clock, tone: 'amber', go: () => onNavigate('sites', { status: 'Pending Approval' }) },
        { label: 'Total Screened', val: kpis.totalScreened, icon: Users, tone: 'slate', go: () => onNavigate('patients') },
        { label: 'Eligible Patients', val: kpis.eligiblePatients, icon: CheckCircle2, tone: 'teal', go: () => onNavigate('patients', { status: 'Active' }) },
        { label: 'Screen Failures', val: kpis.screenFailures, icon: AlertTriangle, tone: 'rose', go: () => onNavigate('patients', { status: 'Screen Failure' }) },
        { label: 'Provisionally Enrolled', val: kpis.provisionallyEnrolled, icon: Activity, tone: 'amber', go: () => onNavigate('patients') },
        { label: 'Total Enrolled / 1500', val: `${kpis.totalEnrolled} / 1500`, icon: Users, tone: 'teal', go: () => onNavigate('patients') },
      ],
    },
    {
      title: 'Participant Disposition',
      cards: [
        { label: 'Active Participants', val: kpis.activeParticipants, icon: Activity, tone: 'teal', go: () => onNavigate('patients', { status: 'Active' }) },
        { label: 'Withdrawn Patients', val: kpis.withdrawnPatients, icon: AlertTriangle, tone: 'amber', go: () => onNavigate('patients', { status: 'Consent Withdrawn' }) },
        { label: 'Lost to Follow-up', val: kpis.lostToFollowUp, icon: Clock, tone: 'rose', go: () => onNavigate('patients', { status: 'Lost to Follow-up' }) },
        { label: 'Deaths', val: kpis.deaths, icon: HeartPulse, tone: 'rose', go: () => onNavigate('patients', { status: 'Deceased' }) },
        { label: 'Study Completions', val: kpis.studyCompletions, icon: CheckCircle2, tone: 'teal', go: () => onNavigate('patients', { status: 'Study Completed' }) },
      ],
    },
    {
      title: 'Follow-up Operations',
      cards: [
        { label: "Today's Follow-ups", val: kpis.todaysFollowups, icon: CalendarClock, tone: 'teal', go: () => onNavigate('followups', { tab: 'today' }) },
        { label: 'Upcoming (30d)', val: kpis.upcomingFollowups, icon: CalendarClock, tone: 'slate', go: () => onNavigate('followups', { tab: 'upcoming30' }) },
        { label: 'Within Visit Window', val: kpis.withinVisitWindow, icon: CheckCircle2, tone: 'teal', go: () => onNavigate('followups', { tab: 'window' }) },
        { label: 'Overdue Follow-ups', val: kpis.overdueFollowups, icon: AlertTriangle, tone: 'rose', go: () => onNavigate('followups', { tab: 'overdue' }) },
        { label: 'Missed Visits', val: kpis.missedVisits, icon: AlertTriangle, tone: 'amber', go: () => onNavigate('followups', { tab: 'missed' }) },
        { label: 'Pending Callbacks', val: kpis.pendingCallbacks, icon: Clock, tone: 'amber', go: () => onNavigate('followups', { tab: 'callbacks' }) },
      ],
    },
    {
      title: 'EDC, Queries & Safety',
      cards: [
        { label: 'Incomplete eCRFs', val: kpis.incompleteEcrfs, icon: FileCheck2, tone: 'amber', go: () => onNavigate('followups') },
        { label: 'Submitted / Signed eCRFs', val: kpis.submittedEcrfs, icon: FileCheck2, tone: 'teal', go: () => onNavigate('followups') },
        { label: 'Open Queries', val: kpis.openQueries, icon: MessageSquareWarning, tone: 'rose', go: () => onNavigate('queries', { status: 'Open' }) },
        { label: 'Answered Queries', val: kpis.answeredQueries, icon: MessageSquareWarning, tone: 'amber', go: () => onNavigate('queries', { status: 'Answered' }) },
        { label: 'Overdue Queries', val: kpis.overdueQueries, icon: Clock, tone: 'rose', go: () => onNavigate('queries') },
        { label: 'Pending PI Signatures', val: kpis.pendingPiSignatures, icon: FileCheck2, tone: 'amber', go: () => onNavigate('monitoring') },
        { label: 'Pending SDV', val: kpis.pendingSdv, icon: FileCheck2, tone: 'amber', go: () => onNavigate('monitoring') },
        { label: 'Total AE / SAE', val: `${kpis.totalAe} / ${kpis.totalSae}`, icon: ShieldAlert, tone: 'rose', go: () => onNavigate('safety') },
        { label: 'Device-Related Events', val: kpis.deviceRelatedEvents, icon: ShieldAlert, tone: 'rose', go: () => onNavigate('safety') },
        { label: 'MACE / PoCE Events', val: `${kpis.maceEvents} / ${kpis.poceEvents}`, icon: HeartPulse, tone: 'rose', go: () => onNavigate('safety', { tab: 'endpoints' }) },
        { label: 'Pending Safety Reports', val: kpis.pendingSafetyReports, icon: Clock, tone: 'rose', go: () => onNavigate('safety') },
        { label: 'Protocol Deviations', val: kpis.protocolDeviations, icon: AlertTriangle, tone: 'amber', go: () => onNavigate('deviations') },
        { label: 'Locked Records', val: kpis.lockedRecords, icon: Lock, tone: 'slate', go: () => onNavigate('locks') },
      ],
    },
  ];

  const toneClass: Record<string, string> = {
    teal: 'border-l-4 border-l-teal-500 hover:border-teal-300',
    amber: 'border-l-4 border-l-amber-500 hover:border-amber-300',
    rose: 'border-l-4 border-l-rose-500 hover:border-rose-300',
    slate: 'border-l-4 border-l-slate-400 hover:border-slate-300',
  };

  return (
    <div className="space-y-6">
      {/* Study Enrolment Progress Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-navy-900">
              Clinexel-PMP-001 — Real-Time Clinical Operations Dashboard
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All metrics are queried live from the SQLite clinical database. Click any card to drill down into filtered records.
            </p>
          </div>
          <div className="w-full md:w-80">
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-600">Enrolment Target Progress</span>
              <span className="text-teal-700">{kpis.totalEnrolled} / 1,500 ({progressPct}%)</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-teal-600 rounded-full transition-all" style={{ width: `${Math.max(progressPct, 2)}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Clickable KPI Cards */}
      {kpiGroups.map((grp) => (
        <section key={grp.title}>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">{grp.title}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {grp.cards.map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.label}
                  onClick={c.go}
                  className={`text-left bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm hover:shadow-md transition-all ${toneClass[c.tone]}`}
                >
                  <div className="flex items-center justify-between text-slate-400 mb-1.5">
                    <span className="text-[11px] font-medium text-slate-500 leading-tight">{c.label}</span>
                    <Icon className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="text-xl font-bold text-navy-900">{c.val}</div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {/* Interactive Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-4">Site-wise Recruitment vs Target</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.siteRecruitment}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="site_code" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="enrolled" name="Enrolled" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="enrolment_target" name="Site Target" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-4">Visit Completion Across Protocol Schedule (V0–V7)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.visitCompletion}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="visit_number" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="completed" name="Completed" stackId="a" fill="#0d9488" />
                <Bar dataKey="pending" name="Scheduled / Pending" stackId="a" fill="#0284c7" />
                <Bar dataKey="missed" name="Missed" stackId="a" fill="#e11d48" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-4">Participant Disposition</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={charts.disposition} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={85} label>
                  {charts.disposition.map((_entry, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-4">Query Lifecycle Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.queryByStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Queries" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
