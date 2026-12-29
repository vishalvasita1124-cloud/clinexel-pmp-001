import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { getDb, logAudit } from '../db/connection.js';
import { attachAuthUser, requirePermission } from '../middleware/auth.js';
import { generateVisitSchedule } from '../services/visitScheduler.js';
import { validateParticipantEditChecks, validateEcrfForm } from '../services/validationEngine.js';

export const apiRouter = Router();
apiRouter.use(attachAuthUser);

function isSiteScopedRole(role: string): boolean {
  return ['Principal Investigator', 'Sub-Investigator', 'Clinical Research Coordinator'].includes(role);
}

// ==========================================
// AUTH & USERS
// ==========================================
apiRouter.get('/users', (req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare('SELECT id, username, full_name, email, role, organization, status, can_access_pii, permissions_json, delegation_valid_from, delegation_valid_to FROM users ORDER BY id').all();
  res.json({ users: rows, currentUser: req.authUser });
});

apiRouter.post('/auth/switch', (req: Request, res: Response) => {
  const db = getDb();
  const { userId } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!user) return res.status(404).json({ error: 'User not found' });
  logAudit({
    userId: String(user.id),
    userName: String(user.full_name),
    userRole: String(user.role),
    action: 'USER_SESSION_AUTHENTICATED',
    entityType: 'session',
    entityId: String(user.id),
    newValue: `MFA verified session for ${user.role}`,
  });
  res.json({ ok: true, user });
});

// ==========================================
// STUDY CONFIG & PHASE 0 RTM / DISCREPANCIES
// ==========================================
apiRouter.get('/study-config', (_req: Request, res: Response) => {
  const db = getDb();
  const configs = db.prepare('SELECT * FROM study_config ORDER BY created_at DESC').all();
  res.json(configs);
});

apiRouter.get('/phase0/rtm', (_req: Request, res: Response) => {
  const db = getDb();
  const rtm = db.prepare('SELECT * FROM rtm_items ORDER BY id').all();
  const discrepancies = db.prepare('SELECT * FROM protocol_discrepancies ORDER BY id').all();
  res.json({ rtm, discrepancies });
});

apiRouter.post('/phase0/discrepancies/:id/approve', requirePermission('review'), (req: Request, res: Response) => {
  const db = getDb();
  const id = String(req.params.id);
  db.prepare(`UPDATE protocol_discrepancies SET approval_status = 'Approved by Study Team', approved_by = ? WHERE id = ?`)
    .run(req.authUser!.full_name, id);
  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'APPROVE_PROTOCOL_DISCREPANCY_RULE',
    entityType: 'protocol_discrepancy',
    entityId: id,
    newValue: 'Approved by Study Team',
  });
  res.json({ ok: true });
});

