import { getDb, logAudit } from './connection.js';
import { generateVisitSchedule } from '../services/visitScheduler.js';

export function seedDatabaseIfEmpty(): void {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM study_config').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const now = new Date().toISOString();
  const today = now.split('T')[0];

  // 1. Study Configuration
  db.prepare(`
    INSERT INTO study_config (
      id, study_id, protocol_version, protocol_date, study_title, ctri_number,
      sponsor, cro, study_design, country, planned_enrolment, calculated_sample_size,
      enrolment_duration_months, followup_duration_months, max_study_duration_months,
      participant_id_pattern, is_active, amendment_notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'CFG-001',
    'Clinexel-PMP-001',
    '2.0',
    '2025-04-02',
    'Post-Market Clinical Follow-up to evaluate Clinical Outcomes after Implantation of Biodegradable Polymer based Sirolimus Eluting Coronary Stent System.',
    'CTRI/2024/09/073861',
    'Purple MicroPort Cardiovascular Private Limited',
    'Clinexel Life Sciences Pvt. Ltd.',
    'Prospective, Multicentre, Observational, Non-interventional, Open-label, Non-randomized, Real-world PMCF / PASS Registry',
    'India',
    1500,
    1350,
    36,
    60,
    96,
    'PMP-{SITE}-{SEQ}',
    1,
    'Version 2.0 dated 02 April 2025 — Baseline plus 7 scheduled follow-ups (1m, 6m, 12m, 24m, 36m, 48m, 60m)',
    now
  );

  // 2. 14 Clinical Roles & Users
  const users = [
    ['USR-01', 'crc.mumbai', 'Ananya Deshmukh', 'ananya.deshmukh@kem-pmp.in', 'Clinical Research Coordinator', 'KEM Hospital, Mumbai', 1, 'Active', '2025-01-01', '2030-12-31', 1, ['view', 'create', 'edit', 'correct', 'respond_query', 'upload_documents', 'access_pii']],
    ['USR-02', 'pi.mumbai', 'Dr. Rajesh Kulkarni', 'r.kulkarni@kem-pmp.in', 'Principal Investigator', 'KEM Hospital, Mumbai', 1, 'Active', '2025-01-01', '2030-12-31', 1, ['view', 'create', 'edit', 'correct', 'review', 'respond_query', 'sign', 'upload_documents', 'access_pii']],
    ['USR-03', 'subi.mumbai', 'Dr. Sneha Patil', 's.patil@kem-pmp.in', 'Sub-Investigator', 'KEM Hospital, Mumbai', 1, 'Active', '2025-01-01', '2030-12-31', 1, ['view', 'create', 'edit', 'review', 'respond_query', 'access_pii']],
    ['USR-04', 'fup.exec', 'Rohan Mehta', 'rohan.mehta@clinexel.com', 'Follow-up Executive', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 1, ['view', 'create', 'edit', 'respond_query', 'access_pii']],
    ['USR-05', 'cra.monitor', 'Priya Nair', 'priya.nair@clinexel.com', 'Clinical Research Associate / Monitor', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'review', 'raise_query', 'verify_sdv', 'upload_documents']],
    ['USR-06', 'cdm.lead', 'Vikram Joshi', 'vikram.joshi@clinexel.com', 'Clinical Data Manager', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'review', 'raise_query', 'close_query', 'reopen_query', 'freeze', 'lock', 'export']],
    ['USR-07', 'med.rev', 'Dr. Arvind Menon', 'arvind.menon@clinexel.com', 'Medical Reviewer', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'review', 'raise_query', 'close_query']],
    ['USR-08', 'safety.off', 'Dr. Kavita Rao', 'kavita.rao@clinexel.com', 'Safety Officer', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'create', 'edit', 'review', 'raise_query', 'upload_documents', 'export']],
    ['USR-09', 'cro.pm', 'Siddharth Verma', 'siddharth.verma@clinexel.com', 'CRO Project Manager', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'review', 'export', 'upload_documents']],
    ['USR-10', 'sponsor.adm', 'Meera Krishnan', 'meera.k@purplemicroport.in', 'Sponsor Admin', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'review', 'export']],
    ['USR-11', 'qa.officer', 'Neha Kapoor', 'neha.kapoor@clinexel.com', 'Quality Assurance Officer', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'review', 'raise_query', 'unlock', 'export']],
    ['USR-12', 'biostat', 'Dr. Suresh Iyer', 'suresh.iyer@clinexel.com', 'Biostatistician', 'Clinexel Life Sciences Pvt. Ltd.', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'export']],
    ['USR-13', 'auditor.ro', 'External Auditor', 'auditor@regulatory-review.org', 'Authorized Read-Only Auditor', 'Independent Audit Body', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view']],
    ['USR-14', 'sys.admin', 'IT Administrator', 'sysadmin@clinexel.com', 'System Super Admin', 'Clinexel IT Operations', 1, 'Active', '2025-01-01', '2030-12-31', 0, ['view', 'create', 'edit', 'freeze', 'unlock']],
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (
      id, username, full_name, email, role, organization, mfa_enabled,
      status, delegation_valid_from, delegation_valid_to, can_access_pii,
      permissions_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const u of users) {
    insertUser.run(
      u[0] as string, u[1] as string, u[2] as string, u[3] as string, u[4] as string,
      u[5] as string, u[6] as number, u[7] as string, u[8] as string, u[9] as string,
      u[10] as number, JSON.stringify(u[11]), now
    );
  }

  // 3. Sites Master
  const sites = [
    ['SITE-001', 'S001', 'Seth G.S. Medical College & KEM Hospital', 'Acharya Donde Marg, Parel', 'Mumbai', 'Maharashtra', 'Dr. Rajesh Kulkarni', 'Dr. Sneha Patil', 'Ananya Deshmukh', 'cardio.trials@kem.edu', '+91-22-24107000', 'Priya Nair', 250, '2024-10-12', '2024-10-20', '2024-11-15', 'IEC-II KEM Hospital', 'EC/OA-118/2024', '2024-11-01', '2026-10-31', '2.0', 'ICF v2.0', 'English, Hindi, Marathi', 1, 'Active'],
    ['SITE-002', 'S002', 'U.N. Mehta Institute of Cardiology & Research Centre', 'Civil Hospital Campus, Asarwa', 'Ahmedabad', 'Gujarat', 'Dr. Bhavesh Shah', 'Dr. Kiran Patel', 'Pooja Desai', 'research@unmicrc.org', '+91-79-22684220', 'Priya Nair', 220, '2024-10-18', '2024-11-02', '2024-12-01', 'UNMICRC Ethics Committee', 'UNMICRC/EC/2024/89', '2024-11-18', '2026-11-17', '2.0', 'ICF v2.0', 'English, Hindi', 1, 'Active'],
    ['SITE-003', 'S003', 'Sri Jayadeva Institute of Cardiovascular Sciences', 'Bannerghatta Road, Jayanagar 9th Block', 'Bengaluru', 'Karnataka', 'Dr. Manjunath Rao', 'Dr. Deepa Hegde', 'Karthik Shetty', 'trials@jayadevacardiology.com', '+91-80-22977400', 'Priya Nair', 250, '2024-11-05', '2024-11-19', '2024-12-18', 'SJICSR Institutional EC', 'SJICSR/EC/2024/412', '2024-12-02', '2026-12-01', '2.0', 'ICF v2.0', 'English, Hindi', 1, 'Active'],
    ['SITE-004', 'S004', 'Nizam Institute of Medical Sciences (NIMS)', 'Punjagutta', 'Hyderabad', 'Telangana', 'Dr. Srinivas Reddy', 'Dr. Lakshmi Narayana', 'Swathi Goud', 'ec.cardio@nims.edu.in', '+91-40-23489000', 'Priya Nair', 180, '2024-12-01', '2024-12-15', '2025-01-20', 'NIMS Institutional Ethics Committee', 'NIMS/EC/2025/014', '2025-01-05', '2027-01-04', '2.0', 'ICF v2.0', 'English, Hindi', 1, 'Active'],
    ['SITE-005', 'S005', 'All India Institute of Medical Sciences (AIIMS)', 'Ansari Nagar', 'New Delhi', 'Delhi', 'Dr. Sandeep Seth', 'Dr.Nitish Naik', 'Amit Sharma', 'ctri.cardio@aiims.edu', '+91-11-26588500', 'Priya Nair', 200, '2025-01-10', '2025-01-25', null, 'AIIMS Institute Ethics Committee', 'IEC-902/03.01.2025', null, null, '2.0', 'ICF v2.0', 'English, Hindi', 0, 'Pending Approval'],
  ];

  const insertSite = db.prepare(`
    INSERT INTO sites (
      id, site_code, hospital_name, address, city, state, pi_name, sub_investigators,
      coordinators, contact_email, contact_phone, assigned_monitor, enrolment_target,
      qualification_date, selection_date, initiation_date, ec_name, ec_approval_number,
      ec_approval_date, ec_approval_validity, approved_protocol_version, approved_consent_versions,
      approved_languages, training_completed, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of sites) {
    insertSite.run(...s, now);
  }

  // Assign site users
  db.prepare(`INSERT INTO user_site_assignments (id, user_id, site_id, role_at_site, valid_from) VALUES (?, ?, ?, ?, ?)`).run('USA-01', 'USR-01', 'SITE-001', 'CRC', '2025-01-01');
  db.prepare(`INSERT INTO user_site_assignments (id, user_id, site_id, role_at_site, valid_from) VALUES (?, ?, ?, ?, ?)`).run('USA-02', 'USR-02', 'SITE-001', 'PI', '2025-01-01');
  db.prepare(`INSERT INTO user_site_assignments (id, user_id, site_id, role_at_site, valid_from) VALUES (?, ?, ?, ?, ?)`).run('USA-03', 'USR-03', 'SITE-001', 'Sub-I', '2025-01-01');

  // 4. 8 Study Device Brands & IFU Master
  const sizesDiam = JSON.stringify([2.0, 2.25, 2.5, 2.75, 3.0, 3.5, 4.0, 4.5]);
  const sizesLen = JSON.stringify([8, 13, 16, 19, 24, 29, 32, 37, 40, 44, 48]);
  const brands = [
    ['DEV-BR-01', 'GENXSYNC', 'GenXSync', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'Poly(L-lactide) & 50:50 Poly(D,L-lactide-co-glycolide)', sizesDiam, sizesLen, 'Appendix 2', 'IFU-GX-2.0', 1, 'Symptomatic ischemic heart disease due to de novo native coronary artery lesions', 'Hypersensitivity to Sirolimus, L605 CoCr, PLLA/PLGA, antiplatelets; women of childbearing potential', 'Ensure adequate DAPT; do not exceed RBP', 'Stent thrombosis, restenosis, MI, cardiac death, coronary dissection, bleeding'],
    ['DEV-BR-02', 'GENXSYNC Plus', 'GenXSync Plus', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 3', 'IFU-GXP-2.0', 1, 'De novo native coronary lesions', 'Hypersensitivity to Sirolimus/CoCr/Polymer', 'Verify vessel diameter prior to inflation', 'Restenosis, thrombosis, acute closure'],
    ['DEV-BR-03', 'Treat', 'TREAT', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 4', 'IFU-TRT-2.0', 0, 'De novo native coronary lesions (Pending visual IFU verification)', 'Standard DES contraindications', 'Standard DES warnings', 'Standard DES adverse events'],
    ['DEV-BR-04', 'Breed', 'BREED', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 5', 'IFU-BRD-2.0', 0, 'De novo native coronary lesions (Pending visual IFU verification)', 'Standard DES contraindications', 'Standard DES warnings', 'Standard DES adverse events'],
    ['DEV-BR-05', 'E.novate', 'Enovate / E-novate', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 6', 'IFU-ENV-2.0', 0, 'De novo native coronary lesions (Pending visual IFU verification)', 'Standard DES contraindications', 'Standard DES warnings', 'Standard DES adverse events'],
    ['DEV-BR-06', 'Flexibite', 'FLEXIBITE', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 7', 'IFU-FLX-2.0', 0, 'De novo native coronary lesions (Pending visual IFU verification)', 'Standard DES contraindications', 'Standard DES warnings', 'Standard DES adverse events'],
    ['DEV-BR-07', 'GenPlus', 'Gen Plus', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 8', 'IFU-GP-2.0', 0, 'De novo native coronary lesions (Pending visual IFU verification)', 'Standard DES contraindications', 'Standard DES warnings', 'Standard DES adverse events'],
    ['DEV-BR-08', 'Yalimus', 'YALIMUS', 'Purple MicroPort Cardiovascular Pvt. Ltd.', 'Sirolimus (Biodegradable Polymer)', 'L605 Cobalt Chromium Alloy', 'PLLA / PLGA', sizesDiam, sizesLen, 'Appendix 9', 'IFU-YLM-2.0', 0, 'De novo native coronary lesions (Pending visual IFU verification)', 'Standard DES contraindications', 'Standard DES warnings', 'Standard DES adverse events'],
  ];
  const insertBrand = db.prepare(`
    INSERT INTO device_brands_ifu (
      id, brand_name, aliases, manufacturer, drug_coating, alloy_material,
      polymer_material, diameters_mm, lengths_mm, ifu_appendix, ifu_version,
      human_verified, indications, contraindications, warnings, potential_adverse_events
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const b of brands) {
    insertBrand.run(...b);
  }

  // 5. Participants + PII + Consent + Eligibility + Visits + eCRF + Devices + Meds
  // Use dates relative to today so "Today's follow-ups", "Upcoming", "Overdue" are always live!
  const offsetDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const sampleParticipants = [
    {
      id: 'PAT-001', siteId: 'SITE-001', screeningId: 'SCR-S001-0001', participantId: 'PMP-S001-0001',
      hospitalId: 'KEM-99281', initials: 'R.S.K.', fullName: 'Ramesh Shantaram Kamble', age: 58, gender: 'Male',
      phone: '+91-9820112233', lang: 'Marathi', implantDate: offsetDays(-30), // V1 (1 month) is TODAY!
      status: 'Active', isProvisional: 0, brand: 'GENXSYNC', diam: 3.0, len: 24, vessel: 'LAD',
    },
    {
      id: 'PAT-002', siteId: 'SITE-001', screeningId: 'SCR-S001-0002', participantId: 'PMP-S001-0002',
      hospitalId: 'KEM-99410', initials: 'S.M.J.', fullName: 'Sunita Madhukar Joshi', age: 64, gender: 'Female',
      phone: '+91-9820445566', lang: 'Hindi', implantDate: offsetDays(-185), // V2 (6 month) is 5 days overdue!
      status: 'Active', isProvisional: 0, brand: 'GENXSYNC Plus', diam: 2.75, len: 19, vessel: 'LCx',
    },
    {
      id: 'PAT-003', siteId: 'SITE-002', screeningId: 'SCR-S002-0001', participantId: 'PMP-S002-0001',
      hospitalId: 'UNM-45102', initials: 'A.K.P.', fullName: 'Ashok Kumar Patel', age: 52, gender: 'Male',
      phone: '+91-9825011223', lang: 'English', implantDate: offsetDays(-28), // V1 upcoming in 2 days
      status: 'Active', isProvisional: 0, brand: 'Treat', diam: 3.5, len: 29, vessel: 'RCA',
    },
    {
      id: 'PAT-004', siteId: 'SITE-003', screeningId: 'SCR-S003-0001', participantId: 'PMP-S003-0001',
      hospitalId: 'JAY-77821', initials: 'M.V.N.', fullName: 'Mahesh Venkatesh Naidu', age: 67, gender: 'Male',
      phone: '+91-9845099887', lang: 'English', implantDate: offsetDays(-365), // V3 (12 month) is TODAY!
      status: 'Active', isProvisional: 1, brand: 'E.novate', diam: 2.5, len: 16, vessel: 'LAD',
    },
    {
      id: 'PAT-005', siteId: 'SITE-004', screeningId: 'SCR-S004-0001', participantId: 'PMP-S004-0001',
      hospitalId: 'NIM-33104', initials: 'K.L.R.', fullName: 'Kiran Laxman Rao', age: 61, gender: 'Male',
      phone: '+91-9849012345', lang: 'Hindi', implantDate: offsetDays(-400),
      status: 'Deceased', isProvisional: 0, brand: 'Yalimus', diam: 3.0, len: 32, vessel: 'LMCA/LAD',
    },
    {
      id: 'PAT-006', siteId: 'SITE-001', screeningId: 'SCR-S001-0003', participantId: null,
      hospitalId: 'KEM-99880', initials: 'V.D.G.', fullName: 'Vilas Dattatray Ghadge', age: 71, gender: 'Male',
      phone: '+91-9821077665', lang: 'Marathi', implantDate: null,
      status: 'Screen Failure', isProvisional: 0, brand: null, diam: null, len: null, vessel: null,
    },
    {
      id: 'PAT-007', siteId: 'SITE-002', screeningId: 'SCR-S002-0002', participantId: 'PMP-S002-0002',
      hospitalId: 'UNM-45900', initials: 'P.N.S.', fullName: 'Prakash Natwarlal Shah', age: 55, gender: 'Male',
      phone: '+91-9825199001', lang: 'English', implantDate: offsetDays(-210),
      status: 'Consent Withdrawn', isProvisional: 0, brand: 'Flexibite', diam: 2.75, len: 24, vessel: 'RCA',
    },
  ];

  const insertPart = db.prepare(`
    INSERT INTO participants (
      id, study_id, site_id, screening_id, participant_id, hospital_id, initials,
      dob_or_age_source, age, gender, preferred_language, preferred_contact_time,
      contact_permission, assigned_pi, assigned_crc, assigned_followup_exec,
      screening_date, consent_date, index_pci_date, implantation_date, admission_date,
      discharge_date, enrolment_date, is_provisional, status, exit_date, exit_reason,
      last_actual_contact_date, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertPii = db.prepare(`
    INSERT INTO participant_pii (
      participant_record_id, full_name, primary_phone, email, address, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const p of sampleParticipants) {
    const scrDate = p.implantDate ?? offsetDays(-10);
    const isSF = p.status === 'Screen Failure';
    const exitDate = p.status === 'Deceased' ? offsetDays(-45) : p.status === 'Consent Withdrawn' ? offsetDays(-20) : null;
    const exitReason = p.status === 'Deceased' ? 'Cardiac Death - Acute Stent Thrombosis' : p.status === 'Consent Withdrawn' ? 'Participant relocated and withdrew consent' : null;

    insertPart.run(
      p.id, 'Clinexel-PMP-001', p.siteId, p.screeningId, p.participantId, p.hospitalId, p.initials,
      'Hospital Medical Record', p.age, p.gender, p.lang, '10:00 AM - 01:00 PM',
      p.status === 'Consent Withdrawn' ? 0 : 1,
      p.siteId === 'SITE-001' ? 'Dr. Rajesh Kulkarni' : 'Site Principal Investigator',
      p.siteId === 'SITE-001' ? 'Ananya Deshmukh' : 'Site Coordinator',
      'Rohan Mehta',
      scrDate, isSF ? null : scrDate, p.implantDate, p.implantDate, p.implantDate,
      p.implantDate ? offsetDays(-27) : null, isSF ? null : scrDate,
      p.isProvisional, p.status, exitDate, exitReason, scrDate, now, now
    );

    insertPii.run(
      p.id, p.fullName, p.phone, `${p.initials.replace(/\./g, '').toLowerCase()}@example.in`,
      `${p.siteId === 'SITE-001' ? 'Mumbai, Maharashtra' : 'India'}`, now
    );

    // Consent
    if (!isSF) {
      db.prepare(`
        INSERT INTO consent_records (
          id, participant_record_id, pis_version, icf_version, ec_reference,
          consent_language, consent_datetime, person_obtaining_consent, patient_signed,
          signed_document_ref, consent_type, verification_status, withdrawal_date,
          withdrawal_reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `CON-${p.id}`, p.id, 'PIS v2.0 (02 Apr 2025)', 'ICF v2.0 (02 Apr 2025)',
        'EC/OA-118/2024', p.lang, `${scrDate}T10:30:00Z`, 'Ananya Deshmukh', 1,
        `ICF_${p.participantId ?? p.screeningId}.pdf`, 'Paper', 'Verified',
        p.status === 'Consent Withdrawn' ? exitDate : null,
        p.status === 'Consent Withdrawn' ? exitReason : null,
        now
      );
    }

    // Eligibility
    db.prepare(`
      INSERT INTO eligibility_assessments (
        id, participant_record_id, criteria_json, preliminary_status, final_status,
        screen_failure_reason, confirmed_by, confirmed_at, provisional_flag, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `ELG-${p.id}`, p.id,
      JSON.stringify({
        inc1_age18: 'Yes',
        inc2_de_novo_ihd: 'Yes',
        inc3_pmp_device: isSF ? 'No' : 'Yes',
        inc4_within_7d: p.isProvisional ? 'Not assessed' : 'Yes',
        inc5_understands: 'Yes',
        inc6_consent: isSF ? 'No' : 'Yes',
        inc7_comply: 'Yes',
        exc1_hypersensitivity: 'No',
        exc2_terminal_illness: 'No',
        exc3_cva_3m: 'No',
        exc4_retinopathy: 'No',
        exc5_prior_stent_1y: 'No',
        exc6_unwilling_5y: 'No',
        exc7_childbearing: 'No',
        exc8_gi_bleed_infection: 'No',
        exc9_other_trial: 'No',
      }),
      isSF ? 'Ineligible' : 'Eligible',
      isSF ? 'Screen Failure Confirmed' : 'Confirmed Eligible',
      isSF ? 'Exclusion/Inclusion mismatch: Non-study stent implanted (Inc #3 = No)' : null,
      'Dr. Rajesh Kulkarni', now, p.isProvisional, now, now
    );

    // Visits + Baseline eCRF + Device + Lesion + Meds
    if (p.implantDate) {
      generateVisitSchedule(p.id, p.implantDate, 'Rohan Mehta');

      // Mark V0 baseline as Completed for all enrolled
      db.prepare(`
        UPDATE visits SET visit_status = 'Completed', actual_visit_date = ?, visit_mode = 'In-clinic',
        edc_completion_pct = 100, sdv_status = 'Verified', pi_signature_status = 'Signed'
        WHERE participant_record_id = ? AND visit_number = 'V0'
      `).run(p.implantDate, p.id);

      // Seed V0 Demographics & Vitals eCRF
      db.prepare(`
        INSERT INTO ecrf_forms (
          id, participant_record_id, visit_id, form_code, form_name, data_json,
          completion_pct, status, sdv_status, pi_signed_by, pi_signed_at, updated_by, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `CRF-${p.id}-V0-DEM`, p.id, `VIS-${p.id}-V0`, 'DEMOGRAPHICS', 'Demographics',
        JSON.stringify({ age: p.age, gender: p.gender, height_cm: 168, weight_kg: 72, bmi: 25.5, smoking_status: 'Former', alcohol: 'No', physical_activity: 'Moderate' }),
        100, 'Signed', 'Verified', 'Dr. Rajesh Kulkarni', now, 'Ananya Deshmukh', now
      );

      db.prepare(`
        INSERT INTO ecrf_forms (
          id, participant_record_id, visit_id, form_code, form_name, data_json,
          completion_pct, status, sdv_status, pi_signed_by, pi_signed_at, updated_by, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `CRF-${p.id}-V0-VIT`, p.id, `VIS-${p.id}-V0`, 'VITALS', 'Physical Exam & Vital Signs',
        JSON.stringify({ exam_date: p.implantDate, general_exam: 'Normal', systolic_bp: 132, diastolic_bp: 82, pulse_rate: 76, temp_c: 36.7, resp_rate: 16, ecg_performed: 'Yes', ecg_result: 'Abnormal - ST-T changes' }),
        100, 'Signed', 'Verified', 'Dr. Rajesh Kulkarni', now, 'Ananya Deshmukh', now
      );

      // Lesion & Device
      if (p.brand) {
        const lesionId = `LES-${p.id}-01`;
        db.prepare(`
          INSERT INTO lesions (
            id, participant_record_id, visit_id, lesion_code, artery_involved, target_vessel,
            stenosis_type, acc_aha_class, lesion_length_mm, reference_diameter_mm,
            diameter_stenosis_pct, calcification, pre_timi_flow, post_timi_flow, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(lesionId, p.id, `VIS-${p.id}-V0`, 'L1', p.vessel, p.vessel, 'De novo', 'B2', 20, p.diam, 85, 'Moderate', 'TIMI 1', 'TIMI 3', now);

        db.prepare(`
          INSERT INTO implanted_devices (
            id, participant_record_id, lesion_id, brand_name, manufacturer, model_number,
            catalogue_number, batch_lot_number, serial_number, implantation_date,
            stent_diameter_mm, stent_length_mm, drug_coating, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `DEV-${p.id}-01`, p.id, lesionId, p.brand, 'Purple MicroPort Cardiovascular Pvt. Ltd.',
          `PMP-${p.diam}-${p.len}`, `CAT-${p.diam}x${p.len}`, `LOT-2025-${p.id.slice(-3)}`,
          `SN-${p.id.slice(-3)}-001`, p.implantDate, p.diam, p.len, 'Sirolimus', now
        );
      }

      // DAPT Medications
      db.prepare(`
        INSERT INTO medications (
          id, participant_record_id, visit_id, medication_name, generic_name, dose, unit,
          route, frequency, start_date, ongoing, indication, is_antiplatelet, is_aspirin,
          dapt_status, prescribing_physician, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `MED-${p.id}-01`, p.id, `VIS-${p.id}-V0`, 'Ecosprin 75', 'Aspirin', '75', 'mg',
        'Oral', 'OD', p.implantDate, 1, 'Post-PCI Antiplatelet', 1, 1, 'Active DAPT', 'Dr. Rajesh Kulkarni', now
      );
      db.prepare(`
        INSERT INTO medications (
          id, participant_record_id, visit_id, medication_name, generic_name, dose, unit,
          route, frequency, start_date, ongoing, indication, is_antiplatelet, is_p2y12,
          dapt_status, prescribing_physician, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `MED-${p.id}-02`, p.id, `VIS-${p.id}-V0`, 'Brilinta 90', 'Ticagrelor', '90', 'mg',
        'Oral', 'BD', p.implantDate, 1, 'Post-PCI DAPT', 1, 1, 'Active DAPT', 'Dr. Rajesh Kulkarni', now
      );
    }
  }

  // Mark PAT-002 V1 as completed, V2 as overdue with 1 call attempt
  db.prepare(`UPDATE visits SET visit_status = 'Completed', actual_visit_date = ?, visit_mode = 'Telephone', edc_completion_pct = 100 WHERE participant_record_id = 'PAT-002' AND visit_number = 'V1'`).run(offsetDays(-155));
  db.prepare(`
    INSERT INTO followup_calls (
      id, participant_record_id, visit_id, attempt_number, caller_name, call_date, call_time,
      contact_method, contacted_person, outcome, notes, followup_required, next_callback_datetime, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('CALL-001', 'PAT-002', 'VIS-PAT-002-V2', 1, 'Rohan Mehta', offsetDays(-2), '11:15', 'Telephone', 'Patient', 'Callback requested', 'Patient asked to call back after clinic visit.', 1, `${today}T16:00:00`, now);

  // 6. Queries
  db.prepare(`
    INSERT INTO queries (
      id, site_id, participant_record_id, visit_id, form_code, field_name,
      original_value, current_value, description, category, priority, status,
      raised_by, raised_at, assigned_to, due_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'QRY-0001', 'SITE-001', 'PAT-001', 'VIS-PAT-001-V0', 'VITALS', 'systolic_bp',
    '132', '132', 'Please confirm baseline systolic BP against ICU discharge sheet.',
    'Source mismatch', 'Medium', 'Open', 'Priya Nair (CRA)', offsetDays(-3), 'Ananya Deshmukh', offsetDays(4)
  );
  db.prepare(`
    INSERT INTO query_messages (id, query_id, sender_name, sender_role, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('QM-001', 'QRY-0001', 'Priya Nair', 'Clinical Research Associate / Monitor', 'Source discharge summary shows 130/80 mmHg; eCRF has 132/82 mmHg. Please verify.', offsetDays(-3));

  db.prepare(`
    INSERT INTO queries (
      id, site_id, participant_record_id, visit_id, form_code, field_name,
      original_value, current_value, description, category, priority, status,
      raised_by, raised_at, assigned_to, due_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'QRY-0002', 'SITE-003', 'PAT-004', 'VIS-PAT-004-V0', 'ELIGIBILITY', 'inc4_within_7d',
    'Not assessed', 'Not assessed', 'Provisional enrolment (Sec 6.5.1.1): Please document PI review of index PCI date vs baseline window.',
    'Eligibility discrepancy', 'High', 'Answered', 'Vikram Joshi (CDM)', offsetDays(-8), 'Site Coordinator', offsetDays(-1)
  );

  // 7. Adverse Events / SAE / Clinical Endpoints / Incident Report
  const awareTime = new Date(Date.now() - 10 * 3600 * 1000).toISOString(); // 10h ago -> 14h left on 24h timer!
  const deadline24h = new Date(Date.now() + 14 * 3600 * 1000).toISOString();
  const deadline14d = new Date(Date.now() + 13 * 24 * 3600 * 1000).toISOString();

  db.prepare(`
    INSERT INTO adverse_events (
      id, participant_record_id, visit_id, event_term, description, onset_datetime,
      site_awareness_datetime, is_serious, seriousness_criteria, severity,
      device_relatedness, procedure_relatedness, expectedness, ifu_version,
      action_taken, outcome, sae_24h_deadline, des_24h_deadline, device_sae_14d_deadline,
      in_clinic_required, safety_review_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'AE-0001', 'PAT-005', 'VIS-PAT-005-V3', 'Acute Stent Thrombosis / Cardiac Arrest',
    'Sudden chest pain and cardiac arrest 11 months post-PCI; angiography confirmed definite stent thrombosis.',
    offsetDays(-45), awareTime, 1, JSON.stringify(['Death', 'Hospitalization']), 'Severe',
    'Possible', 'Not related', 'Expected', 'IFU-YLM-2.0',
    'Emergency PCI attempted', 'Fatal', deadline24h, deadline24h, deadline14d,
    1, 'Pending Medical Reviewer Sign-off', now
  );

  db.prepare(`
    INSERT INTO clinical_endpoints (
      id, participant_record_id, visit_id, adverse_event_id, evaluation_period,
      endpoint_category, component_type, event_date, death_classification,
      troponin_multiple_url, mi_supporting_criteria, vessel_associated,
      adjudication_status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'EP-0001', 'PAT-005', 'VIS-PAT-005-V3', 'AE-0001', 'Primary (12 Months)',
    'MACE / PoCE / TLF', 'Cardiac Death', offsetDays(-45), 'Cardiovascular',
    42.5, 'New substantial loss of myocardium + angiographic stent thrombosis', 'LMCA/LAD',
    'Adjudicated Confirmed', 'Counted once at participant-level composite MACE.', now
  );

  // Appendix 1 Incident Report
  db.prepare(`
    INSERT INTO incident_reports (
      id, participant_record_id, adverse_event_id, report_type, version_number,
      case_number, mdmc_reference, report_date, centre_name, location,
      reporter_json, device_category_json, device_details_json, event_description_json,
      patient_info_json, facility_info_json, causality_investigation_json,
      status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'INC-0001', 'PAT-005', 'AE-0001', 'Initial', 1, 'MDMC-PMP-2025-0001', 'MDMC/2025/HYD/001',
    today, 'Nizam Institute of Medical Sciences (NIMS)', 'Hyderabad, Telangana',
    JSON.stringify({ category: 'Healthcare professional', manufacturerInformed: true, onBehalfOfManufacturer: false, name: 'Dr. Srinivas Reddy', telephone: '+91-40-23489000', email: 'ec.cardio@nims.edu.in' }),
    JSON.stringify({ therapeutic: true, implantable: true, invasive: true, singleUse: true, sterile: true }),
    JSON.stringify({ name: 'Coronary Drug Eluting Stent', tradeName: 'Yalimus', brand: 'Yalimus', regulatoryStatusIndia: 'CDSCO Approved', riskClass: 'D', batchLot: 'LOT-2025-005', expiryDate: '2027-08-31', usageAccordingToIFU: 'Yes' }),
    JSON.stringify({ eventDate: offsetDays(-45), implantDate: offsetDays(-400), location: 'Cath Lab / ICU', seriousness: 'Serious', criteria: ['Death'], narrative: 'Acute definite stent thrombosis at 11 months post implantation.', indiaFreq3Yr: [{ year: '2024', events: 2, supplied: 14500, pct: '0.014%' }] }),
    JSON.stringify({ hospitalId: 'NIM-33104', initials: 'K.L.R.', age: 61, gender: 'Male', outcome: 'Death', deathDate: offsetDays(-45) }),
    JSON.stringify({ facilityName: 'NIMS Hyderabad', address: 'Punjagutta, Hyderabad', contactPerson: 'Dr. Srinivas Reddy', telephone: '+91-40-23489000' }),
    JSON.stringify({ investigationAction: 'Batch history record review initiated', rootCause: 'Under investigation', capa: 'Pending manufacturer evaluation' }),
    'Under Safety Review', now
  );

  // 8. Protocol Deviation
  db.prepare(`
    INSERT INTO protocol_deviations (
      id, site_id, participant_record_id, visit_id, detection_date, occurrence_date,
      protocol_section, category, description, impact, root_cause, immediate_action,
      corrective_action, preventive_action, responsible_person, due_date,
      ec_reporting_required, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'DEV-0001', 'SITE-001', 'PAT-002', 'VIS-PAT-002-V2', today, offsetDays(-1),
    'Section 6.5 / Table III', 'Out-of-window visit',
    'V2 6-month follow-up pending beyond window closing date; 1st call made, 2nd call scheduled.',
    'Minor - Follow-up compliance', 'Patient travelling out of station',
    'Callback scheduled for today 16:00', 'Complete telephone follow-up and document reason',
    'Send automated SMS reminder 7 days prior to window open', 'Rohan Mehta', offsetDays(2), 0, 'Open', now
  );

  // 9. Monitoring Visit & Documents
  db.prepare(`
    INSERT INTO monitoring_visits (
      id, site_id, visit_type, monitor_name, visit_date, findings_summary, action_items, follow_up_letter_ref, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'MON-001', 'SITE-001', 'Routine On-Site Monitoring', 'Priya Nair', offsetDays(-5),
    '100% SDV completed on baseline V0 for PAT-001; 1 systolic BP source mismatch query raised.',
    'CRC to verify discharge sheet BP value and respond to QRY-0001.',
    'FUL-S001-2025-01', 'Completed', now
  );

  const docs = [
    ['DOC-001', 'Study', null, null, null, 'Protocol', 'Clinexel-PMP-001 PMCF Plan', '2.0', 'Clinexel-PMP-001_v2.0_02Apr2025.pdf', null, 'Verified', 0, 'Siddharth Verma', now],
    ['DOC-002', 'Site', 'SITE-001', null, null, 'Ethics Approval', 'KEM IEC Approval Letter', '1.0', 'KEM_IEC_EC_OA_118_2024.pdf', '2026-10-31', 'Verified', 0, 'Ananya Deshmukh', now],
    ['DOC-003', 'Patient', 'SITE-001', 'PAT-001', 'VIS-PAT-001-V0', 'Signed Consent', 'Signed Marathi ICF - PMP-S001-0001', '2.0', 'ICF_PMP-S001-0001.pdf', null, 'Verified', 1, 'Ananya Deshmukh', now],
    ['DOC-004', 'Safety', 'SITE-004', 'PAT-005', 'VIS-PAT-005-V3', 'Incident Report', 'MDMC Appendix 1 Initial Report', '1.0', 'MDMC-PMP-2025-0001.pdf', null, 'Pending Review', 1, 'Dr. Kavita Rao', now],
  ];
  const insertDoc = db.prepare(`
    INSERT INTO documents (
      id, scope, site_id, participant_record_id, visit_id, category, title,
      version, file_name, expiry_date, verification_status, restricted_access,
      uploaded_by, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of docs) insertDoc.run(...d);

  // 10. Phase 0: Requirements Traceability Matrix & Protocol Discrepancy Register
  const rtmRows = [
    ['RTM-001', 'Pages 1-10', 'Title, Synopsis, Background & Rationale', 'Study metadata (Clinexel-PMP-001 v2.0, CTRI/2024/09/073861, 1500 planned / 1350 sample)', 'Reference / Config', 'Study Admin', 'Study Configuration', 'study_config', 'study_id, protocol_version, planned_enrolment', 'Version-controlled immutable history', 'None', 'CRO Project Manager', 'Verify study metadata & version lock', 'Implemented', 'Verify physical PDF pages 1-10 against seeded config', 'Pending Study Team Approval'],
    ['RTM-002', 'Pages 11-18', 'Objectives, Endpoints (MACE, PoCE, TLF)', 'Primary (1,6,12m) & Secondary (24-60m) endpoints; Troponin >=35x URL for MI', 'Protocol Requirement', 'Endpoints', 'Clinical Events Tab', 'clinical_endpoints', 'endpoint_category, component_type, troponin_multiple_url', 'Troponin >= 35x URL + supporting criteria', 'Prevent duplicate participant-level composite count', 'Medical Reviewer', 'Verify MACE/PoCE adjudication & deduplication', 'Implemented', 'Confirm physical PDF Sec 6.3/6.7', 'Pending Study Team Approval'],
    ['RTM-003', 'Pages 19-26', 'Eligibility & Provisional Enrolment (Sec 6.5.1.1)', '7 Inclusion + 9 Exclusion criteria; 12-month prior PCI provisional workflow', 'Protocol Requirement', 'Screening & Eligibility', 'Eligibility Checklist', 'eligibility_assessments', 'criteria_json, provisional_flag, final_status', 'Block enrolment if any mandatory criterion Unknown or Consent missing', 'If provisional_flag=1 require PI review', 'Principal Investigator', 'Test block on age <18 or missing consent', 'Implemented', 'Verify Sec 6.5.1.1 wording in PDF', 'Pending Study Team Approval'],
    ['RTM-004', 'Pages 27-35', 'Visit Schedule & Table III / Table V', 'Baseline (<=7d) + V1(1m±7d), V2(6m±14d), V3-V7(12-60m±28d)', 'Protocol Requirement', 'Follow-up & EDC', 'Follow-up Dashboard & eCRF', 'visits, ecrf_forms', 'target_date, window_open_date, window_close_date', 'Anchored to implantation_date; idempotent', 'In-clinic requires PE, Vitals, ECG', 'Follow-up Executive / CRC', 'Verify calendar-month arithmetic & live eCRF sync', 'Implemented', 'Resolve Table III vs Table V ECG discrepancy', 'Clarification Required'],
    ['RTM-005', 'Pages 36-42', 'Follow-up Calls, Missed Visits & Missing MACE Rule (p.40)', 'Min 2 telephone attempts; preserve missed visit; separate derived MACE rule', 'Protocol Requirement', 'Follow-up Call Log', 'Missed Visit & Analysis Layer', 'followup_calls, visits', 'attempt_number, outcome, missed_reason', 'Do not auto-LTFU after 2 calls', 'Use last actual contact date on LTFU exit', 'Follow-up Executive', 'Verify 2-call minimum & source preservation', 'Implemented', 'Verify p.40 imputation rule with Biostatistician', 'Pending Study Team Approval'],
    ['RTM-006', 'Pages 43-50', 'Safety Reporting (Sec 8.1, 8.3.2)', '24h SAE, 24h DES-AE, 14-day device-related SAE timers', 'Protocol Requirement', 'Safety (AE/SAE)', 'Safety Timers & Reconciliation', 'adverse_events', 'sae_24h_deadline, des_24h_deadline, device_sae_14d_deadline', 'Possible/Definite = device-related', 'Device-related AE/SAE triggers in-clinic + safety review', 'Safety Officer', 'Verify 24h/14d countdowns & late-awareness flags', 'Implemented', 'Resolve Sec 8.1 vs Sec 8.3.2 SAE wording conflict', 'Clarification Required'],
    ['RTM-007', 'Pages 51-57', 'Appendix 1: Medical Device Incident Report Form', 'Complete MDMC Incident Report Form (General, Reporter, Device, Event, Patient, Causality)', 'Protocol Requirement', 'Incident Reporting', 'Appendix 1 Form & Print View', 'incident_reports', 'reporter_json, device_details_json, event_description_json', 'Auto-populate EDC/Device; restrict manufacturer sections', 'Versioned Initial/Follow-up/Trend/Final', 'Safety Officer / Sponsor', 'Verify all Appendix 1 fields & printable view', 'Implemented', 'Visual check against PDF pp.51-57', 'Pending Study Team Approval'],
    ['RTM-008', 'Pages 58-73', 'Appendices 2-9: Device IFUs (8 Brands)', 'GENXSYNC, GENXSYNC Plus, Treat, Breed, E.novate, Flexibite, GenPlus, Yalimus', 'Reference / Device Master', 'Device Management', 'IFU Repository & Size Matrix', 'device_brands_ifu, implanted_devices', 'brand_name, diameters_mm, lengths_mm, human_verified', 'Diameters 2.00-4.50mm; Lengths 8-48mm', 'Unverified OCR IFUs flagged; do not reject historical implant', 'Clinical Data Manager', 'Verify 8 brands & human-verified flag', 'Implemented', 'Visual/OCR verification of scanned Appendices 4-9 required', 'Clarification Required'],
  ];

  const insertRtm = db.prepare(`
    INSERT INTO rtm_items (
      id, pdf_page_range, protocol_section, exact_requirement, classification,
      app_module, screen_name, db_table, db_field, validation_rule, conditional_logic,
      responsible_role, acceptance_test, implementation_status, clarification_required, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of rtmRows) insertRtm.run(...r);

  // Protocol Discrepancies
  const discrepancies = [
    ['DISC-001', 'Table III (Remote-visit footnote)', 'Table V (All-visits ECG wording)', 'Table III footnote permits telephone/remote follow-up without in-clinic ECG, whereas Table V wording implies ECG across all scheduled visits.', 'Risk of false protocol deviations or fabricated ECG records during telephone follow-ups.', 'System enforces PE, Vitals, and 12-lead ECG only for In-clinic visits and never auto-populates ECG for Telephone visits; flagged for clinical team approval.', 'Pending Study Team Approval'],
    ['DISC-002', 'Section 8.1 (MACE-specific SAE wording)', 'Section 8.3.2 (Broader seriousness criteria)', 'Section 8.1 frames SAE reporting around MACE events, while Section 8.3.2 specifies full ICH/regulatory seriousness criteria (Death, Life-threatening, Hospitalization, Disability, etc.).', 'Potential under-reporting of non-MACE serious adverse events if restricted to MACE.', 'System applies full Section 8.3.2 seriousness criteria and never suppresses potentially serious events; safety team reviews all cases.', 'Pending Study Team Approval'],
    ['DISC-003', 'Appendices 4-9 (Scanned IFUs)', 'Master Device Size Matrix', 'Scanned IFU pages for Treat, Breed, E.novate, Flexibite, GenPlus, and Yalimus require human visual verification of OCR text.', 'Unverified OCR could misclassify expectedness during safety assessment.', 'Brands 3-8 marked human_verified=0 in device_brands_ifu; historical implants are never rejected solely for catalogue discrepancies.', 'Pending Study Team Approval'],
  ];
  const insertDisc = db.prepare(`
    INSERT INTO protocol_discrepancies (
      id, section_a, section_b, description, clinical_impact, proposed_operational_rule, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of discrepancies) insertDisc.run(...d);

  // Initial Audit Entry
  logAudit({
    userId: 'USR-14',
    userName: 'System Initializer',
    userRole: 'System Super Admin',
    action: 'STUDY_DATABASE_INITIALIZED',
    entityType: 'study_config',
    entityId: 'CFG-001',
    newValue: 'Clinexel-PMP-001 v2.0 seeded',
    reason: 'Initial system setup',
  });
}
