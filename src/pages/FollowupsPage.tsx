import React, { useEffect, useState } from 'react';
import { PhoneCall, Play, Calendar, List, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { NavFilter } from '../types';
import { EdcModal } from './EdcModal';

const TABS = [
  { id: 'all', label: 'All Scheduled' },
  { id: 'today', label: "Today's Follow-ups" },
  { id: 'upcoming7', label: 'Upcoming 7d' },
  { id: 'upcoming30', label: 'Upcoming 30d' },
  { id: 'window', label: 'Within Window' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'missed', label: 'Missed' },
  { id: 'callbacks', label: 'Pending Callbacks' },
  { id: 'completed', label: 'Completed' },
];

export const FollowupsPage: React.FC<{ initialFilter?: NavFilter }> = ({ initialFilter }) => {
  const [visits, setVisits] = useState<Array<Record<string, any>>>([]);
  const [tab, setTab] = useState(initialFilter?.tab || 'all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [edcVisitId, setEdcVisitId] = useState<string | null>(null);
  const [callVisit, setCallVisit] = useState<Record<string, any> | null>(null);
  const [callForm, setCallForm] = useState({ outcome: 'Connected', notes: '', followup_required: false, next_callback_datetime: '' });
  const [err, setErr] = useState('');

  const load = () => {
    apiFetch<Array<Record<string, any>>>('/api/followups').then(setVisits).catch((e) => setErr(e.message));
  };
  useEffect(load, []);

  const today = new Date().toISOString().split('T')[0];
  const in7 = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

  const filtered = visits.filter((v) => {
    const done = v.visit_status === 'Completed' || v.visit_status === 'Missed';
    if (tab === 'today') return v.target_date === today && !done;
    if (tab === 'upcoming7') return v.target_date > today && v.target_date <= in7 && !done;
    if (tab === 'upcoming30') return v.target_date > today && v.target_date <= in30 && !done;
    if (tab === 'window') return today >= v.window_open_date && today <= v.window_close_date && !done;
    if (tab === 'overdue') return v.window_close_date < today && !done;
    if (tab === 'missed') return v.visit_status === 'Missed';
    if (tab === 'callbacks') return Boolean(v.next_callback_date) && !done;
    if (tab === 'completed') return v.visit_status === 'Completed';
    return true;
  });

  const handleLogCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callVisit) return;
    try {
      await apiFetch(`/api/followups/${callVisit.id}/calls`, {
        method: 'POST',
        body: JSON.stringify(callForm),
      });
      setCallVisit(null);
      load();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Failed to log call');
    }
  };

  const handleMarkMissed = async (visitId: string) => {
    const reason = prompt('Enter reason for missed visit (protocol requires min 2 call attempts):');
    if (!reason) return;
    await apiFetch(`/api/followups/${visitId}/miss`, { method: 'POST', body: JSON.stringify({ missed_reason: reason }) });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Automatic Follow-up Management (Live-Connected to EDC)</h2>
          <p className="text-xs text-slate-500">Clicking Start Follow-up opens the exact authoritative Visit eCRF. All dates anchored to Index Implantation Date.</p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1">
          <button onClick={() => setViewMode('list')} className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 ${viewMode === 'list' ? 'bg-teal-600 text-white' : 'text-slate-600'}`}>
            <List className="w-3.5 h-3.5" /> List
          </button>
          <button onClick={() => setViewMode('calendar')} className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 ${viewMode === 'calendar' ? 'bg-teal-600 text-white' : 'text-slate-600'}`}>
            <Calendar className="w-3.5 h-3.5" /> Timeline
          </button>
        </div>
      </div>

      {err && <div className="p-3 bg-rose-50 text-rose-700 rounded-lg text-xs">{err}</div>}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === t.id ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {viewMode === 'list' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Participant</th>
                <th className="px-4 py-3 font-semibold">Visit</th>
                <th className="px-4 py-3 font-semibold">Target & Window</th>
                <th className="px-4 py-3 font-semibold">Calls / Contact</th>
                <th className="px-4 py-3 font-semibold">Status & EDC %</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((v) => {
                const isOverdue = v.window_close_date < today && v.visit_status !== 'Completed' && v.visit_status !== 'Missed';
                return (
                  <tr key={v.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-navy-900">{v.participant_id || v.screening_id}</div>
                      <div className="text-[11px] text-slate-500">{v.site_code} • {v.full_name} ({v.primary_phone})</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{v.visit_number} — {v.visit_name}</div>
                      <div className="text-[11px] text-slate-500">Mode: {v.visit_mode || 'Pending'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <div className={isOverdue ? 'text-rose-600 font-bold' : 'text-slate-800'}>{v.target_date}</div>
                      <div className="text-[11px] text-slate-400">{v.window_open_date} → {v.window_close_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>Attempts: <span className="font-bold">{v.call_attempts}</span></div>
                      <div className="text-[11px] text-slate-500">{v.contact_status}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        v.visit_status === 'Completed' ? 'bg-emerald-50 text-emerald-700' : isOverdue ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        {v.visit_status} ({v.edc_completion_pct}%)
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEdcVisitId(v.id)}
                          className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold hover:bg-teal-700 flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Start Follow-up
                        </button>
                        <button
                          onClick={() => setCallVisit(v)}
                          className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 flex items-center gap-1"
                        >
                          <PhoneCall className="w-3 h-3" /> Log Call
                        </button>
                        {v.visit_status !== 'Completed' && v.visit_status !== 'Missed' && (
                          <button
                            onClick={() => handleMarkMissed(v.id)}
                            title="Mark Missed"
                            className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {filtered.map((v) => (
            <div key={v.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 text-xs">
              <div className="flex justify-between font-bold">
                <span className="font-mono text-navy-900">{v.participant_id}</span>
                <span className="text-teal-700">{v.visit_number}</span>
              </div>
              <div className="text-slate-600">Target: <span className="font-mono">{v.target_date}</span></div>
              <div className="text-slate-500">Status: {v.visit_status} ({v.edc_completion_pct}%)</div>
              <button onClick={() => setEdcVisitId(v.id)} className="w-full py-1.5 rounded bg-teal-600 text-white font-semibold">
                Open Linked eCRF
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Log Call Modal */}
      {callVisit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleLogCall} className="bg-white rounded-xl border border-slate-200 p-5 w-full max-w-md space-y-3 text-xs shadow-xl">
            <h3 className="text-sm font-bold text-navy-900">
              Log Call Attempt #{Number(callVisit.call_attempts) + 1} — {callVisit.participant_id} ({callVisit.visit_number})
            </h3>
            <select value={callForm.outcome} onChange={(e) => setCallForm({ ...callForm, outcome: e.target.value })} className="w-full border rounded-lg p-2">
              {['Connected', 'No answer', 'Busy', 'Switched off', 'Unreachable', 'Wrong number', 'Callback requested', 'Refused', 'Hospitalized', 'Relocated', 'Family member contacted', 'Death reported', 'Other'].map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <textarea placeholder="Call notes..." value={callForm.notes} onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })} className="w-full border rounded-lg p-2" rows={3} />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={callForm.followup_required} onChange={(e) => setCallForm({ ...callForm, followup_required: e.target.checked })} />
              <span>Schedule Callback</span>
            </label>
            {callForm.followup_required && (
              <input type="datetime-local" value={callForm.next_callback_datetime} onChange={(e) => setCallForm({ ...callForm, next_callback_datetime: e.target.value })} className="w-full border rounded-lg p-2" />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCallVisit(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-teal-600 text-white rounded-lg font-semibold">Save Call Log</button>
            </div>
          </form>
        </div>
      )}

      {edcVisitId && (
        <EdcModal
          visitId={edcVisitId}
          onClose={() => setEdcVisitId(null)}
          onSaved={load}
        />
      )}
    </div>
  );
};