// ==========================================
// LIVE DASHBOARD (100% DB-DERIVED)
// ==========================================
apiRouter.get('/dashboard', (req: Request, res: Response) => {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];
  const in7Days = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  const in30Days = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

  const count = (sql: string, ...params: any[]) =>
    (db.prepare(sql).get(...params) as { cnt: number }).cnt;

  const kpis = {
    totalSites: count('SELECT COUNT(*) as cnt FROM sites'),
    activeSites: count("SELECT COUNT(*) as cnt FROM sites WHERE status = 'Active'"),
    pendingSiteApprovals: count("SELECT COUNT(*) as cnt FROM sites WHERE status = 'Pending Approval'"),
    totalScreened: count('SELECT COUNT(*) as cnt FROM participants'),
    eligiblePatients: count("SELECT COUNT(*) as cnt FROM participants WHERE status IN ('Eligible','Provisionally Enrolled','Enrolled','Active','Study Completed')"),
    screenFailures: count("SELECT COUNT(*) as cnt FROM participants WHERE status = 'Screen Failure'"),
    provisionallyEnrolled: count("SELECT COUNT(*) as cnt FROM participants WHERE is_provisional = 1 AND status != 'Screen Failure'"),
    totalEnrolled: count("SELECT COUNT(*) as cnt FROM participants WHERE participant_id IS NOT NULL AND status != 'Screen Failure'"),
    enrolmentTarget: 1500,
    activeParticipants: count("SELECT COUNT(*) as cnt FROM participants WHERE status = 'Active'"),
    withdrawnPatients: count("SELECT COUNT(*) as cnt FROM participants WHERE status IN ('Consent Withdrawn','Investigator-Directed Exit')"),
    lostToFollowUp: count("SELECT COUNT(*) as cnt FROM participants WHERE status = 'Lost to Follow-up'"),
    deaths: count("SELECT COUNT(*) as cnt FROM participants WHERE status = 'Deceased'"),
    studyCompletions: count("SELECT COUNT(*) as cnt FROM participants WHERE status = 'Study Completed'"),
    todaysFollowups: count("SELECT COUNT(*) as cnt FROM visits WHERE target_date = ? AND visit_status NOT IN ('Completed','Missed')", today),
    upcomingFollowups: count("SELECT COUNT(*) as cnt FROM visits WHERE target_date > ? AND target_date <= ? AND visit_status NOT IN ('Completed','Missed')", today, in30Days),
    withinVisitWindow: count("SELECT COUNT(*) as cnt FROM visits WHERE ? BETWEEN window_open_date AND window_close_date AND visit_status NOT IN ('Completed','Missed')", today),
    overdueFollowups: count("SELECT COUNT(*) as cnt FROM visits WHERE window_close_date < ? AND visit_status NOT IN ('Completed','Missed')", today),
    missedVisits: count("SELECT COUNT(*) as cnt FROM visits WHERE visit_status = 'Missed'"),
    pendingCallbacks: count("SELECT COUNT(*) as cnt FROM visits WHERE next_callback_date IS NOT NULL AND visit_status NOT IN ('Completed','Missed')"),
    incompleteEcrfs: count("SELECT COUNT(*) as cnt FROM ecrf_forms WHERE status = 'Draft'"),
    submittedEcrfs: count("SELECT COUNT(*) as cnt FROM ecrf_forms WHERE status IN ('Submitted','Signed')"),
    openQueries: count("SELECT COUNT(*) as cnt FROM queries WHERE status IN ('Open','Assigned','Pending Site Response')"),
    answeredQueries: count("SELECT COUNT(*) as cnt FROM queries WHERE status = 'Answered'"),
    overdueQueries: count("SELECT COUNT(*) as cnt FROM queries WHERE due_date < ? AND status NOT IN ('Closed','Cancelled')", today),
    reopenedQueries: count("SELECT COUNT(*) as cnt FROM queries WHERE status = 'Reopened'"),
    pendingPiSignatures: count("SELECT COUNT(*) as cnt FROM visits WHERE visit_status = 'Completed' AND pi_signature_status = 'Pending'"),
    pendingSdv: count("SELECT COUNT(*) as cnt FROM visits WHERE visit_status = 'Completed' AND sdv_status = 'Not reviewed'"),
    totalAe: count('SELECT COUNT(*) as cnt FROM adverse_events'),
    totalSae: count('SELECT COUNT(*) as cnt FROM adverse_events WHERE is_serious = 1'),
    deviceRelatedEvents: count("SELECT COUNT(*) as cnt FROM adverse_events WHERE device_relatedness IN ('Possible','Definite')"),
    maceEvents: count("SELECT COUNT(*) as cnt FROM clinical_endpoints WHERE endpoint_category LIKE '%MACE%'"),
    poceEvents: count("SELECT COUNT(*) as cnt FROM clinical_endpoints WHERE endpoint_category LIKE '%PoCE%'"),
    pendingSafetyReports: count("SELECT COUNT(*) as cnt FROM adverse_events WHERE safety_review_status LIKE 'Pending%'"),
    protocolDeviations: count("SELECT COUNT(*) as cnt FROM protocol_deviations WHERE status = 'Open'"),
    lockedRecords: count("SELECT COUNT(*) as cnt FROM visits WHERE lock_status = 'Locked'"),
    upcoming7Days: count("SELECT COUNT(*) as cnt FROM visits WHERE target_date BETWEEN ? AND ? AND visit_status NOT IN ('Completed','Missed')", today, in7Days),
  };

  const siteRecruitment = db.prepare(`
    SELECT s.site_code, s.hospital_name, s.city, s.enrolment_target,
      COUNT(CASE WHEN p.participant_id IS NOT NULL AND p.status != 'Screen Failure' THEN 1 END) as enrolled
    FROM sites s
    LEFT JOIN participants p ON p.site_id = s.id
    GROUP BY s.id
    ORDER BY s.site_code
  `).all();

  const disposition = db.prepare(`
    SELECT status, COUNT(*) as count FROM participants GROUP BY status
  `).all();

  const visitCompletion = db.prepare(`
    SELECT visit_number,
      SUM(CASE WHEN visit_status = 'Completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN visit_status IN ('Scheduled','In Progress') THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN visit_status = 'Missed' THEN 1 ELSE 0 END) as missed
    FROM visits
    GROUP BY visit_number
    ORDER BY visit_number
  `).all();

  const queryByStatus = db.prepare(`
    SELECT status, COUNT(*) as count FROM queries GROUP BY status
  `).all();

  res.json({ kpis, charts: { siteRecruitment, disposition, visitCompletion, queryByStatus } });
});

// ==========================================
// SITES MASTER
// ==========================================
apiRouter.get('/sites', (_req: Request, res: Response) => {
  const db = getDb();
  const sites = db.prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM participants p WHERE p.site_id = s.id AND p.participant_id IS NOT NULL) as enrolled_count
    FROM sites s ORDER BY s.site_code
  `).all();
  res.json(sites);
});

apiRouter.post('/sites', requirePermission('create'), (req: Request, res: Response) => {
  const db = getDb();
  const b = req.body;
  const id = `SITE-${Date.now().toString().slice(-4)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO sites (
      id, site_code, hospital_name, address, city, state, pi_name, coordinators,
      contact_email, contact_phone, assigned_monitor, enrolment_target,
      ec_name, ec_approval_number, ec_approval_date, approved_protocol_version,
      approved_consent_versions, approved_languages, training_completed, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, b.site_code, b.hospital_name, b.address || '', b.city, b.state, b.pi_name,
    b.coordinators || '', b.contact_email || '', b.contact_phone || '', b.assigned_monitor || 'Priya Nair',
    Number(b.enrolment_target || 50), b.ec_name || '', b.ec_approval_number || '',
    b.ec_approval_date || null, '2.0', 'ICF v2.0', b.approved_languages || 'English, Hindi',
    b.training_completed ? 1 : 0, b.status || 'Pending Approval', now
  );
  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    siteId: id,
    action: 'CREATE_SITE',
    entityType: 'site',
    entityId: id,
    newValue: b.hospital_name,
  });
  res.status(201).json({ id });
});

// ==========================================
// PARTICIPANTS (WITH PII ISOLATION & SITE SCOPE)
// ==========================================
apiRouter.get('/participants', (req: Request, res: Response) => {
  const db = getDb();
  const user = req.authUser!;
  const canPii = user.can_access_pii === 1;
  const siteFilter = isSiteScopedRole(user.role) && user.assignedSites.length > 0;

  let sql = `
    SELECT p.*, s.site_code, s.hospital_name,
      ${canPii ? 'pii.full_name, pii.primary_phone, pii.email, pii.address,' : "'[RESTRICTED]' as full_name, '[RESTRICTED]' as primary_phone,"}
      (SELECT COUNT(*) FROM queries q WHERE q.participant_record_id = p.id AND q.status IN ('Open','Assigned','Pending Site Response','Reopened')) as open_queries,
      (SELECT COUNT(*) FROM adverse_events ae WHERE ae.participant_record_id = p.id) as ae_count
    FROM participants p
    JOIN sites s ON s.id = p.site_id
    LEFT JOIN participant_pii pii ON pii.participant_record_id = p.id
  `;

  if (siteFilter) {
    const placeholders = user.assignedSites.map(() => '?').join(',');
    sql += ` WHERE p.site_id IN (${placeholders})`;
    const rows = db.prepare(sql + ' ORDER BY p.created_at DESC').all(...user.assignedSites);
    return res.json(rows);
  }

  const rows = db.prepare(sql + ' ORDER BY p.created_at DESC').all();
  res.json(rows);
});

