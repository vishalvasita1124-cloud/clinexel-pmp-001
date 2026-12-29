export interface ValidationFinding {
  code: string;
  severity: 'error' | 'warning' | 'query';
  field: string;
  message: string;
  category: string;
}

export const APPROVED_STENT_DIAMETERS = [2.0, 2.25, 2.5, 2.75, 3.0, 3.5, 4.0, 4.5];
export const APPROVED_STENT_LENGTHS = [8, 13, 16, 19, 24, 29, 32, 37, 40, 44, 48];

export function validateParticipantEditChecks(input: {
  age?: number;
  consentDate?: string | null;
  enrolmentDate?: string | null;
  admissionDate?: string | null;
  dischargeDate?: string | null;
  implantationDate?: string | null;
  exitDate?: string | null;
  status?: string;
}): ValidationFinding[] {
  const findings: ValidationFinding[] = [];

  if (typeof input.age === 'number' && input.age < 18) {
    findings.push({
      code: 'EC-AGE-001',
      severity: 'error',
      field: 'age',
      message: 'Age below 18 years violates Inclusion Criterion #1.',
      category: 'Eligibility discrepancy',
    });
  }

  if (input.status === 'Enrolled' && !input.consentDate) {
    findings.push({
      code: 'EC-CON-001',
      severity: 'error',
      field: 'consent_date',
      message: 'Formal enrolment is blocked without documented written informed consent.',
      category: 'Consent discrepancy',
    });
  }

  if (input.consentDate && input.enrolmentDate && input.enrolmentDate < input.consentDate) {
    findings.push({
      code: 'EC-CON-002',
      severity: 'error',
      field: 'enrolment_date',
      message: 'Enrolment date cannot precede informed consent date.',
      category: 'Invalid date',
    });
  }

  if (input.admissionDate && input.dischargeDate && input.dischargeDate < input.admissionDate) {
    findings.push({
      code: 'EC-HOS-001',
      severity: 'error',
      field: 'discharge_date',
      message: 'Discharge date cannot be earlier than admission date.',
      category: 'Invalid date',
    });
  }

  if (input.status === 'Deceased' && !input.exitDate) {
    findings.push({
      code: 'EC-DTH-001',
      severity: 'error',
      field: 'exit_date',
      message: 'Death reported without death/exit date.',
      category: 'Missing data',
    });
  }

  if (input.status === 'Deceased' && input.exitDate && input.implantationDate && input.exitDate < input.implantationDate) {
    findings.push({
      code: 'EC-DTH-002',
      severity: 'error',
      field: 'exit_date',
      message: 'Death date cannot precede index implantation date.',
      category: 'Invalid date',
    });
  }

  return findings;
}

export function validateEcrfForm(
  formCode: string,
  data: Record<string, unknown>,
  context?: { visitMode?: string; participantStatus?: string; implantationDate?: string | null }
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];

  if (formCode === 'DEMOGRAPHICS') {
    const height = Number(data.height_cm);
    const weight = Number(data.weight_kg);
    if (height && (height < 100 || height > 230)) {
      findings.push({
        code: 'EC-DEM-001',
        severity: 'warning',
        field: 'height_cm',
        message: 'Height outside expected adult range (100–230 cm). Verify source.',
        category: 'Out-of-range value',
      });
    }
    if (weight && (weight < 25 || weight > 250)) {
      findings.push({
        code: 'EC-DEM-002',
        severity: 'warning',
        field: 'weight_kg',
        message: 'Weight outside expected adult range (25–250 kg). Verify source.',
        category: 'Out-of-range value',
      });
    }
  }

  if (formCode === 'VITALS') {
    const sbp = Number(data.systolic_bp);
    const dbp = Number(data.diastolic_bp);
    const pulse = Number(data.pulse_rate);
    if (sbp && dbp && sbp <= dbp) {
      findings.push({
        code: 'EC-VIT-001',
        severity: 'error',
        field: 'systolic_bp',
        message: 'Systolic BP must be greater than Diastolic BP.',
        category: 'Inconsistent data',
      });
    }
    if (sbp && (sbp < 60 || sbp > 260)) {
      findings.push({
        code: 'EC-VIT-002',
        severity: 'query',
        field: 'systolic_bp',
        message: 'Systolic BP outside clinical range (60–260 mmHg).',
        category: 'Out-of-range value',
      });
    }
    if (pulse && (pulse < 30 || pulse > 220)) {
      findings.push({
        code: 'EC-VIT-003',
        severity: 'query',
        field: 'pulse_rate',
        message: 'Pulse rate outside clinical range (30–220 bpm).',
        category: 'Out-of-range value',
      });
    }
  }

  if (formCode === 'FOLLOWUP_CLINICAL') {
    if (context?.participantStatus === 'Deceased') {
      findings.push({
        code: 'EC-FU-001',
        severity: 'error',
        field: 'actual_visit_date',
        message: 'Follow-up data cannot be entered for a participant with confirmed death.',
        category: 'Inconsistent data',
      });
    }
    if (context?.visitMode === 'In-clinic') {
      if (!data.physical_exam_performed || data.physical_exam_performed === 'Unanswered') {
        findings.push({
          code: 'EC-FU-002',
          severity: 'query',
          field: 'physical_exam_performed',
          message: 'Physical examination is required for in-clinic visits (Table III).',
          category: 'Missing data',
        });
      }
      if (!data.ecg_performed || data.ecg_performed === 'Unanswered') {
        findings.push({
          code: 'EC-FU-003',
          severity: 'query',
          field: 'ecg_performed',
          message: '12-lead ECG is required for in-clinic visits (Table III).',
          category: 'Missing data',
        });
      }
    }
    if (data.hospitalization_since_last === 'Yes' && !data.hospitalization_event_notes) {
      findings.push({
        code: 'EC-FU-004',
        severity: 'query',
        field: 'hospitalization_event_notes',
        message: 'Hospitalization reported without associated event review or hospital record notes.',
        category: 'Safety discrepancy',
      });
    }
  }

  if (formCode === 'LESION_ANGIO') {
    const stenosis = Number(data.diameter_stenosis_pct);
    if (data.diameter_stenosis_pct !== undefined && (stenosis < 0 || stenosis > 100)) {
      findings.push({
        code: 'EC-LES-001',
        severity: 'error',
        field: 'diameter_stenosis_pct',
        message: 'Diameter stenosis percentage must be between 0% and 100%.',
        category: 'Out-of-range value',
      });
    }
  }

  return findings;
}
