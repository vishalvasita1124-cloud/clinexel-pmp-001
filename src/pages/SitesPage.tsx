import React, { useEffect, useState } from 'react';
import { Building2, Plus, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';

export const SitesPage: React.FC = () => {
  const [sites, setSites] = useState<Array<Record<string, unknown>>>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    site_code: '',
    hospital_name: '',
    city: '',
    state: '',
    pi_name: '',
    coordinators: '',
    ec_name: '',
    ec_approval_number: '',
    enrolment_target: '100',
    status: 'Pending Approval',
  });
  const [err, setErr] = useState('');

  const load = () => {
    apiFetch<Array<Record<string, unknown>>>('/api/sites').then(setSites).catch((e) => setErr(e.message));
  };
  useEffect(load, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch('/api/sites', { method: 'POST', body: JSON.stringify(form) });
      setShowAdd(false);
      load();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Failed to create site');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Site Master & Ethics Committee Oversight</h2>
          <p className="text-xs text-slate-500">Enrolment is automatically blocked at sites without Active status & EC approval.</p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Register Study Site
        </button>
      </div>

      {err && <div className="p-3 bg-rose-50 text-rose-700 rounded-lg text-xs">{err}</div>}

      {showAdd && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Site Code (e.g. S006)" value={form.site_code} onChange={(e) => setForm({ ...form, site_code: e.target.value })} className="text-xs border rounded-lg px-3 py-2" />
          <input required placeholder="Hospital Name" value={form.hospital_name} onChange={(e) => setForm({ ...form, hospital_name: e.target.value })} className="text-xs border rounded-lg px-3 py-2" />
          <input required placeholder="Principal Investigator" value={form.pi_name} onChange={(e) => setForm({ ...form, pi_name: e.target.value })} className="text-xs border rounded-lg px-3 py-2" />
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="text-xs border rounded-lg px-3 py-2" />
          <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="text-xs border rounded-lg px-3 py-2" />
          <input placeholder="EC Approval Number" value={form.ec_approval_number} onChange={(e) => setForm({ ...form, ec_approval_number: e.target.value })} className="text-xs border rounded-lg px-3 py-2" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="text-xs border rounded-lg px-3 py-2">
            <option value="Pending Approval">Pending Approval</option>
            <option value="Active">Active</option>
            <option value="Suspended">Suspended</option>
          </select>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs bg-teal-600 text-white rounded-lg font-semibold">Save Site</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Site Code</th>
              <th className="px-4 py-3 font-semibold">Hospital & Location</th>
              <th className="px-4 py-3 font-semibold">PI & Coordinator</th>
              <th className="px-4 py-3 font-semibold">EC Approval & Version</th>
              <th className="px-4 py-3 font-semibold">Enrolled / Target</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sites.map((s) => (
              <tr key={String(s.id)} className="hover:bg-slate-50/80">
                <td className="px-4 py-3 font-mono font-bold text-navy-900 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-teal-600" />
                  {String(s.site_code)}
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-800">{String(s.hospital_name)}</div>
                  <div className="text-[11px] text-slate-500">{String(s.city)}, {String(s.state)}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800">{String(s.pi_name)}</div>
                  <div className="text-[11px] text-slate-500">CRC: {String(s.coordinators || '—')}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-mono text-[11px]">{String(s.ec_approval_number || 'Pending')}</div>
                  <div className="text-[11px] text-slate-500">Protocol v{String(s.approved_protocol_version)} • {String(s.approved_languages)}</div>
                </td>
                <td className="px-4 py-3 font-semibold">
                  {String(s.enrolled_count)} / {String(s.enrolment_target)}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    s.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                  }`}>
                    {s.status === 'Active' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {String(s.status)}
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