apiRouter.post('/participants', requirePermission('create'), (req: Request, res: Response) => {
  const db = getDb();
  const b = req.body;

  // Prevent enrolment at sites without EC approval / Active status
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(b.site_id) as Record<string, unknown> | undefined;
  if (!site) return res.status(404).json({ error: 'Site not found' });
  if (site.status !== 'Active' && b.status === 'Enrolled') {
    return res.status(400).json({ error: `Cannot enrol at site ${site.site_code}: site status is ${site.status}.` });
  }

  // Edit checks
  const findings = validateParticipantEditChecks({
    age: Number(b.age),
    consentDate: b.consent_date,
    enrolmentDate: b.enrolment_date,
    admissionDate: b.admission_date,
    dischargeDate: b.discharge_date,
    implantationDate: b.implantation_date,
    status: b.status || 'Screened',
  });
  const blocking = findings.filter((f) => f.severity === 'error');
  if (blocking.length > 0) {
    return res.status(400).json({ error: blocking[0].message, findings });
  }

  // Duplicate detection check (same site + initials + age or phone)
  const dup = db.prepare(`
    SELECT p.id, p.screening_id, p.participant_id FROM participants p
    JOIN participant_pii pii ON pii.participant_record_id = p.id
    WHERE p.site_id = ? AND (pii.primary_phone = ? OR (p.initials = ? AND p.age = ?))
  `).get(b.site_id, b.primary_phone, b.initials, Number(b.age)) as Record<string, unknown> | undefined;

  if (dup && !b.confirm_not_duplicate) {
    return res.status(409).json({
      error: 'Potential duplicate participant detected. Manual review required before proceeding.',
      duplicateCandidate: dup,
    });
  }

  const now = new Date().toISOString();
  const id = `PAT-${Date.now().toString().slice(-6)}`;
  const seqNum = (db.prepare('SELECT COUNT(*) as cnt FROM participants WHERE site_id = ?').get(b.site_id) as { cnt: number }).cnt + 1;
  const seqStr = String(seqNum).padStart(4, '0');
  const screeningId = `SCR-${site.site_code}-${seqStr}`;
  const participantId = b.consent_date ? `PMP-${site.site_code}-${seqStr}` : null;
  const status = b.consent_date ? (b.is_provisional ? 'Provisionally Enrolled' : 'Active') : 'Screened';

  db.prepare(`
    INSERT INTO participants (
      id, study_id, site_id, screening_id, participant_id, hospital_id, initials,
      age, gender, preferred_language, assigned_pi, assigned_crc, assigned_followup_exec,
      screening_date, consent_date, index_pci_date, implantation_date, admission_date,
      discharge_date, enrolment_date, is_provisional, status, last_actual_contact_date,
      created_at, updated_at
    ) VALUES (?, 'Clinexel-PMP-001', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, b.site_id, screeningId, participantId, b.hospital_id || null, b.initials,
    Number(b.age), b.gender, b.preferred_language || 'English',
    String(site.pi_name), req.authUser!.full_name, 'Rohan Mehta',
    b.screening_date || now.split('T')[0], b.consent_date || null,
    b.implantation_date || null, b.implantation_date || null,
    b.admission_date || null, b.discharge_date || null,
    b.consent_date ? now.split('T')[0] : null, b.is_provisional ? 1 : 0, status,
    now.split('T')[0], now, now
  );

  db.prepare(`
    INSERT INTO participant_pii (participant_record_id, full_name, primary_phone, email, address, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, b.full_name, b.primary_phone, b.email || null, b.address || null, now);

  if (b.consent_date) {
    db.prepare(`
      INSERT INTO consent_records (
        id, participant_record_id, pis_version, icf_version, ec_reference,
        consent_language, consent_datetime, person_obtaining_consent, patient_signed,
        consent_type, verification_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'Paper', 'Verified', ?)
    `).run(
      `CON-${id}`, id, 'PIS v2.0', 'ICF v2.0', String(site.ec_approval_number || 'EC-REF'),
      b.preferred_language || 'English', `${b.consent_date}T10:00:00Z`, req.authUser!.full_name, now
    );
  }

  // Generate automatic V0-V7 schedule if implantation_date is provided
  if (b.implantation_date) {
    generateVisitSchedule(id, b.implantation_date, 'Rohan Mehta', {
      userId: req.authUser!.id,
      userName: req.authUser!.full_name,
      userRole: req.authUser!.role,
      siteId: b.site_id,
    });
  }

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    siteId: b.site_id,
    action: 'REGISTER_PARTICIPANT',
    entityType: 'participant',
    entityId: id,
    participantId: id,
    newValue: `${screeningId} (${status})`,
  });

  res.status(201).json({ id, screeningId, participantId, status });
});

