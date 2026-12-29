import React, { useEffect, useState } from 'react';
import { ShieldAlert, HeartPulse, FileText, Printer, Plus, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { NavFilter } from '../types';

function formatCountdown(deadline?: string | null): string {
  if (!deadline) return 'N/A';
  const diffMs = new Date(deadline).getTime() - Date.now();
  const hrs = Math.floor(diffMs / 3600000);
  if (hrs < 0) return `OVERDUE by ${Math.abs(hrs)}h`;
  if (hrs < 48) return `${hrs}h remaining`;
  return `${Math.floor(hrs / 24)}d remaining`;
}

export const SafetyPage: React.FC<{ initialFilter?: NavFilter }> = ({ initialFilter }) => {
  const [data, setData] = useState<{ events: any[]; endpoints: any[]; incidents: any[] }>({ events: [], endpoints: [], incidents: [] });
  const [tab, setTab] = useState<string>(initialFilter?.tab || 'ae');
  const [selectedIncident, setSelectedIncident] = useState<any | null>(null);
  const [showNewAe, setShowNewAe] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [aeForm, setAeForm] = useState({
    participant_record_id: 'PAT-001',
    event_term: '',
    description: '',
    is_serious: false,
    severity: 'Moderate',
    device_relatedness: 'Not related',
    procedure_relatedness: 'Not related',
    outcome: 'Ongoing',
  });
  const [err, setErr] = useState('');

  const load = () => {
    apiFetch<{ events: any[]; endpoints: any[]; incidents: any[] }>('/api/safety').then(setData).catch((e) => setErr(e.message));
    apiFetch<any[]>('/api/participants').then(setPatients).catch(() => {});
  };
  useEffect(load, []);

  const handleCreateAe = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch('/api/safety/ae', { method: 'POST', body: JSON.stringify(aeForm) });
      setShowNewAe(false);
      load();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Failed to log AE');
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Safety (AE/SAE), Endpoints (MACE/PoCE) & Appendix 1 Incident Reports</h2>
          <p className="text-xs text-slate-500">Tracks 24h SAE, 24h DES-associated AE, and 14-day device-related SAE regulatory timers.</p>
        </div>
        <button onClick={() => setShowNewAe(!showNewAe)} className="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Report AE / SAE
        </button>
      </div>

      {err && <div className="p-3 bg-rose-50 text-rose-700 rounded-lg text-xs">{err}</div>}

      {showNewAe && (
        <form onSubmit={handleCreateAe} className="no-print bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <select value={aeForm.participant_record_id} onChange={(e) => setAeForm({ ...aeForm, participant_record_id: e.target.value })} className="border rounded-lg px-3 py-2">
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.participant_id || p.screening_id} ({p.initials})</option>
            ))}
          </select>
          <input required placeholder="Event Term (e.g. Recurrent Angina)" value={aeForm.event_term} onChange={(e) => setAeForm({ ...aeForm, event_term: e.target.value })} className="border rounded-lg px-3 py-2" />
          <select value={aeForm.device_relatedness} onChange={(e) => setAeForm({ ...aeForm, device_relatedness: e.target.value })} className="border rounded-lg px-3 py-2">
            <option value="Not related">Device: Not related</option>
            <option value="Possible">Device: Possible (Triggers 24h/14d)</option>
            <option value="Definite">Device: Definite (Triggers 24h/14d)</option>
          </select>
          <select value={aeForm.severity} onChange={(e) => setAeForm({ ...aeForm, severity: e.target.value })} className="border rounded-lg px-3 py-2">
            <option value="Mild">Mild</option>
            <option value="Moderate">Moderate</option>
            <option value="Severe">Severe</option>
          </select>
          <label className="flex items-center gap-2 font-semibold text-rose-700">
            <input type="checkbox" checked={aeForm.is_serious} onChange={(e) => setAeForm({ ...aeForm, is_serious: e.target.checked })} />
            <span>Serious Adverse Event (SAE — 24h Timer)</span>
          </label>
          <input placeholder="Clinical Description" value={aeForm.description} onChange={(e) => setAeForm({ ...aeForm, description: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewAe(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-1.5 bg-rose-600 text-white rounded-lg font-semibold">Submit Safety Case</button>
          </div>
        </form>
      )}

      <div className="no-print flex gap-2">
        {[
          { id: 'ae', label: `AE / SAE & Timers (${data.events.length})`, icon: ShieldAlert },
          { id: 'endpoints', label: `MACE / PoCE Endpoints (${data.endpoints.length})`, icon: HeartPulse },
          { id: 'incident', label: `Appendix 1 MDMC Incident Reports (${data.incidents.length})`, icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === t.id ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'ae' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="px-4 py-3">Event ID & Patient</th>
                <th className="px-4 py-3">Event Term & Seriousness</th>
                <th className="px-4 py-3">Relatedness</th>
                <th className="px-4 py-3">24h SAE / DES Timer</th>
                <th className="px-4 py-3">14-Day Device SAE</th>
                <th className="px-4 py-3">Review Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.events.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-navy-900">{ev.id}</div>
                    <div className="text-[11px] text-slate-500">{ev.participant_id} ({ev.site_code})</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{ev.event_term}</div>
                    <div className="text-[11px] text-rose-600 font-semibold">{ev.is_serious ? 'SERIOUS (SAE)' : 'Non-Serious'} • {ev.severity}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>Device: <span className="font-semibold">{ev.device_relatedness}</span></div>
                    <div className="text-[11px] text-slate-500">Proc: {ev.procedure_relatedness}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-rose-700 font-semibold">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {formatCountdown(ev.sae_24h_deadline || ev.des_24h_deadline)}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">{formatCountdown(ev.device_sae_14d_deadline)}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold text-[11px]">{ev.safety_review_status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'endpoints' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="px-4 py-3">Endpoint ID</th>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Evaluation Period</th>
                <th className="px-4 py-3">Composite & Component</th>
                <th className="px-4 py-3">Troponin / Supporting</th>
                <th className="px-4 py-3">Adjudication</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.endpoints.map((ep) => (
                <tr key={ep.id}>
                  <td className="px-4 py-3 font-mono font-bold">{ep.id}</td>
                  <td className="px-4 py-3 font-mono">{ep.participant_id} ({ep.site_code})</td>
                  <td className="px-4 py-3">{ep.evaluation_period}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-rose-700">{ep.component_type}</div>
                    <div className="text-[11px] text-slate-500">{ep.endpoint_category} • {ep.vessel_associated}</div>
                  </td>
                  <td className="px-4 py-3">
                    {ep.troponin_multiple_url ? `${ep.troponin_multiple_url}x URL` : '—'}
                    <div className="text-[11px] text-slate-500">{ep.mi_supporting_criteria}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{ep.adjudication_status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'incident' && (
        <div className="space-y-4">
          {data.incidents.map((inc) => {
            const dev = JSON.parse(inc.device_details_json);
            const ev = JSON.parse(inc.event_description_json);
            const pat = JSON.parse(inc.patient_info_json);
            const caus = JSON.parse(inc.causality_investigation_json);
            return (
              <div key={inc.id} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm text-xs space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">
                      APPENDIX 1: MEDICAL DEVICE INCIDENT REPORT FORM — {inc.case_number}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Type: {inc.report_type} (v{inc.version_number}) • MDMC Ref: {inc.mdmc_reference} • Centre: {inc.centre_name}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedIncident(inc);
                      setTimeout(() => window.print(), 100);
                    }}
                    className="no-print px-3 py-1.5 rounded-lg bg-navy-900 text-white font-semibold flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Official Form
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                    <div className="font-bold text-navy-900">Device Details</div>
                    <div>Brand / Trade Name: {dev.brand}</div>
                    <div>Risk Class: Class {dev.riskClass} ({dev.regulatoryStatusIndia})</div>
                    <div>Batch/Lot: {dev.batchLot} • Expiry: {dev.expiryDate}</div>
                    <div>Used per IFU: {dev.usageAccordingToIFU}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                    <div className="font-bold text-navy-900">Event & Patient Info</div>
                    <div>Hospital ID: {pat.hospitalId} ({pat.initials}, {pat.age}y/{pat.gender})</div>
                    <div>Event Date: {ev.eventDate} • Implant: {ev.implantDate}</div>
                    <div>Seriousness: {ev.seriousness} • Outcome: {pat.outcome}</div>
                    <div>Narrative: {ev.narrative}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                    <div className="font-bold text-navy-900">Causality & Investigation</div>
                    <div>Action: {caus.investigationAction}</div>
                    <div>Root Cause: {caus.rootCause}</div>
                    <div>CAPA: {caus.capa}</div>
                    <div>Status: <span className="font-semibold text-amber-700">{inc.status}</span></div>
                  </div>
                </div>
              </div>
            );
          })}
          {selectedIncident && <div className="hidden print-only text-[10px] text-slate-400">Generated from Clinexel-PMP-001 v2.0</div>}
        </div>
      )}
    </div>
  );
};
