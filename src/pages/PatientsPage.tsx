import React, { useEffect, useState } from 'react';
import { UserPlus, Search, ArrowLeft, AlertTriangle, CheckCircle2, FileText, Lock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { NavFilter } from '../types';
import { EdcModal } from './EdcModal';

const PROFILE_TABS = [
  'Overview', 'Screening', 'Consent', 'Baseline EDC', 'Medical History', 'Cardiac History',
  'PCI Procedure', 'Lesions', 'Implanted Devices', 'Medications', 'Follow-ups', 'Clinical Events',
  'AE / SAE', 'Incident Reports', 'Queries', 'Documents', 'Protocol Deviations', 'SDV',
  'PI Signatures', 'Audit Trail', 'Study Exit',
] as const;

export const PatientsPage: React.FC<{ initialFilter?: NavFilter }> = ({ initialFilter }) => {
  const [patients, setPatients] = useState<Array<Record<string, unknown>>>([]);
  const [sites, setSites] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState(initialFilter?.search || '');
  const [statusFilter, setStatusFilter] = useState(initialFilter?.status || 'All');
  const [selectedId, setSelectedId] = useState<string | null>(initialFilter?.participantId || null);
  const [profile, setProfile] = useState<Record<string, any> | null>(null);
  const [activeTab, setActiveTab] = useState<string>('Overview');
  const [showRegister, setShowRegister] = useState(false);
  const [openVisitId, setOpenVisitId] = useState<string | null>(null);
  const [regForm, setRegForm] = useState({
    site_id: 'SITE-001',
    full_name: '',
    initials: '',
    age: '55',
    gender: 'Male',
    primary_phone: '',
    preferred_language: 'English',
    hospital_id: '',
    consent_date: new Date().toISOString().split('T')[0],
    implantation_date: new Date().toISOString().split('T')[0],
    is_provisional: false,
    confirm_not_duplicate: false,
  });
  const [exitForm, setExitForm] = useState({
    exit_status: 'Consent Withdrawn',
    exit_date: new Date().toISOString().split('T')[0],
    exit_reason: '',
  });
  const [err, setErr] = useState('');

  const loadList = () => {
    apiFetch<Array<Record<string, unknown>>>('/api/participants').then(setPatients).catch((e) => setErr(e.message));
    apiFetch<Array<Record<string, unknown>>>('/api/sites').then(setSites).catch(() => {});
  };

  const loadProfile = (id: string) => {
    apiFetch<Record<string, any>>(`/api/participants/${id}/profile`)
      .then(setProfile)
      .catch((e) => setErr(e.message));
  };

  useEffect(loadList, []);
  useEffect(() => {
    if (selectedId) loadProfile(selectedId);
  }, [selectedId]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const res = await apiFetch<{ id: string }>('/api/participants', {
        method: 'POST',
        body: JSON.stringify({ ...regForm, status: regForm.consent_date ? 'Enrolled' : 'Screened' }),
      });
      setShowRegister(false);
      loadList();
      setSelectedId(res.id);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Registration failed');
    }
  };

  const handleExit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    try {
      await apiFetch(`/api/participants/${selectedId}/exit`, {
        method: 'POST',
        body: JSON.stringify(exitForm),
      });
      loadProfile(selectedId);
      loadList();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Exit failed');
    }
  };

  const filtered = patients.filter((p) => {
    const matchStatus = statusFilter === 'All' || p.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      String(p.participant_id || '').toLowerCase().includes(q) ||
      String(p.screening_id || '').toLowerCase().includes(q) ||
      String(p.initials || '').toLowerCase().includes(q) ||
      String(p.full_name || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  if (selectedId && profile) {
    const p = profile.participant;
    const pii = profile.pii || {};
    return (
      <div className="space-y-4">
        <button
          onClick={() => {
            setSelectedId(null);
            setProfile(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Participant Registry
        </button>

        {/* Participant Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md bg-navy-900 text-white font-mono text-xs font-bold">
                {p.participant_id || p.screening_id}
              </span>
              <h2 className="text-lg font-bold text-navy-900">
                {pii.full_name} ({p.initials})
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                {p.status}
              </span>
              {p.is_provisional === 1 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  Provisional (Sec 6.5.1.1)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Site: {p.site_code} — {p.hospital_name} • Age/Sex: {p.age}y / {p.gender} • Implant Date: {p.implantation_date || 'Pending'} • Phone: {pii.primary_phone}
            </p>
          </div>
          <div className="text-xs text-right text-slate-500">
            <div>PI: <span className="font-semibold text-slate-800">{p.assigned_pi}</span></div>
            <div>CRC: <span className="font-semibold text-slate-800">{p.assigned_crc}</span></div>
          </div>
        </div>

        {/* 22-Tab Navigation */}
        <div className="bg-white rounded-xl border border-slate-200 p-2 shadow-sm flex gap-1 overflow-x-auto">
          {PROFILE_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm text-xs space-y-4">
          {activeTab === 'Overview' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-navy-900">Identifiers & Dates</div>
                <div>Screening ID: <span className="font-mono">{p.screening_id}</span></div>
                <div>Participant ID: <span className="font-mono">{p.participant_id || '—'}</span></div>
                <div>Hospital ID: <span className="font-mono">{p.hospital_id || '—'}</span></div>
                <div>Consent Date: {p.consent_date || '—'}</div>
                <div>Implantation Date: {p.implantation_date || '—'}</div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-navy-900">Implanted Study Devices ({profile.devices.length})</div>
                {profile.devices.map((d: any) => (
                  <div key={d.id} className="p-2 bg-white rounded border border-slate-200">
                    <div className="font-semibold text-teal-700">{d.brand_name} ({d.stent_diameter_mm} × {d.stent_length_mm} mm)</div>
                    <div className="text-[11px] text-slate-500">Lot: {d.batch_lot_number} • SN: {d.serial_number}</div>
                  </div>
                ))}
                {profile.devices.length === 0 && <div className="text-slate-400">No implanted devices recorded.</div>}
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-navy-900">Live Summary</div>
                <div>Scheduled Visits: {profile.visits.length}</div>
                <div>eCRF Forms Saved: {profile.ecrfForms.length}</div>
                <div>Open Queries: {profile.queries.filter((q: any) => q.status !== 'Closed').length}</div>
                <div>AE / SAE Count: {profile.adverseEvents.length}</div>
                <div>Endpoints (MACE/PoCE): {profile.endpoints.length}</div>
              </div>
            </div>
          )}

          {activeTab === 'Screening' && (
            <div className="space-y-3">
              <div className="font-bold text-sm text-navy-900">Protocol Eligibility Assessment</div>
              {profile.eligibility ? (
                <div className="space-y-2">
                  <div className="flex gap-3">
                    <span className="px-2.5 py-1 rounded bg-slate-100 font-semibold">Preliminary: {profile.eligibility.preliminary_status}</span>
                    <span className="px-2.5 py-1 rounded bg-teal-50 text-teal-700 font-semibold">Final: {profile.eligibility.final_status}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                    {Object.entries(JSON.parse(profile.eligibility.criteria_json)).map(([k, v]) => (
                      <div key={k} className="flex justify-between p-2 rounded border border-slate-200 bg-slate-50">
                        <span className="font-mono text-[11px]">{k}</span>
                        <span className="font-bold">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-slate-400">No eligibility checklist recorded.</div>
              )}
            </div>
          )}

          {activeTab === 'Consent' && (
            <div className="space-y-2">
              <div className="font-bold text-sm text-navy-900">Informed Consent History</div>
              {profile.consents.map((c: any) => (
                <div key={c.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex justify-between">
                  <div>
                    <div className="font-semibold">{c.icf_version} / {c.pis_version} ({c.consent_language})</div>
                    <div className="text-slate-500">Obtained by {c.person_obtaining_consent} on {c.consent_datetime} • Type: {c.consent_type}</div>
                    {c.withdrawal_date && <div className="text-rose-600 font-semibold mt-1">Withdrawn on {c.withdrawal_date}: {c.withdrawal_reason}</div>}
                  </div>
                  <span className="px-2 py-0.5 h-fit rounded bg-emerald-50 text-emerald-700 font-semibold">{c.verification_status}</span>
                </div>
              ))}
            </div>
          )}

          {(activeTab === 'Follow-ups' || activeTab === 'Baseline EDC') && (
            <div className="space-y-3">
              <div className="font-bold text-sm text-navy-900">Authoritative Visit Schedule & Live eCRF</div>
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="p-2">Visit</th>
                    <th className="p-2">Target Date</th>
                    <th className="p-2">Window</th>
                    <th className="p-2">Status</th>
                    <th className="p-2">EDC %</th>
                    <th className="p-2">SDV / PI Sign</th>
                    <th className="p-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {profile.visits.map((v: any) => (
                    <tr key={v.id}>
                      <td className="p-2 font-semibold">{v.visit_number} — {v.visit_name}</td>
                      <td className="p-2 font-mono">{v.target_date}</td>
                      <td className="p-2 font-mono text-slate-500">{v.window_open_date} → {v.window_close_date}</td>
                      <td className="p-2">{v.visit_status}</td>
                      <td className="p-2">{v.edc_completion_pct}%</td>
                      <td className="p-2">{v.sdv_status} / {v.pi_signature_status}</td>
                      <td className="p-2">
                        <button
                          onClick={() => setOpenVisitId(v.id)}
                          className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold hover:bg-teal-700"
                        >
                          Open Live eCRF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'Medications' && (
            <div className="space-y-2">
              <div className="font-bold text-sm text-navy-900">Longitudinal Medications & DAPT Tracking</div>
              {profile.medications.map((m: any) => (
                <div key={m.id} className="p-3 rounded-lg border border-slate-200 flex justify-between">
                  <div>
                    <div className="font-semibold">{m.medication_name} ({m.generic_name}) — {m.dose} {m.unit} {m.route} {m.frequency}</div>
                    <div className="text-slate-500">Start: {m.start_date} • Indication: {m.indication} • DAPT: {m.dapt_status || 'N/A'}</div>
                  </div>
                  <span className="px-2 py-0.5 h-fit rounded bg-teal-50 text-teal-700 font-semibold">{m.ongoing ? 'Ongoing' : 'Stopped'}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Lesions' && (
            <div className="space-y-2">
              <div className="font-bold text-sm text-navy-900">Lesion & Angiographic Characteristics</div>
              {profile.lesions.map((l: any) => (
                <div key={l.id} className="p-3 rounded-lg border border-slate-200">
                  <div className="font-semibold">{l.lesion_code}: {l.target_vessel} ({l.stenosis_type}, ACC/AHA {l.acc_aha_class})</div>
                  <div className="text-slate-500">Length: {l.lesion_length_mm}mm • Ref Diam: {l.reference_diameter_mm}mm • Stenosis: {l.diameter_stenosis_pct}% • TIMI: {l.pre_timi_flow} → {l.post_timi_flow}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Implanted Devices' && (
            <div className="space-y-2">
              <div className="font-bold text-sm text-navy-900">Implanted Stent Accountability</div>
              {profile.devices.map((d: any) => (
                <div key={d.id} className="p-3 rounded-lg border border-slate-200">
                  <div className="font-semibold">{d.brand_name} — {d.stent_diameter_mm}mm × {d.stent_length_mm}mm</div>
                  <div className="text-slate-500">Model: {d.model_number} • Lot: {d.batch_lot_number} • SN: {d.serial_number} • Implanted: {d.implantation_date}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Audit Trail' && (
            <div className="space-y-2">
              <div className="font-bold text-sm text-navy-900">Participant Append-Only Audit Trail</div>
              {profile.auditTrail.map((a: any) => (
                <div key={a.id} className="p-2 rounded border border-slate-200 bg-slate-50 flex justify-between">
                  <div>
                    <span className="font-mono font-bold text-navy-900">{a.action}</span> — {a.user_name} ({a.user_role})
                    {a.new_value && <div className="text-slate-600">New: {a.new_value}</div>}
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">{a.timestamp}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Study Exit' && (
            <form onSubmit={handleExit} className="max-w-lg space-y-3">
              <div className="font-bold text-sm text-navy-900">Study Exit & Disposition</div>
              <p className="text-slate-500">Confirmed exit stops routine follow-up reminders while preserving all historical EDC and audit records.</p>
              <select value={exitForm.exit_status} onChange={(e) => setExitForm({ ...exitForm, exit_status: e.target.value })} className="w-full border rounded-lg p-2">
                <option value="Consent Withdrawn">Consent Withdrawn</option>
                <option value="Investigator-Directed Exit">Investigator-Directed Exit</option>
                <option value="Lost to Follow-up">Lost to Follow-up</option>
                <option value="Deceased">Deceased</option>
                <option value="Study Completed">Study Completed</option>
              </select>
              <input type="date" value={exitForm.exit_date} onChange={(e) => setExitForm({ ...exitForm, exit_date: e.target.value })} className="w-full border rounded-lg p-2" />
              <textarea required placeholder="Document exit reason & supporting medical record reference..." value={exitForm.exit_reason} onChange={(e) => setExitForm({ ...exitForm, exit_reason: e.target.value })} className="w-full border rounded-lg p-2" rows={3} />
              <button type="submit" className="px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold">Confirm Study Exit</button>
            </form>
          )}

          {!['Overview', 'Screening', 'Consent', 'Follow-ups', 'Baseline EDC', 'Medications', 'Lesions', 'Implanted Devices', 'Audit Trail', 'Study Exit'].includes(activeTab) && (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 space-y-2">
              <div className="font-bold text-navy-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" /> {activeTab} Records
              </div>
              <div>
                Linked records for <span className="font-mono font-semibold">{p.participant_id || p.screening_id}</span>:
                {' '}Queries ({profile.queries.length}), AE/SAE ({profile.adverseEvents.length}), Endpoints ({profile.endpoints.length}),
                Incident Reports ({profile.incidentReports.length}), Deviations ({profile.deviations.length}),
                Signatures ({profile.signatures.length}), Documents ({profile.documents.length}).
              </div>
            </div>
          )}
        </div>

        {openVisitId && (
          <EdcModal
            visitId={openVisitId}
            onClose={() => setOpenVisitId(null)}
            onSaved={() => loadProfile(selectedId)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Patient Registration & Unified Profile</h2>
          <p className="text-xs text-slate-500">Enrolment automatically generates the 60-month V0–V7 schedule anchored to implantation date.</p>
        </div>
        <button
          onClick={() => setShowRegister(!showRegister)}
          className="px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 flex items-center gap-1.5"
        >
          <UserPlus className="w-4 h-4" /> Register / Screen Patient
        </button>
      </div>

      {err && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {showRegister && (
        <form onSubmit={handleRegister} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <select value={regForm.site_id} onChange={(e) => setRegForm({ ...regForm, site_id: e.target.value })} className="border rounded-lg px-3 py-2">
            {sites.map((s) => (
              <option key={String(s.id)} value={String(s.id)}>{String(s.site_code)} — {String(s.hospital_name)} ({String(s.status)})</option>
            ))}
          </select>
          <input required placeholder="Full Name (Restricted PII)" value={regForm.full_name} onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })} className="border rounded-lg px-3 py-2" />
          <input required placeholder="Initials (e.g. R.S.K.)" value={regForm.initials} onChange={(e) => setRegForm({ ...regForm, initials: e.target.value })} className="border rounded-lg px-3 py-2" />
          <input required type="number" placeholder="Age (>=18)" value={regForm.age} onChange={(e) => setRegForm({ ...regForm, age: e.target.value })} className="border rounded-lg px-3 py-2" />
          <select value={regForm.gender} onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })} className="border rounded-lg px-3 py-2">
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
          <input required placeholder="Primary Phone" value={regForm.primary_phone} onChange={(e) => setRegForm({ ...regForm, primary_phone: e.target.value })} className="border rounded-lg px-3 py-2" />
          <div>
            <label className="text-[10px] text-slate-500">Consent Date</label>
            <input type="date" value={regForm.consent_date} onChange={(e) => setRegForm({ ...regForm, consent_date: e.target.value })} className="w-full border rounded-lg px-3 py-1.5" />
          </div>
          <div>
            <label className="text-[10px] text-slate-500">Index Implantation Date (Anchor)</label>
            <input type="date" value={regForm.implantation_date} onChange={(e) => setRegForm({ ...regForm, implantation_date: e.target.value })} className="w-full border rounded-lg px-3 py-1.5" />
          </div>
          <select value={regForm.preferred_language} onChange={(e) => setRegForm({ ...regForm, preferred_language: e.target.value })} className="border rounded-lg px-3 py-2">
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Marathi">Marathi</option>
          </select>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" checked={regForm.is_provisional} onChange={(e) => setRegForm({ ...regForm, is_provisional: e.target.checked })} />
            <span>Provisional Enrolment (PCI within 12 months before study initiation — Sec 6.5.1.1)</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowRegister(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-1.5 bg-teal-600 text-white rounded-lg font-semibold">Register & Generate Schedule</button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Participant ID, Screening ID, Initials..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2">
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Provisionally Enrolled">Provisionally Enrolled</option>
          <option value="Screen Failure">Screen Failure</option>
          <option value="Consent Withdrawn">Consent Withdrawn</option>
          <option value="Deceased">Deceased</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Participant / Screening ID</th>
              <th className="px-4 py-3 font-semibold">Site</th>
              <th className="px-4 py-3 font-semibold">Patient (PII Guarded)</th>
              <th className="px-4 py-3 font-semibold">Implant Date</th>
              <th className="px-4 py-3 font-semibold">Queries / AEs</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((p) => (
              <tr
                key={String(p.id)}
                onClick={() => setSelectedId(String(p.id))}
                className="hover:bg-teal-50/40 cursor-pointer transition-colors"
              >
                <td className="px-4 py-3">
                  <div className="font-mono font-bold text-navy-900">{String(p.participant_id || '—')}</div>
                  <div className="font-mono text-[11px] text-slate-400">{String(p.screening_id)}</div>
                </td>
                <td className="px-4 py-3 font-medium">{String(p.site_code)}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-800">{String(p.full_name)} ({String(p.initials)})</div>
                  <div className="text-[11px] text-slate-500">{String(p.age)}y / {String(p.gender)} • {String(p.primary_phone)}</div>
                </td>
                <td className="px-4 py-3 font-mono">{String(p.implantation_date || '—')}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold mr-1">Q: {String(p.open_queries)}</span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">AE: {String(p.ae_count)}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    p.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : p.status === 'Deceased' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {p.status === 'Active' ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {String(p.status)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