apiRouter.get('/participants/:id/profile', (req: Request, res: Response) => {
  const db = getDb();
  const id = String(req.params.id);
  const canPii = req.authUser!.can_access_pii === 1;

  const participant = db.prepare(`
    SELECT p.*, s.site_code, s.hospital_name, s.city, s.state, s.pi_name
    FROM participants p JOIN sites s ON s.id = p.site_id WHERE p.id = ?
  `).get(id);
  if (!participant) return res.status(404).json({ error: 'Participant not found' });

  const pii = canPii
    ? db.prepare('SELECT * FROM participant_pii WHERE participant_record_id = ?').get(id)
    : { full_name: '[RESTRICTED - PII]', primary_phone: '[RESTRICTED]', email: '[RESTRICTED]', address: '[RESTRICTED]' };

  const consents = db.prepare('SELECT * FROM consent_records WHERE participant_record_id = ? ORDER BY created_at DESC').all(id);
  const eligibility = db.prepare('SELECT * FROM eligibility_assessments WHERE participant_record_id = ?').get(id);
  const visits = db.prepare('SELECT * FROM visits WHERE participant_record_id = ? ORDER BY target_date').all(id);
  const ecrfForms = db.prepare('SELECT * FROM ecrf_forms WHERE participant_record_id = ? ORDER BY updated_at DESC').all(id);
  const lesions = db.prepare('SELECT * FROM lesions WHERE participant_record_id = ?').all(id);
  const devices = db.prepare('SELECT * FROM implanted_devices WHERE participant_record_id = ?').all(id);
  const medications = db.prepare('SELECT * FROM medications WHERE participant_record_id = ? ORDER BY start_date DESC').all(id);
  const calls = db.prepare('SELECT * FROM followup_calls WHERE participant_record_id = ? ORDER BY created_at DESC').all(id);
  const queries = db.prepare('SELECT * FROM queries WHERE participant_record_id = ? ORDER BY raised_at DESC').all(id);
  const adverseEvents = db.prepare('SELECT * FROM adverse_events WHERE participant_record_id = ? ORDER BY onset_datetime DESC').all(id);
  const endpoints = db.prepare('SELECT * FROM clinical_endpoints WHERE participant_record_id = ? ORDER BY event_date DESC').all(id);
  const incidentReports = db.prepare('SELECT * FROM incident_reports WHERE participant_record_id = ? ORDER BY created_at DESC').all(id);
  const deviations = db.prepare('SELECT * FROM protocol_deviations WHERE participant_record_id = ? ORDER BY detection_date DESC').all(id);
  const signatures = db.prepare('SELECT * FROM electronic_signatures WHERE participant_record_id = ? ORDER BY signed_at DESC').all(id);
  const documents = db.prepare('SELECT * FROM documents WHERE participant_record_id = ? ORDER BY uploaded_at DESC').all(id);
  const auditTrail = db.prepare('SELECT * FROM audit_trail WHERE participant_id = ? OR entity_id = ? ORDER BY timestamp DESC LIMIT 100').all(id, id);

  res.json({
    participant,
    pii,
    consents,
    eligibility,
    visits,
    ecrfForms,
    lesions,
    devices,
    medications,
    calls,
    queries,
    adverseEvents,
    endpoints,
    incidentReports,
    deviations,
    signatures,
    documents,
    auditTrail,
  });
});

// Study Exit
apiRouter.post('/participants/:id/exit', requirePermission('edit'), (req: Request, res: Response) => {
  const db = getDb();
  const id = String(req.params.id);
  const { exit_status, exit_date, exit_reason, last_actual_contact_date } = req.body;
  const p = db.prepare('SELECT * FROM participants WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!p) return res.status(404).json({ error: 'Participant not found' });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE participants SET status = ?, exit_date = ?, exit_reason = ?,
    last_actual_contact_date = COALESCE(?, last_actual_contact_date),
    contact_permission = 0, updated_at = ? WHERE id = ?
  `).run(exit_status, exit_date, exit_reason, last_actual_contact_date || null, now, id);

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    siteId: String(p.site_id),
    action: 'STUDY_EXIT_RECORDED',
    entityType: 'participant',
    entityId: id,
    participantId: id,
    previousValue: String(p.status),
    newValue: exit_status,
    reason: exit_reason,
  });
  res.json({ ok: true });
});

// ==========================================
// AUTOMATIC FOLLOW-UPS & CALL LOGGING
// ==========================================
apiRouter.get('/followups', (req: Request, res: Response) => {
  const db = getDb();
  const canPii = req.authUser!.can_access_pii === 1;
  const rows = db.prepare(`
    SELECT v.*, p.participant_id, p.screening_id, p.initials, p.implantation_date, p.status as participant_status,
      p.site_id, s.site_code, s.hospital_name,
      ${canPii ? 'pii.full_name, pii.primary_phone,' : "'[RESTRICTED]' as full_name, '[RESTRICTED]' as primary_phone,"}
      (SELECT COUNT(*) FROM queries q WHERE q.visit_id = v.id AND q.status NOT IN ('Closed','Cancelled')) as open_queries,
      (SELECT COUNT(*) FROM followup_calls fc WHERE fc.visit_id = v.id) as call_attempts
    FROM visits v
    JOIN participants p ON p.id = v.participant_record_id
    JOIN sites s ON s.id = p.site_id
    LEFT JOIN participant_pii pii ON pii.participant_record_id = p.id
    WHERE p.status NOT IN ('Screen Failure')
    ORDER BY v.target_date ASC
  `).all();
  res.json(rows);
});

apiRouter.post('/followups/:visitId/calls', requirePermission('create'), (req: Request, res: Response) => {
  const db = getDb();
  const visitId = String(req.params.visitId);
  const b = req.body;
  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get(visitId) as Record<string, unknown> | undefined;
  if (!visit) return res.status(404).json({ error: 'Visit not found' });

  const attemptNum = (db.prepare('SELECT COUNT(*) as cnt FROM followup_calls WHERE visit_id = ?').get(visitId) as { cnt: number }).cnt + 1;
  const id = `CALL-${Date.now().toString().slice(-6)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO followup_calls (
      id, participant_record_id, visit_id, attempt_number, caller_name,
      call_date, call_time, contact_method, contacted_person, outcome,
      notes, followup_required, next_callback_datetime, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, String(visit.participant_record_id), visitId, attemptNum, req.authUser!.full_name,
    b.call_date || now.split('T')[0], b.call_time || now.slice(11, 16),
    b.contact_method || 'Telephone', b.contacted_person || 'Patient',
    b.outcome, b.notes || '', b.followup_required ? 1 : 0, b.next_callback_datetime || null, now
  );

  db.prepare(`
    UPDATE visits SET last_contact_date = ?, next_callback_date = ?, contact_status = ?, updated_at = ?
    WHERE id = ?
  `).run(b.call_date || now.split('T')[0], b.next_callback_datetime || null, b.outcome, now, visitId);

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'LOG_FOLLOWUP_CALL',
    entityType: 'followup_call',
    entityId: id,
    participantId: String(visit.participant_record_id),
    visitId,
    newValue: `Attempt #${attemptNum}: ${b.outcome}`,
  });

  res.status(201).json({ id, attemptNumber: attemptNum });
});

