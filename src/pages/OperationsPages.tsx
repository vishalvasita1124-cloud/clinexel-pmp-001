import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Download, ShieldCheck, AlertTriangle, FileSignature } from 'lucide-react';
import { apiFetch, exportToCsv } from '../lib/api';

export const DevicesPage: React.FC = () => {
  const [data, setData] = useState<{ brands: any[]; implanted: any[] }>({ brands: [], implanted: [] });
  useEffect(() => {
    apiFetch<{ brands: any[]; implanted: any[] }>('/api/devices/ifu').then(setData).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-navy-900">Medical Device Master & IFU Repository (Appendices 2–9)</h2>
        <p className="text-xs text-slate-500">All 8 study brands. Sizes: Diameters 2.00–4.50 mm; Lengths 8–48 mm. Unverified OCR IFUs are flagged.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {data.brands.map((b) => (
          <div key={b.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-navy-900">{b.brand_name}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${b.human_verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                {b.human_verified ? 'IFU Verified' : 'OCR Pending Visual Check'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">{b.ifu_appendix} ({b.ifu_version})</div>
            <div className="text-[11px] text-slate-600">{b.alloy_material} • {b.drug_coating}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-4 py-3 border-b font-bold text-xs text-navy-900">Implanted Device Accountability Log</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Participant</th>
              <th className="px-4 py-2.5">Brand</th>
              <th className="px-4 py-2.5">Size (D × L)</th>
              <th className="px-4 py-2.5">Batch / Lot</th>
              <th className="px-4 py-2.5">Serial No</th>
              <th className="px-4 py-2.5">Implant Date</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.implanted.map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-2.5 font-mono font-bold">{d.participant_id} ({d.site_code})</td>
                <td className="px-4 py-2.5 font-semibold text-teal-700">{d.brand_name}</td>
                <td className="px-4 py-2.5 font-mono">{d.stent_diameter_mm} × {d.stent_length_mm} mm</td>
                <td className="px-4 py-2.5 font-mono">{d.batch_lot_number}</td>
                <td className="px-4 py-2.5 font-mono">{d.serial_number}</td>
                <td className="px-4 py-2.5 font-mono">{d.implantation_date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const MonitoringPage: React.FC = () => {
  const [data, setData] = useState<{ visits: any[]; pendingSdv: any[] }>({ visits: [], pendingSdv: [] });
  const [msg, setMsg] = useState('');
  const load = () => {
    apiFetch<{ visits: any[]; pendingSdv: any[] }>('/api/monitoring').then(setData).catch(() => {});
  };
  useEffect(load, []);

  const updateSdv = async (visitId: string, sdv_status: string) => {
    setMsg('');
    try {
      await apiFetch(`/api/sdv/${visitId}`, { method: 'POST', body: JSON.stringify({ sdv_status }) });
      setMsg(`SDV updated to ${sdv_status}`);
      load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'SDV error');
    }
  };

  const signVisit = async (visitId: string) => {
    setMsg('');
    try {
      const res = await apiFetch<{ sigId: string }>(`/api/sign/${visitId}`, { method: 'POST' });
      setMsg(`PI Electronic Signature recorded (${res.sigId})`);
      load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Signature error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-navy-900">CRA Monitoring, Source Data Verification (SDV) & PI Signatures</h2>
        <p className="text-xs text-slate-500">Completed visits require CRA SDV verification and Principal Investigator electronic signature.</p>
      </div>
      {msg && <div className="p-3 bg-teal-50 border border-teal-200 text-teal-800 rounded-lg text-xs">{msg}</div>}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-4 py-3 border-b font-bold text-xs text-navy-900">Completed Visits — SDV & PI Signature Queue</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Participant</th>
              <th className="px-4 py-2.5">Visit</th>
              <th className="px-4 py-2.5">SDV Status</th>
              <th className="px-4 py-2.5">PI Signature</th>
              <th className="px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.pendingSdv.map((v) => (
              <tr key={v.visit_id}>
                <td className="px-4 py-2.5 font-mono font-bold">{v.participant_id} ({v.site_code})</td>
                <td className="px-4 py-2.5">{v.visit_number} — {v.visit_name}</td>
                <td className="px-4 py-2.5 font-semibold">{v.sdv_status}</td>
                <td className="px-4 py-2.5 font-semibold">{v.pi_signature_status}</td>
                <td className="px-4 py-2.5 flex gap-2">
                  <button onClick={() => updateSdv(v.visit_id, 'Verified')} className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Verify SDV
                  </button>
                  <button onClick={() => signVisit(v.visit_id)} className="px-2.5 py-1 rounded bg-navy-900 text-white font-semibold flex items-center gap-1">
                    <FileSignature className="w-3 h-3" /> PI e-Sign
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DeviationsPage: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<any[]>('/api/deviations').then(setRows).catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-navy-900">Protocol Deviation & CAPA Management</h2>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Site / Participant</th>
              <th className="px-4 py-3">Section & Category</th>
              <th className="px-4 py-3">Description & CAPA</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono font-bold">{r.id}</td>
                <td className="px-4 py-3">{r.site_code} • {r.participant_id || 'Site-level'}</td>
                <td className="px-4 py-3"><div className="font-semibold">{r.category}</div><div className="text-slate-500">{r.protocol_section}</div></td>
                <td className="px-4 py-3"><div>{r.description}</div><div className="text-[11px] text-teal-700 mt-0.5">CAPA: {r.preventive_action || 'Pending'}</div></td>
                <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DocumentsPage: React.FC = () => {
  const [docs, setDocs] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<any[]>('/api/documents').then(setDocs).catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-navy-900">Study, Site, Patient & Safety Document Repository (eTMF)</h2>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Category & Title</th>
              <th className="px-4 py-3">File & Version</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Uploaded By</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {docs.map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-3 font-semibold">{d.scope}</td>
                <td className="px-4 py-3"><div className="font-bold text-navy-900">{d.title}</div><div className="text-slate-500">{d.category}</div></td>
                <td className="px-4 py-3 font-mono">{d.file_name} (v{d.version})</td>
                <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{d.verification_status}</span></td>
                <td className="px-4 py-3">{d.uploaded_by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LocksPage: React.FC = () => {
  const [data, setData] = useState<{ history: any[]; readiness: Record<string, number> }>({ history: [], readiness: {} });
  const [targetId, setTargetId] = useState('VIS-PAT-001-V0');
  const [action, setAction] = useState('Freeze');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    apiFetch<{ history: any[]; readiness: Record<string, number> }>('/api/locks').then(setData).catch(() => {});
  };
  useEffect(load, []);

  const handleLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/api/locks', { method: 'POST', body: JSON.stringify({ lock_level: 'Visit', target_id: targetId, action, reason }) });
      setMsg(`${action} applied to ${targetId}`);
      setReason('');
      load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Lock error');
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-navy-900">Database Freeze & Lock Readiness</h2>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        {Object.entries(data.readiness).map(([k, v]) => (
          <div key={k} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-slate-500 capitalize">{k.replace(/([A-Z])/g, ' $1')}</div>
            <div className={`text-xl font-bold mt-1 ${v === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>{v}</div>
          </div>
        ))}
      </div>

      {msg && <div className="p-3 bg-teal-50 text-teal-800 rounded-lg text-xs">{msg}</div>}

      <form onSubmit={handleLock} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap gap-3 items-end text-xs">
        <div>
          <label className="block text-[11px] font-semibold mb-1">Target Visit ID</label>
          <input value={targetId} onChange={(e) => setTargetId(e.target.value)} className="border rounded-lg px-3 py-2 font-mono" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Action</label>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="border rounded-lg px-3 py-2">
            <option value="Freeze">Freeze</option>
            <option value="Lock">Lock</option>
            <option value="Unlock">Controlled Unlock</option>
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] font-semibold mb-1">Mandatory Authorization Reason</label>
          <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Document reason..." className="w-full border rounded-lg px-3 py-2" />
        </div>
        <button type="submit" className="px-4 py-2 bg-navy-900 text-white rounded-lg font-semibold flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" /> Execute
        </button>
      </form>
    </div>
  );
};

export const ReportsPage: React.FC = () => {
  const [summary, setSummary] = useState<any>(null);
  useEffect(() => {
    apiFetch('/api/reports/summary').then(setSummary).catch(() => {});
  }, []);

  const downloadParticipants = async () => {
    const rows = await apiFetch<Record<string, unknown>[]>('/api/participants');
    exportToCsv('Clinexel-PMP-001_Participants.csv', rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Biostatistical Analysis & Regulatory Exports</h2>
          <p className="text-xs text-slate-500">Participant-level composite endpoint rates (preventing duplicate event counting).</p>
        </div>
        <button onClick={downloadParticipants} className="px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <Download className="w-4 h-4" /> Export Registry CSV
        </button>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <div className="bg-white rounded-xl border p-4 shadow-sm">
            <div className="text-slate-500">Enrolled Analysis Set</div>
            <div className="text-2xl font-bold text-navy-900 mt-1">{summary.enrolledCount}</div>
          </div>
          <div className="bg-white rounded-xl border p-4 shadow-sm">
            <div className="text-slate-500">MACE Participants</div>
            <div className="text-2xl font-bold text-rose-600 mt-1">{summary.maceParticipantCount} ({summary.maceRatePct}%)</div>
          </div>
          <div className="bg-white rounded-xl border p-4 shadow-sm">
            <div className="text-slate-500">PoCE Participants</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{summary.poceParticipantCount}</div>
          </div>
          <div className="bg-white rounded-xl border p-4 shadow-sm">
            <div className="text-slate-500">Brands Implanted</div>
            <div className="text-2xl font-bold text-teal-700 mt-1">{summary.brandDist?.length || 0}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AuditTrailPage: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<any[]>('/api/audit-trail').then(setRows).catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Immutable Append-Only Audit Trail</h2>
          <p className="text-xs text-slate-500">Every registration, eCRF edit, query, SDV, signature, and lock is permanently recorded.</p>
        </div>
        <button onClick={() => exportToCsv('PMP_Audit_Trail.csv', rows)} className="px-3 py-1.5 rounded-lg border bg-white text-xs font-semibold flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export Audit CSV
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Timestamp (UTC)</th>
              <th className="px-4 py-2.5">User & Role</th>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Target</th>
              <th className="px-4 py-2.5">Details / Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{a.timestamp}</td>
                <td className="px-4 py-2.5"><div className="font-semibold">{a.user_name}</div><div className="text-[11px] text-slate-500">{a.user_role}</div></td>
                <td className="px-4 py-2.5 font-mono font-bold text-navy-900">{a.action}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{a.entity_type}: {a.entity_id}</td>
                <td className="px-4 py-2.5 text-[11px]">{a.new_value} {a.reason && <span className="text-slate-500">({a.reason})</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const Phase0Page: React.FC = () => {
  const [data, setData] = useState<{ rtm: any[]; discrepancies: any[] }>({ rtm: [], discrepancies: [] });
  const load = () => {
    apiFetch<{ rtm: any[]; discrepancies: any[] }>('/api/phase0/rtm').then(setData).catch(() => {});
  };
  useEffect(load, []);

  const approveDisc = async (id: string) => {
    await apiFetch(`/api/phase0/discrepancies/${id}/approve`, { method: 'POST' });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-navy-900">Phase 0: Requirements Traceability Matrix & Protocol Discrepancy Register</h2>
        <p className="text-xs text-slate-500">Accounts for PDF Pages 1–73 of Clinexel-PMP-001 v2.0. Unresolved clinical rules & scanned IFU OCR items are explicitly flagged.</p>
      </div>

      {/* Discrepancy Register */}
      <div className="bg-white rounded-xl border border-amber-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600" /> Protocol Discrepancy Register (Requires Study Team Sign-off)
        </div>
        <div className="space-y-2">
          {data.discrepancies.map((d) => (
            <div key={d.id} className="p-3 rounded-lg bg-amber-50/50 border border-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="font-bold text-navy-900">{d.id}: {d.section_a} vs {d.section_b}</div>
                <div className="text-slate-700">{d.description}</div>
                <div className="text-teal-800 font-medium">Operational Rule: {d.proposed_operational_rule}</div>
              </div>
              <div className="shrink-0">
                {d.approval_status === 'Approved by Study Team' ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Approved ({d.approved_by})
                  </span>
                ) : (
                  <button onClick={() => approveDisc(d.id)} className="px-3 py-1.5 rounded-lg bg-navy-900 text-white font-semibold">
                    Approve Rule
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* RTM Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="px-3 py-2.5">Req ID / Pages</th>
              <th className="px-3 py-2.5">Protocol Section & Requirement</th>
              <th className="px-3 py-2.5">Module / DB Table</th>
              <th className="px-3 py-2.5">Validation & Logic</th>
              <th className="px-3 py-2.5">Clarification / Approval</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.rtm.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2.5 font-mono">
                  <div className="font-bold">{r.id}</div>
                  <div className="text-[11px] text-slate-500">{r.pdf_page_range}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div className="font-semibold text-navy-900">{r.protocol_section}</div>
                  <div className="text-slate-600">{r.exact_requirement}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div className="font-semibold">{r.app_module}</div>
                  <div className="font-mono text-[11px] text-slate-500">{r.db_table}</div>
                </td>
                <td className="px-3 py-2.5 text-[11px] text-slate-600">{r.validation_rule}</td>
                <td className="px-3 py-2.5 text-[11px]">
                  <div className="text-amber-700 font-medium">{r.clarification_required}</div>
                  <div className="text-slate-500">{r.approval_status}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
