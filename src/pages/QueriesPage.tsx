import React, { useEffect, useState } from 'react';
import { MessageSquare, Send, CheckCircle2, ExternalLink } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { NavFilter } from '../types';
import { EdcModal } from './EdcModal';

export const QueriesPage: React.FC<{ initialFilter?: NavFilter }> = ({ initialFilter }) => {
  const [queries, setQueries] = useState<Array<Record<string, any>>>([]);
  const [statusFilter, setStatusFilter] = useState(initialFilter?.status || 'All');
  const [selectedQuery, setSelectedQuery] = useState<Record<string, any> | null>(null);
  const [messages, setMessages] = useState<Array<Record<string, any>>>([]);
  const [replyText, setReplyText] = useState('');
  const [edcVisitId, setEdcVisitId] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const load = () => {
    apiFetch<Array<Record<string, any>>>('/api/queries').then(setQueries).catch((e) => setErr(e.message));
  };
  useEffect(load, []);

  const openThread = (q: Record<string, any>) => {
    setSelectedQuery(q);
    apiFetch<Array<Record<string, any>>>(`/api/queries/${q.id}/messages`).then(setMessages).catch(() => {});
  };

  const handleRespond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuery || !replyText.trim()) return;
    setErr('');
    try {
      await apiFetch(`/api/queries/${selectedQuery.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ message: replyText }),
      });
      setReplyText('');
      openThread(selectedQuery);
      load();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Failed to respond');
    }
  };

  const handleClose = async (id: string) => {
    setErr('');
    try {
      await apiFetch(`/api/queries/${id}/close`, { method: 'POST' });
      load();
      setSelectedQuery(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Close failed');
    }
  };

  const filtered = queries.filter((q) => statusFilter === 'All' || q.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Clinical Data Query Management</h2>
          <p className="text-xs text-slate-500">Click any query to view threaded conversation or jump directly to the Visit eCRF field.</p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2">
          <option value="All">All Statuses</option>
          <option value="Open">Open</option>
          <option value="Answered">Answered</option>
          <option value="Reopened">Reopened</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      {err && <div className="p-3 bg-rose-50 text-rose-700 rounded-lg text-xs">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="px-4 py-3">Query ID</th>
                <th className="px-4 py-3">Participant / Visit</th>
                <th className="px-4 py-3">Category & Field</th>
                <th className="px-4 py-3">Ageing</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((q) => (
                <tr key={q.id} onClick={() => openThread(q)} className="hover:bg-teal-50/40 cursor-pointer">
                  <td className="px-4 py-3 font-mono font-bold text-navy-900">{q.id}</td>
                  <td className="px-4 py-3">
                    <div className="font-mono font-semibold">{q.participant_id || q.screening_id}</div>
                    <div className="text-[11px] text-slate-500">{q.site_code} • {q.visit_number || 'General'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{q.category}</div>
                    <div className="text-[11px] text-slate-500 truncate max-w-[240px]">{q.description}</div>
                  </td>
                  <td className="px-4 py-3 font-mono">{q.ageing_days ?? 0}d</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      q.status === 'Closed' ? 'bg-emerald-50 text-emerald-700' : q.status === 'Answered' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {q.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Thread Drawer */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between min-h-[360px]">
          {selectedQuery ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <div>
                    <div className="font-mono font-bold text-sm text-navy-900">{selectedQuery.id}</div>
                    <div className="text-[11px] text-slate-500">Field: {selectedQuery.field_name || 'General'}</div>
                  </div>
                  {selectedQuery.visit_id && (
                    <button
                      onClick={() => setEdcVisitId(selectedQuery.visit_id)}
                      className="px-2.5 py-1 rounded bg-teal-50 text-teal-700 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Open eCRF
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {messages.map((m) => (
                    <div key={m.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      <div className="font-semibold text-navy-900">{m.sender_name} <span className="text-[10px] text-slate-400">({m.sender_role})</span></div>
                      <div className="text-slate-700 mt-0.5">{m.message}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t space-y-2">
                <form onSubmit={handleRespond} className="flex gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Site response / clarification..."
                    className="flex-1 text-xs border rounded-lg px-2.5 py-1.5"
                  />
                  <button type="submit" className="px-3 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1">
                    <Send className="w-3 h-3" /> Reply
                  </button>
                </form>
                {selectedQuery.status !== 'Closed' && (
                  <button
                    onClick={() => handleClose(selectedQuery.id)}
                    className="w-full py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Close Query (CDM / Reviewer Only)
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="m-auto text-center text-slate-400 text-xs space-y-2">
              <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
              <div>Select a query to view thread & actions</div>
            </div>
          )}
        </div>
      </div>

      {edcVisitId && <EdcModal visitId={edcVisitId} onClose={() => setEdcVisitId(null)} onSaved={load} />}
    </div>
  );
};