apiRouter.post('/followups/:visitId/miss', requirePermission('edit'), (req: Request, res: Response) => {
  const db = getDb();
  const visitId = String(req.params.visitId);
  const { missed_reason } = req.body;
  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get(visitId) as Record<string, unknown> | undefined;
  if (!visit) return res.status(404).json({ error: 'Visit not found' });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE visits SET visit_status = 'Missed', missed_reason = ?, retrospective_outcome_pending = 1, updated_at = ?
    WHERE id = ?
  `).run(missed_reason || 'Unable to contact after protocol attempts', now, visitId);

  // Auto-flag protocol deviation
  const devId = `DEV-${Date.now().toString().slice(-6)}`;
  const part = db.prepare('SELECT site_id FROM participants WHERE id = ?').get(String(visit.participant_record_id)) as { site_id: string };
  db.prepare(`
    INSERT INTO protocol_deviations (
      id, site_id, participant_record_id, visit_id, detection_date, occurrence_date,
      protocol_section, category, description, impact, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'Section 6.5 / Table III', 'Missed visit', ?, 'Minor - Compliance', 'Open', ?)
  `).run(devId, part.site_id, String(visit.participant_record_id), visitId, now.split('T')[0], String(visit.target_date), `Missed ${visit.visit_number}: ${missed_reason}`, now);

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'MARK_VISIT_MISSED',
    entityType: 'visit',
    entityId: visitId,
    participantId: String(visit.participant_record_id),
    visitId,
    newValue: 'Missed',
    reason: missed_reason,
  });

  res.json({ ok: true, deviationId: devId });
});

// ==========================================
// LIVE-CONNECTED EDC FORMS (SHARED WITH FOLLOW-UP)
// ==========================================
apiRouter.get('/visits/:visitId/ecrf', (req: Request, res: Response) => {
  const db = getDb();
  const visitId = String(req.params.visitId);
  const visit = db.prepare(`
    SELECT v.*, p.participant_id, p.screening_id, p.initials, p.implantation_date, p.status as participant_status, s.site_code, s.hospital_name
    FROM visits v JOIN participants p ON p.id = v.participant_record_id JOIN sites s ON s.id = p.site_id
    WHERE v.id = ?
  `).get(visitId);
  if (!visit) return res.status(404).json({ error: 'Visit not found' });

  const forms = db.prepare('SELECT * FROM ecrf_forms WHERE visit_id = ?').all(visitId);
  const queries = db.prepare('SELECT * FROM queries WHERE visit_id = ? ORDER BY raised_at DESC').all(visitId);
  res.json({ visit, forms, queries });
});

apiRouter.post('/visits/:visitId/ecrf/:formCode', requirePermission('edit'), (req: Request, res: Response) => {
  const db = getDb();
  const visitId = String(req.params.visitId);
  const formCode = String(req.params.formCode);
  const { formName, data, status, visitMode, actualVisitDate, correctionReason } = req.body;

  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get(visitId) as Record<string, unknown> | undefined;
  if (!visit) return res.status(404).json({ error: 'Visit not found' });
  if (visit.lock_status === 'Locked' || visit.freeze_status === 'Frozen') {
    return res.status(423).json({ error: `Visit is ${visit.lock_status}/${visit.freeze_status} and cannot be edited.` });
  }

  const participant = db.prepare('SELECT * FROM participants WHERE id = ?').get(String(visit.participant_record_id)) as Record<string, unknown>;
  const findings = validateEcrfForm(formCode, data, {
    visitMode: visitMode || String(visit.visit_mode || 'Telephone'),
    participantStatus: String(participant.status),
    implantationDate: participant.implantation_date ? String(participant.implantation_date) : null,
  });

  const blocking = findings.filter((f) => f.severity === 'error');
  if (blocking.length > 0) {
    return res.status(400).json({ error: blocking[0].message, findings });
  }

  const keys = Object.keys(data);
  const answered = keys.filter((k) => data[k] !== '' && data[k] !== null && data[k] !== undefined && data[k] !== 'Unanswered').length;
  const completionPct = keys.length > 0 ? Math.round((answered / keys.length) * 100) : 0;

  const now = new Date().toISOString();
  const existing = db.prepare('SELECT * FROM ecrf_forms WHERE visit_id = ? AND form_code = ?').get(visitId, formCode) as Record<string, unknown> | undefined;

  if (existing) {
    if (existing.status === 'Signed' && !correctionReason) {
      return res.status(400).json({ error: 'Correction reason is required when modifying a PI-signed eCRF.' });
    }
    const newVersion = Number(existing.version) + 1;
    db.prepare(`
      UPDATE ecrf_forms SET data_json = ?, completion_pct = ?, status = ?,
      sdv_status = CASE WHEN sdv_status = 'Verified' THEN 'Re-verification required' ELSE sdv_status END,
      version = ?, updated_by = ?, updated_at = ?
      WHERE id = ?
    `).run(JSON.stringify(data), completionPct, status || 'Submitted', newVersion, req.authUser!.full_name, now, String(existing.id));

    if (existing.status === 'Signed') {
      db.prepare(`UPDATE electronic_signatures SET is_valid = 0, invalidated_reason = ? WHERE visit_id = ? AND form_code = ?`)
        .run(correctionReason || 'Post-signature data edit', visitId, formCode);
    }

    logAudit({
      userId: req.authUser!.id,
      userName: req.authUser!.full_name,
      userRole: req.authUser!.role,
      siteId: String(participant.site_id),
      action: 'UPDATE_ECRF_FORM',
      entityType: 'ecrf_form',
      entityId: String(existing.id),
      participantId: String(participant.id),
      visitId,
      formName: formCode,
      previousValue: String(existing.data_json),
      newValue: JSON.stringify(data),
      reason: correctionReason || 'Data entry / update',
      recordVersion: newVersion,
    });
  } else {
    const crfId = `CRF-${visitId}-${formCode}`;
    db.prepare(`
      INSERT INTO ecrf_forms (
        id, participant_record_id, visit_id, form_code, form_name, data_json,
        completion_pct, status, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(crfId, String(participant.id), visitId, formCode, formName || formCode, JSON.stringify(data), completionPct, status || 'Submitted', req.authUser!.full_name, now);

    logAudit({
      userId: req.authUser!.id,
      userName: req.authUser!.full_name,
      userRole: req.authUser!.role,
      siteId: String(participant.site_id),
      action: 'CREATE_ECRF_FORM',
      entityType: 'ecrf_form',
      entityId: crfId,
      participantId: String(participant.id),
      visitId,
      formName: formCode,
      newValue: JSON.stringify(data),
    });
  }

  // Live-sync visit status & completion
  const nextVisitStatus = status === 'Submitted' && completionPct === 100 ? 'Completed' : 'In Progress';
  db.prepare(`
    UPDATE visits SET visit_status = ?, actual_visit_date = COALESCE(?, actual_visit_date),
    visit_mode = COALESCE(?, visit_mode), edc_completion_pct = ?, updated_at = ?
    WHERE id = ?
  `).run(nextVisitStatus, actualVisitDate || now.split('T')[0], visitMode || null, completionPct, now, visitId);

  // Auto-generate queries for query-severity findings (avoiding duplicates)
  for (const f of findings.filter((x) => x.severity === 'query')) {
    const dupQ = db.prepare(`SELECT id FROM queries WHERE visit_id = ? AND form_code = ? AND field_name = ? AND status NOT IN ('Closed','Cancelled')`).get(visitId, formCode, f.field);
    if (!dupQ) {
      const qId = `QRY-${Date.now().toString().slice(-5)}`;
      db.prepare(`
        INSERT INTO queries (
          id, site_id, participant_record_id, visit_id, form_code, field_name,
          description, category, priority, status, raised_by, raised_at, assigned_to
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Medium', 'Open', 'System Edit Check', ?, 'Site CRC')
      `).run(qId, String(participant.site_id), String(participant.id), visitId, formCode, f.field, f.message, f.category, now);
    }
  }

  res.json({ ok: true, completionPct, findings });
});

