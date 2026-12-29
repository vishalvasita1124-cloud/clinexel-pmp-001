import React, { useEffect, useState } from 'react';
import { X, Save, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface EdcModalProps {
  visitId: string;
  onClose: () => void;
  onSaved: () => void;
}

const FORM_DEFS: Record<string, { title: string; fields: Array<{ key: string; label: string; type: string; options?: string[]; unit?: string }> }> = {
  FOLLOWUP_CLINICAL: {
    title: 'Follow-up Clinical Assessment',
    fields: [
      { key: 'patient_alive', label: 'Patient Alive Status', type: 'select', options: ['Unanswered', 'Yes', 'No - Deceased', 'Unknown'] },
      { key: 'general_wellbeing', label: 'General Well-being', type: 'select', options: ['Unanswered', 'Stable / Asymptomatic', 'Symptomatic Angina', 'Heart Failure Symptoms', 'Not Assessed'] },
      { key: 'hospitalization_since_last', label: 'Hospitalization Since Previous Contact', type: 'select', options: ['Unanswered', 'No', 'Yes', 'Unknown'] },
      { key: 'hospitalization_event_notes', label: 'Hospitalization Event / Record Notes', type: 'text' },
      { key: 'medication_changes', label: 'Medication / Antiplatelet Changes', type: 'select', options: ['Unanswered', 'Continued DAPT', 'Modified', 'Discontinued', 'Not Applicable'] },
      { key: 'physical_exam_performed', label: 'Physical Examination Performed', type: 'select', options: ['Unanswered', 'Yes', 'No', 'Not Performed (Telephone)'] },
      { key: 'ecg_performed', label: '12-Lead ECG Performed', type: 'select', options: ['Unanswered', 'Yes', 'No', 'Not Performed (Telephone)'] },
      { key: 'new_ae_or_mace', label: 'New AE / SAE / MACE / PoCE Observed', type: 'select', options: ['Unanswered', 'No', 'Yes - Requires Safety Entry'] },
      { key: 'investigator_remarks', label: 'Investigator Remarks', type: 'text' },
    ],
  },
  DEMOGRAPHICS: {
    title: 'Demographics & Lifestyle',
    fields: [
      { key: 'height_cm', label: 'Height', type: 'number', unit: 'cm' },
      { key: 'weight_kg', label: 'Weight', type: 'number', unit: 'kg' },
      { key: 'smoking_status', label: 'Smoking Status', type: 'select', options: ['Unanswered', 'Never', 'Former', 'Current', 'Unknown'] },
      { key: 'alcohol', label: 'Alcohol Consumption', type: 'select', options: ['Unanswered', 'No', 'Yes', 'Unknown'] },
      { key: 'physical_activity', label: 'Physical Activity Level', type: 'select', options: ['Unanswered', 'Sedentary', 'Moderate', 'Active', 'Unknown'] },
    ],
  },
  VITALS: {
    title: 'Physical Exam & Vital Signs',
    fields: [
      { key: 'systolic_bp', label: 'Systolic Blood Pressure', type: 'number', unit: 'mmHg' },
      { key: 'diastolic_bp', label: 'Diastolic Blood Pressure', type: 'number', unit: 'mmHg' },
      { key: 'pulse_rate', label: 'Pulse Rate', type: 'number', unit: 'bpm' },
      { key: 'temp_c', label: 'Body Temperature', type: 'number', unit: '°C' },
      { key: 'resp_rate', label: 'Respiratory Rate', type: 'number', unit: '/min' },
      { key: 'ecg_result', label: '12-Lead ECG Classification', type: 'select', options: ['Unanswered', 'Normal', 'Abnormal - Clinically Significant', 'Abnormal - Not Clinically Significant', 'Not Performed'] },
    ],
  },
};

export const EdcModal: React.FC<EdcModalProps> = ({ visitId, onClose, onSaved }) => {
  const [loading, setLoading] = useState(true);
  const [visit, setVisit] = useState<Record<string, unknown> | null>(null);
  const [forms, setForms] = useState<Array<Record<string, unknown>>>([]);
  const [queries, setQueries] = useState<Array<Record<string, unknown>>>([]);
  const [activeForm, setActiveForm] = useState<string>('FOLLOWUP_CLINICAL');
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [visitMode, setVisitMode] = useState('Telephone');
  const [actualDate, setActualDate] = useState(new Date().toISOString().split('T')[0]);
  const [correctionReason, setCorrectionReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        visit: Record<string, unknown>;
        forms: Array<Record<string, unknown>>;
        queries: Array<Record<string, unknown>>;
      }>(`/api/visits/${visitId}/ecrf`);
      setVisit(res.visit);
      setForms(res.forms);
      setQueries(res.queries);
      setVisitMode(String(res.visit.visit_mode || (res.visit.visit_number === 'V0' ? 'In-clinic' : 'Telephone')));
      setActualDate(String(res.visit.actual_visit_date || new Date().toISOString().split('T')[0]));

      const defaultForm = res.visit.visit_number === 'V0' ? 'VITALS' : 'FOLLOWUP_CLINICAL';
      setActiveForm(defaultForm);
      const found = res.forms.find((f) => f.form_code === defaultForm);
      setFormData(found ? JSON.parse(String(found.data_json)) : {});
    } catch (e: unknown) {
      setFeedback({ type: 'err', msg: e instanceof Error ? e.message : 'Failed to load eCRF' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [visitId]);

  const switchFormTab = (code: string) => {
    setActiveForm(code);
    const found = forms.find((f) => f.form_code === code);
    setFormData(found ? JSON.parse(String(found.data_json)) : {});
    setFeedback(null);
  };

  const handleSave = async (submitStatus: 'Draft' | 'Submitted') => {
    setFeedback(null);
    const payload = { ...formData };
    if (activeForm === 'DEMOGRAPHICS' && payload.height_cm && payload.weight_kg) {
      const hM = Number(payload.height_cm) / 100;
      if (hM > 0) payload.bmi = (Number(payload.weight_kg) / (hM * hM)).toFixed(1);
    }

    try {
      const res = await apiFetch<{ ok: boolean; completionPct: number; findings: Array<{ severity: string; message: string }> }>(
        `/api/visits/${visitId}/ecrf/${activeForm}`,
        {
          method: 'POST',
          body: JSON.stringify({
            formName: FORM_DEFS[activeForm]?.title || activeForm,
            data: payload,
            status: submitStatus,
            visitMode,
            actualVisitDate: actualDate,
            correctionReason: correctionReason || undefined,
          }),
        }
      );
      const warnCount = res.findings.filter((f) => f.severity !== 'error').length;
      setFeedback({
        type: 'ok',
        msg: `Saved (${res.completionPct}% complete). ${warnCount > 0 ? `${warnCount} edit-check warning/query flagged.` : 'No edit-check issues.'}`,
      });
      onSaved();
      loadData();
    } catch (e: unknown) {
      setFeedback({ type: 'err', msg: e instanceof Error ? e.message : 'Validation failed' });
    }
  };

  const def = FORM_DEFS[activeForm];
  const existingForm = forms.find((f) => f.form_code === activeForm);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-mono text-xs">
                {String(visit?.participant_id || visit?.screening_id || '')}
              </span>
              <h3 className="text-sm font-bold">
                Live Visit eCRF — {String(visit?.visit_number || '')}: {String(visit?.visit_name || '')}
              </h3>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Site: {String(visit?.site_code || '')} • Window: {String(visit?.window_open_date || '')} to {String(visit?.window_close_date || '')} • Status: {String(visit?.visit_status || '')}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-navy-800 text-slate-300">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading authoritative visit record...</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Visit Metadata Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Actual Visit / Contact Date</label>
                <input
                  type="date"
                  value={actualDate}
                  onChange={(e) => setActualDate(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Visit Mode (Table III)</label>
                <select
                  value={visitMode}
                  onChange={(e) => setVisitMode(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  <option value="In-clinic">In-clinic (Requires PE, Vitals, ECG)</option>
                  <option value="Telephone">Telephone</option>
                  <option value="Remote">Other Protocol-Permitted Remote</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Correction Reason (if editing signed)</label>
                <input
                  type="text"
                  placeholder="Optional unless signed"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                />
              </div>
            </div>

            {/* Form Tabs */}
            <div className="flex gap-2 border-b border-slate-200 pb-2">
              {Object.entries(FORM_DEFS).map(([code, f]) => (
                <button
                  key={code}
                  onClick={() => switchFormTab(code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeForm === code
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.title}
                </button>
              ))}
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                  feedback.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{feedback.msg}</span>
              </div>
            )}

            {/* Open Queries on this Visit */}
            {queries.filter((q) => q.status !== 'Closed').length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <ShieldAlert className="w-4 h-4" />
                  Open Queries Linked to This Visit ({queries.filter((q) => q.status !== 'Closed').length})
                </div>
                {queries
                  .filter((q) => q.status !== 'Closed')
                  .map((q) => (
                    <div key={String(q.id)} className="text-xs text-amber-900">
                      <span className="font-mono font-semibold">{String(q.id)}</span> [{String(q.field_name || 'Visit')}]: {String(q.description)}
                    </div>
                  ))}
              </div>
            )}

            {/* Dynamic Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {def.fields.map((field) => {
                const fieldQuery = queries.find((q) => q.field_name === field.key && q.status !== 'Closed');
                return (
                  <div key={field.key} className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        {field.label} {field.unit && <span className="text-slate-400">({field.unit})</span>}
                      </label>
                      {fieldQuery && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                          Query: {String(fieldQuery.id)}
                        </span>
                      )}
                    </div>
                    {field.type === 'select' ? (
                      <select
                        value={formData[field.key] ?? 'Unanswered'}
                        onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                        className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-teal-500"
                      >
                        {field.options?.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        value={formData[field.key] ?? ''}
                        onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                        className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-teal-500"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-[11px] text-slate-500">
            Form Status: <span className="font-semibold text-slate-700">{String(existingForm?.status || 'New')}</span> • SDV: <span className="font-semibold">{String(existingForm?.sdv_status || 'Not reviewed')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSave('Draft')}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Save Draft
            </button>
            <button
              onClick={() => handleSave('Submitted')}
              className="px-4 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              Submit & Sync eCRF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