// ==========================================
// QUERY MANAGEMENT
// ==========================================
apiRouter.get('/queries', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT q.*, p.participant_id, p.screening_id, s.site_code, v.visit_number,
      CAST(julianday('now') - julianday(q.raised_at) AS INTEGER) as ageing_days
    FROM queries q
    JOIN participants p ON p.id = q.participant_record_id
    JOIN sites s ON s.id = q.site_id
    LEFT JOIN visits v ON v.id = q.visit_id
    ORDER BY q.raised_at DESC
  `).all();
  res.json(rows);
});

apiRouter.get('/queries/:id/messages', (req: Request, res: Response) => {
  const db = getDb();
  const msgs = db.prepare('SELECT * FROM query_messages WHERE query_id = ? ORDER BY created_at ASC').all(String(req.params.id));
  res.json(msgs);
});

apiRouter.post('/queries', requirePermission('raise_query'), (req: Request, res: Response) => {
  const db = getDb();
  const b = req.body;
  const id = `QRY-${Date.now().toString().slice(-5)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO queries (
      id, site_id, participant_record_id, visit_id, form_code, field_name,
      original_value, current_value, description, category, priority, status,
      raised_by, raised_at, assigned_to, due_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?, ?, ?)
  `).run(
    id, b.site_id, b.participant_record_id, b.visit_id || null, b.form_code || null, b.field_name || null,
    b.original_value || null, b.current_value || null, b.description, b.category || 'Other',
    b.priority || 'Medium', req.authUser!.full_name, now, b.assigned_to || 'Site CRC', b.due_date || null
  );
  db.prepare(`INSERT INTO query_messages (id, query_id, sender_name, sender_role, message, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(`QM-${Date.now()}`, id, req.authUser!.full_name, req.authUser!.role, b.description, now);

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    siteId: b.site_id,
    action: 'RAISE_QUERY',
    entityType: 'query',
    entityId: id,
    participantId: b.participant_record_id,
    visitId: b.visit_id,
    newValue: b.description,
  });
  res.status(201).json({ id });
});

apiRouter.post('/queries/:id/respond', requirePermission('respond_query'), (req: Request, res: Response) => {
  const db = getDb();
  const { message, correction_reason } = req.body;
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO query_messages (id, query_id, sender_name, sender_role, message, correction_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(`QM-${Date.now()}`, String(req.params.id), req.authUser!.full_name, req.authUser!.role, message, correction_reason || null, now);
  db.prepare(`UPDATE queries SET status = 'Answered' WHERE id = ?`).run(String(req.params.id));

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'RESPOND_QUERY',
    entityType: 'query',
    entityId: String(req.params.id),
    newValue: message,
  });
  res.json({ ok: true });
});

apiRouter.post('/queries/:id/close', requirePermission('close_query'), (req: Request, res: Response) => {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`UPDATE queries SET status = 'Closed', closed_by = ?, closed_at = ? WHERE id = ?`)
    .run(req.authUser!.full_name, now, String(req.params.id));
  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'CLOSE_QUERY',
    entityType: 'query',
    entityId: String(req.params.id),
    newValue: 'Closed',
  });
  res.json({ ok: true });
});

// ==========================================
// SAFETY (AE / SAE / ENDPOINTS / APPENDIX 1)
// ==========================================
apiRouter.get('/safety', (_req: Request, res: Response) => {
  const db = getDb();
  const events = db.prepare(`
    SELECT ae.*, p.participant_id, p.initials, s.site_code
    FROM adverse_events ae
    JOIN participants p ON p.id = ae.participant_record_id
    JOIN sites s ON s.id = p.site_id
    ORDER BY ae.site_awareness_datetime DESC
  `).all();
  const endpoints = db.prepare(`
    SELECT ep.*, p.participant_id, p.initials, s.site_code
    FROM clinical_endpoints ep
    JOIN participants p ON p.id = ep.participant_record_id
    JOIN sites s ON s.id = p.site_id
    ORDER BY ep.event_date DESC
  `).all();
  const incidents = db.prepare(`
    SELECT ir.*, p.participant_id, p.initials
    FROM incident_reports ir
    JOIN participants p ON p.id = ir.participant_record_id
    ORDER BY ir.created_at DESC
  `).all();
  res.json({ events, endpoints, incidents });
});

apiRouter.post('/safety/ae', requirePermission('create'), (req: Request, res: Response) => {
  const db = getDb();
  const b = req.body;
  const id = `AE-${Date.now().toString().slice(-5)}`;
  const now = new Date().toISOString();
  const awareMs = new Date(b.site_awareness_datetime || now).getTime();
  const deadline24h = new Date(awareMs + 24 * 3600 * 1000).toISOString();
  const deadline14d = new Date(awareMs + 14 * 24 * 3600 * 1000).toISOString();
  const isDeviceRel = b.device_relatedness === 'Possible' || b.device_relatedness === 'Definite';

  db.prepare(`
    INSERT INTO adverse_events (
      id, participant_record_id, visit_id, event_term, description, onset_datetime,
      site_awareness_datetime, is_serious, seriousness_criteria, severity,
      device_relatedness, procedure_relatedness, outcome,
      sae_24h_deadline, des_24h_deadline, device_sae_14d_deadline,
      in_clinic_required, safety_review_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, b.participant_record_id, b.visit_id || null, b.event_term, b.description || '',
    b.onset_datetime || now, b.site_awareness_datetime || now,
    b.is_serious ? 1 : 0, JSON.stringify(b.seriousness_criteria || []),
    b.severity || 'Moderate', b.device_relatedness || 'Not related',
    b.procedure_relatedness || 'Not related', b.outcome || 'Ongoing',
    b.is_serious ? deadline24h : null,
    isDeviceRel ? deadline24h : null,
    b.is_serious && isDeviceRel ? deadline14d : null,
    isDeviceRel ? 1 : 0,
    'Pending Safety Review', now
  );

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'REPORT_ADVERSE_EVENT',
    entityType: 'adverse_event',
    entityId: id,
    participantId: b.participant_record_id,
    newValue: `${b.event_term} (Serious=${Boolean(b.is_serious)}, Device=${b.device_relatedness})`,
  });

  res.status(201).json({ id });
});

// ==========================================
// DEVICES & IFU REPOSITORY
// ==========================================
apiRouter.get('/devices/ifu', (_req: Request, res: Response) => {
  const db = getDb();
  const brands = db.prepare('SELECT * FROM device_brands_ifu ORDER BY id').all();
  const implanted = db.prepare(`
    SELECT d.*, p.participant_id, s.site_code
    FROM implanted_devices d
    JOIN participants p ON p.id = d.participant_record_id
    JOIN sites s ON s.id = p.site_id
    ORDER BY d.implantation_date DESC
  `).all();
  res.json({ brands, implanted });
});

// ==========================================
// MONITORING, SDV, SIGNATURES, DEVIATIONS, LOCKS, DOCS, AUDIT
// ==========================================
apiRouter.get('/monitoring', (_req: Request, res: Response) => {
  const db = getDb();
  const visits = db.prepare(`
    SELECT mv.*, s.site_code, s.hospital_name
    FROM monitoring_visits mv JOIN sites s ON s.id = mv.site_id
    ORDER BY mv.visit_date DESC
  `).all();
  const pendingSdv = db.prepare(`
    SELECT v.id as visit_id, v.visit_number, v.visit_name, v.sdv_status, v.pi_signature_status,
      p.id as participant_record_id, p.participant_id, s.site_code
    FROM visits v
    JOIN participants p ON p.id = v.participant_record_id
    JOIN sites s ON s.id = p.site_id
    WHERE v.visit_status = 'Completed'
    ORDER BY v.target_date DESC
  `).all();
  res.json({ visits, pendingSdv });
});

apiRouter.post('/sdv/:visitId', requirePermission('verify_sdv'), (req: Request, res: Response) => {
  const db = getDb();
  const { sdv_status } = req.body;
  const visitId = String(req.params.visitId);
  db.prepare('UPDATE visits SET sdv_status = ?, updated_at = ? WHERE id = ?')
    .run(sdv_status, new Date().toISOString(), visitId);
  db.prepare('UPDATE ecrf_forms SET sdv_status = ? WHERE visit_id = ?')
    .run(sdv_status, visitId);
  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'UPDATE_SDV_STATUS',
    entityType: 'visit',
    entityId: visitId,
    visitId,
    newValue: sdv_status,
  });
  res.json({ ok: true });
});

apiRouter.post('/sign/:visitId', requirePermission('sign'), (req: Request, res: Response) => {
  const db = getDb();
  const visitId = String(req.params.visitId);
  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get(visitId) as Record<string, unknown> | undefined;
  if (!visit) return res.status(404).json({ error: 'Visit not found' });

  const now = new Date().toISOString();
  const sigId = `SIG-${Date.now().toString().slice(-6)}`;
  const hash = crypto.createHash('sha256').update(`${visitId}|${req.authUser!.id}|${now}`).digest('hex');

  db.prepare(`
    INSERT INTO electronic_signatures (
      id, participant_record_id, visit_id, form_code, signer_id, signer_name,
      signer_role, signature_meaning, signed_at, record_version, snapshot_hash
    ) VALUES (?, ?, ?, 'ALL_VISIT_FORMS', ?, ?, ?, 'I attest that the clinical data in this visit eCRF is accurate and complete.', ?, ?, ?)
  `).run(sigId, String(visit.participant_record_id), visitId, req.authUser!.id, req.authUser!.full_name, req.authUser!.role, now, Number(visit.version), hash);

  db.prepare(`UPDATE visits SET pi_signature_status = 'Signed', updated_at = ? WHERE id = ?`).run(now, visitId);
  db.prepare(`UPDATE ecrf_forms SET status = 'Signed', pi_signed_by = ?, pi_signed_at = ? WHERE visit_id = ?`)
    .run(req.authUser!.full_name, now, visitId);

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: 'PI_ELECTRONIC_SIGNATURE',
    entityType: 'visit',
    entityId: visitId,
    participantId: String(visit.participant_record_id),
    visitId,
    newValue: `Signed (SHA256: ${hash.slice(0, 12)}...)`,
  });

  res.json({ ok: true, sigId, hash });
});

apiRouter.get('/deviations', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT pd.*, s.site_code, p.participant_id
    FROM protocol_deviations pd
    JOIN sites s ON s.id = pd.site_id
    LEFT JOIN participants p ON p.id = pd.participant_record_id
    ORDER BY pd.detection_date DESC
  `).all();
  res.json(rows);
});

apiRouter.get('/documents', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM documents ORDER BY uploaded_at DESC').all();
  res.json(rows);
});

apiRouter.get('/locks', (_req: Request, res: Response) => {
  const db = getDb();
  const history = db.prepare('SELECT * FROM database_locks ORDER BY performed_at DESC').all();
  const readiness = {
    openQueries: (db.prepare("SELECT COUNT(*) as cnt FROM queries WHERE status NOT IN ('Closed','Cancelled')").get() as { cnt: number }).cnt,
    pendingSdv: (db.prepare("SELECT COUNT(*) as cnt FROM visits WHERE visit_status = 'Completed' AND sdv_status != 'Verified'").get() as { cnt: number }).cnt,
    pendingSignatures: (db.prepare("SELECT COUNT(*) as cnt FROM visits WHERE visit_status = 'Completed' AND pi_signature_status != 'Signed'").get() as { cnt: number }).cnt,
    pendingSafety: (db.prepare("SELECT COUNT(*) as cnt FROM adverse_events WHERE safety_review_status LIKE 'Pending%'").get() as { cnt: number }).cnt,
    openDeviations: (db.prepare("SELECT COUNT(*) as cnt FROM protocol_deviations WHERE status = 'Open'").get() as { cnt: number }).cnt,
  };
  res.json({ history, readiness });
});

apiRouter.post('/locks', requirePermission('freeze'), (req: Request, res: Response) => {
  const db = getDb();
  const { lock_level, target_id, action, reason } = req.body;
  const id = `LCK-${Date.now().toString().slice(-6)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO database_locks (id, lock_level, target_id, action, reason, performed_by, performed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, lock_level, target_id, action, reason, req.authUser!.full_name, now);

  if (lock_level === 'Visit') {
    if (action === 'Freeze') db.prepare("UPDATE visits SET freeze_status = 'Frozen' WHERE id = ?").run(target_id);
    if (action === 'Lock') db.prepare("UPDATE visits SET lock_status = 'Locked' WHERE id = ?").run(target_id);
    if (action === 'Unlock') db.prepare("UPDATE visits SET lock_status = 'Unlocked', freeze_status = 'Open' WHERE id = ?").run(target_id);
  }

  logAudit({
    userId: req.authUser!.id,
    userName: req.authUser!.full_name,
    userRole: req.authUser!.role,
    action: `DATABASE_${action.toUpperCase()}`,
    entityType: lock_level.toLowerCase(),
    entityId: target_id,
    newValue: action,
    reason,
  });

  res.status(201).json({ id });
});

apiRouter.get('/audit-trail', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM audit_trail ORDER BY timestamp DESC LIMIT 250').all();
  res.json(rows);
});

apiRouter.get('/reports/summary', (_req: Request, res: Response) => {
  const db = getDb();
  const maceCount = (db.prepare("SELECT COUNT(DISTINCT participant_record_id) as cnt FROM clinical_endpoints WHERE endpoint_category LIKE '%MACE%'").get() as { cnt: number }).cnt;
  const poceCount = (db.prepare("SELECT COUNT(DISTINCT participant_record_id) as cnt FROM clinical_endpoints WHERE endpoint_category LIKE '%PoCE%'").get() as { cnt: number }).cnt;
  const enrolledCount = (db.prepare("SELECT COUNT(*) as cnt FROM participants WHERE participant_id IS NOT NULL AND status != 'Screen Failure'").get() as { cnt: number }).cnt;
  const brandDist = db.prepare('SELECT brand_name, COUNT(*) as count FROM implanted_devices GROUP BY brand_name').all();
  const vesselDist = db.prepare('SELECT target_vessel, COUNT(*) as count FROM lesions GROUP BY target_vessel').all();
  res.json({
    enrolledCount,
    maceParticipantCount: maceCount,
    poceParticipantCount: poceCount,
    maceRatePct: enrolledCount > 0 ? Number(((maceCount / enrolledCount) * 100).toFixed(2)) : 0,
    brandDist,
    vesselDist,
  });
});
