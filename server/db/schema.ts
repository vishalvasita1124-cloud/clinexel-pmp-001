import { getDb } from './connection.js';

export function initSchema(): void {
  const db = getDb();

  db.exec(`
    -- 1. Study Configuration (Version Controlled)
    CREATE TABLE IF NOT EXISTS study_config (
      id TEXT PRIMARY KEY,
      study_id TEXT NOT NULL,
      protocol_version TEXT NOT NULL,
      protocol_date TEXT NOT NULL,
      study_title TEXT NOT NULL,
      ctri_number TEXT NOT NULL,
      sponsor TEXT NOT NULL,
      cro TEXT NOT NULL,
      study_design TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      planned_enrolment INTEGER NOT NULL DEFAULT 1500,
      calculated_sample_size INTEGER NOT NULL DEFAULT 1350,
      enrolment_duration_months INTEGER NOT NULL DEFAULT 36,
      followup_duration_months INTEGER NOT NULL DEFAULT 60,
      max_study_duration_months INTEGER NOT NULL DEFAULT 96,
      participant_id_pattern TEXT NOT NULL DEFAULT 'PMP-{SITE}-{SEQ}',
      is_active INTEGER NOT NULL DEFAULT 1,
      amendment_notes TEXT,
      created_at TEXT NOT NULL
    );

    -- 2. Roles & Users (14 Clinical Roles + Granular Permissions)
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL,
      organization TEXT NOT NULL,
      mfa_enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Active',
      delegation_valid_from TEXT,
      delegation_valid_to TEXT,
      can_access_pii INTEGER NOT NULL DEFAULT 0,
      permissions_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_site_assignments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      site_id TEXT NOT NULL,
      role_at_site TEXT NOT NULL,
      valid_from TEXT NOT NULL,
      valid_to TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- 3. Sites Master
    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY,
      site_code TEXT UNIQUE NOT NULL,
      hospital_name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pi_name TEXT NOT NULL,
      sub_investigators TEXT,
      coordinators TEXT,
      contact_email TEXT,
      contact_phone TEXT,
      assigned_monitor TEXT,
      enrolment_target INTEGER NOT NULL DEFAULT 50,
      qualification_date TEXT,
      selection_date TEXT,
      initiation_date TEXT,
      ec_name TEXT,
      ec_approval_number TEXT,
      ec_approval_date TEXT,
      ec_approval_validity TEXT,
      approved_protocol_version TEXT,
      approved_consent_versions TEXT,
      approved_languages TEXT,
      training_completed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Active',
      suspension_reason TEXT,
      closure_date TEXT,
      created_at TEXT NOT NULL
    );

    -- 4. Participants & Separated Restricted PII
    CREATE TABLE IF NOT EXISTS participants (
      id TEXT PRIMARY KEY,
      study_id TEXT NOT NULL DEFAULT 'Clinexel-PMP-001',
      site_id TEXT NOT NULL,
      screening_id TEXT UNIQUE NOT NULL,
      participant_id TEXT UNIQUE,
      hospital_id TEXT,
      initials TEXT NOT NULL,
      dob_or_age_source TEXT,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      preferred_language TEXT DEFAULT 'English',
      preferred_contact_time TEXT,
      contact_permission INTEGER NOT NULL DEFAULT 1,
      assigned_pi TEXT,
      assigned_crc TEXT,
      assigned_followup_exec TEXT,
      screening_date TEXT NOT NULL,
      consent_date TEXT,
      index_pci_date TEXT,
      implantation_date TEXT,
      admission_date TEXT,
      discharge_date TEXT,
      enrolment_date TEXT,
      is_provisional INTEGER NOT NULL DEFAULT 0,
      provisional_reviewed_by TEXT,
      provisional_review_date TEXT,
      status TEXT NOT NULL DEFAULT 'Screened',
      exit_date TEXT,
      exit_reason TEXT,
      last_actual_contact_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (site_id) REFERENCES sites(id)
    );

    CREATE TABLE IF NOT EXISTS participant_pii (
      participant_record_id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      primary_phone TEXT NOT NULL,
      alternative_phone TEXT,
      email TEXT,
      address TEXT,
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 5. Informed Consent Management
    CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      pis_version TEXT NOT NULL,
      icf_version TEXT NOT NULL,
      ec_reference TEXT NOT NULL,
      consent_language TEXT NOT NULL,
      consent_datetime TEXT NOT NULL,
      person_obtaining_consent TEXT NOT NULL,
      patient_signed INTEGER NOT NULL DEFAULT 1,
      lar_name TEXT,
      lar_relationship TEXT,
      impartial_witness_name TEXT,
      discussion_documented INTEGER NOT NULL DEFAULT 1,
      questions_opportunity INTEGER NOT NULL DEFAULT 1,
      risks_benefits_explained INTEGER NOT NULL DEFAULT 1,
      signed_document_ref TEXT,
      consent_type TEXT NOT NULL DEFAULT 'Paper',
      verification_status TEXT NOT NULL DEFAULT 'Verified',
      is_reconsent INTEGER NOT NULL DEFAULT 0,
      withdrawal_date TEXT,
      withdrawal_reason TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 6. Screening & Eligibility
    CREATE TABLE IF NOT EXISTS eligibility_assessments (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      criteria_json TEXT NOT NULL,
      preliminary_status TEXT NOT NULL,
      final_status TEXT NOT NULL DEFAULT 'Pending PI Confirmation',
      screen_failure_reason TEXT,
      confirmed_by TEXT,
      confirmed_at TEXT,
      provisional_flag INTEGER NOT NULL DEFAULT 0,
      provisional_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 7. Automatic Visits (V0 - V7)
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_number TEXT NOT NULL,
      visit_name TEXT NOT NULL,
      target_date TEXT NOT NULL,
      window_open_date TEXT NOT NULL,
      window_close_date TEXT NOT NULL,
      actual_visit_date TEXT,
      appointment_date TEXT,
      visit_mode TEXT,
      assigned_staff TEXT,
      last_contact_date TEXT,
      next_callback_date TEXT,
      contact_status TEXT NOT NULL DEFAULT 'Not Contacted',
      visit_status TEXT NOT NULL DEFAULT 'Scheduled',
      edc_completion_pct INTEGER NOT NULL DEFAULT 0,
      missed_reason TEXT,
      retrospective_outcome_pending INTEGER NOT NULL DEFAULT 0,
      sdv_status TEXT NOT NULL DEFAULT 'Not reviewed',
      pi_signature_status TEXT NOT NULL DEFAULT 'Pending',
      freeze_status TEXT NOT NULL DEFAULT 'Open',
      lock_status TEXT NOT NULL DEFAULT 'Unlocked',
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(participant_record_id, visit_number),
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 8. Unified eCRF Forms Data (Baseline + Follow-up Live Connection)
    CREATE TABLE IF NOT EXISTS ecrf_forms (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT NOT NULL,
      form_code TEXT NOT NULL,
      form_name TEXT NOT NULL,
      data_json TEXT NOT NULL,
      field_meta_json TEXT NOT NULL DEFAULT '{}',
      completion_pct INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Draft',
      sdv_status TEXT NOT NULL DEFAULT 'Not reviewed',
      pi_signed_by TEXT,
      pi_signed_at TEXT,
      freeze_status TEXT NOT NULL DEFAULT 'Open',
      version INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(visit_id, form_code),
      FOREIGN KEY (participant_record_id) REFERENCES participants(id),
      FOREIGN KEY (visit_id) REFERENCES visits(id)
    );

    -- 9. Lesions & Implanted Devices (8 Brands + IFU Master)
    CREATE TABLE IF NOT EXISTS lesions (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT NOT NULL,
      lesion_code TEXT NOT NULL,
      artery_involved TEXT NOT NULL,
      target_vessel TEXT NOT NULL,
      stenosis_type TEXT,
      acc_aha_class TEXT,
      vessel_angulation TEXT,
      lesion_length_mm REAL,
      reference_diameter_mm REAL,
      diameter_stenosis_pct REAL,
      calcification TEXT,
      tortuosity TEXT,
      pre_timi_flow TEXT,
      post_timi_flow TEXT,
      in_stent_eval TEXT,
      in_segment_eval TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    CREATE TABLE IF NOT EXISTS device_brands_ifu (
      id TEXT PRIMARY KEY,
      brand_name TEXT UNIQUE NOT NULL,
      aliases TEXT,
      manufacturer TEXT NOT NULL,
      drug_coating TEXT NOT NULL,
      alloy_material TEXT NOT NULL,
      polymer_material TEXT NOT NULL,
      diameters_mm TEXT NOT NULL,
      lengths_mm TEXT NOT NULL,
      ifu_appendix TEXT NOT NULL,
      ifu_version TEXT NOT NULL,
      human_verified INTEGER NOT NULL DEFAULT 0,
      indications TEXT,
      contraindications TEXT,
      warnings TEXT,
      potential_adverse_events TEXT
    );

    CREATE TABLE IF NOT EXISTS implanted_devices (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      lesion_id TEXT,
      brand_name TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      model_number TEXT,
      catalogue_number TEXT,
      batch_lot_number TEXT NOT NULL,
      serial_number TEXT,
      udi TEXT,
      manufacturing_date TEXT,
      expiry_date TEXT,
      implantation_date TEXT NOT NULL,
      explantation_date TEXT,
      stent_diameter_mm REAL NOT NULL,
      stent_length_mm REAL NOT NULL,
      drug_coating TEXT,
      implant_card_ref TEXT,
      device_label_ref TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 10. Medications (Longitudinal + DAPT)
    CREATE TABLE IF NOT EXISTS medications (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT,
      medication_name TEXT NOT NULL,
      generic_name TEXT,
      dose TEXT NOT NULL,
      unit TEXT NOT NULL,
      route TEXT NOT NULL,
      frequency TEXT NOT NULL,
      start_date TEXT NOT NULL,
      stop_date TEXT,
      ongoing INTEGER NOT NULL DEFAULT 1,
      indication TEXT,
      is_antiplatelet INTEGER NOT NULL DEFAULT 0,
      is_aspirin INTEGER NOT NULL DEFAULT 0,
      is_p2y12 INTEGER NOT NULL DEFAULT 0,
      dapt_status TEXT,
      is_anticoagulant INTEGER NOT NULL DEFAULT 0,
      change_reason TEXT,
      prescribing_physician TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 11. Follow-up Call Log
    CREATE TABLE IF NOT EXISTS followup_calls (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT NOT NULL,
      attempt_number INTEGER NOT NULL,
      caller_name TEXT NOT NULL,
      call_date TEXT NOT NULL,
      call_time TEXT NOT NULL,
      contact_method TEXT NOT NULL,
      contacted_person TEXT,
      outcome TEXT NOT NULL,
      notes TEXT,
      followup_required INTEGER NOT NULL DEFAULT 0,
      next_callback_datetime TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id),
      FOREIGN KEY (visit_id) REFERENCES visits(id)
    );

    -- 12. Query Management System
    CREATE TABLE IF NOT EXISTS queries (
      id TEXT PRIMARY KEY,
      study_id TEXT NOT NULL DEFAULT 'Clinexel-PMP-001',
      site_id TEXT NOT NULL,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT,
      form_code TEXT,
      field_name TEXT,
      original_value TEXT,
      current_value TEXT,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Open',
      raised_by TEXT NOT NULL,
      raised_at TEXT NOT NULL,
      assigned_to TEXT,
      due_date TEXT,
      resolved_by TEXT,
      closed_by TEXT,
      closed_at TEXT,
      reopen_reason TEXT,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    CREATE TABLE IF NOT EXISTS query_messages (
      id TEXT PRIMARY KEY,
      query_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      message TEXT NOT NULL,
      proposed_value TEXT,
      correction_reason TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (query_id) REFERENCES queries(id)
    );

    -- 13. Adverse Events / SAE & Safety Timers
    CREATE TABLE IF NOT EXISTS adverse_events (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT,
      event_term TEXT NOT NULL,
      description TEXT NOT NULL,
      onset_datetime TEXT NOT NULL,
      site_awareness_datetime TEXT NOT NULL,
      sponsor_awareness_datetime TEXT,
      end_date TEXT,
      ongoing INTEGER NOT NULL DEFAULT 1,
      is_serious INTEGER NOT NULL DEFAULT 0,
      seriousness_criteria TEXT,
      severity TEXT NOT NULL,
      device_relatedness TEXT NOT NULL,
      procedure_relatedness TEXT NOT NULL,
      expectedness TEXT,
      ifu_version TEXT,
      action_taken TEXT,
      treatment TEXT,
      outcome TEXT NOT NULL,
      hospitalization_start TEXT,
      hospitalization_end TEXT,
      sae_24h_deadline TEXT,
      sae_24h_submitted_at TEXT,
      des_24h_deadline TEXT,
      des_24h_submitted_at TEXT,
      device_sae_14d_deadline TEXT,
      device_sae_14d_submitted_at TEXT,
      in_clinic_required INTEGER NOT NULL DEFAULT 0,
      safety_review_status TEXT NOT NULL DEFAULT 'Pending Review',
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 14. Clinical Endpoints (MACE / PoCE / TLF)
    CREATE TABLE IF NOT EXISTS clinical_endpoints (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT,
      adverse_event_id TEXT,
      evaluation_period TEXT NOT NULL,
      endpoint_category TEXT NOT NULL,
      component_type TEXT NOT NULL,
      event_date TEXT NOT NULL,
      death_classification TEXT,
      troponin_multiple_url REAL,
      mi_supporting_criteria TEXT,
      vessel_associated TEXT,
      lesion_associated TEXT,
      adjudication_status TEXT NOT NULL DEFAULT 'Candidate - Pending Review',
      adjudicated_by TEXT,
      adjudicated_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 15. Appendix 1 Medical Device Incident Report Form
    CREATE TABLE IF NOT EXISTS incident_reports (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      adverse_event_id TEXT,
      report_type TEXT NOT NULL DEFAULT 'Initial',
      version_number INTEGER NOT NULL DEFAULT 1,
      case_number TEXT UNIQUE NOT NULL,
      mdmc_reference TEXT,
      report_date TEXT NOT NULL,
      centre_name TEXT NOT NULL,
      location TEXT NOT NULL,
      reporter_json TEXT NOT NULL,
      device_category_json TEXT NOT NULL,
      device_details_json TEXT NOT NULL,
      event_description_json TEXT NOT NULL,
      patient_info_json TEXT NOT NULL,
      facility_info_json TEXT NOT NULL,
      causality_investigation_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Draft',
      reviewed_by TEXT,
      submitted_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 16. Protocol Deviations & CAPA
    CREATE TABLE IF NOT EXISTS protocol_deviations (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      participant_record_id TEXT,
      visit_id TEXT,
      detection_date TEXT NOT NULL,
      occurrence_date TEXT NOT NULL,
      protocol_section TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      impact TEXT NOT NULL,
      root_cause TEXT,
      immediate_action TEXT,
      corrective_action TEXT,
      preventive_action TEXT,
      responsible_person TEXT,
      due_date TEXT,
      ec_reporting_required INTEGER NOT NULL DEFAULT 0,
      pi_reviewed_by TEXT,
      status TEXT NOT NULL DEFAULT 'Open',
      created_at TEXT NOT NULL
    );

    -- 17. Monitoring & SDV
    CREATE TABLE IF NOT EXISTS monitoring_visits (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      visit_type TEXT NOT NULL,
      monitor_name TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      findings_summary TEXT,
      action_items TEXT,
      follow_up_letter_ref TEXT,
      status TEXT NOT NULL DEFAULT 'Completed',
      created_at TEXT NOT NULL,
      FOREIGN KEY (site_id) REFERENCES sites(id)
    );

    -- 18. Electronic Signatures
    CREATE TABLE IF NOT EXISTS electronic_signatures (
      id TEXT PRIMARY KEY,
      participant_record_id TEXT NOT NULL,
      visit_id TEXT NOT NULL,
      form_code TEXT NOT NULL,
      signer_id TEXT NOT NULL,
      signer_name TEXT NOT NULL,
      signer_role TEXT NOT NULL,
      signature_meaning TEXT NOT NULL,
      signed_at TEXT NOT NULL,
      record_version INTEGER NOT NULL,
      snapshot_hash TEXT NOT NULL,
      is_valid INTEGER NOT NULL DEFAULT 1,
      invalidated_reason TEXT,
      FOREIGN KEY (participant_record_id) REFERENCES participants(id)
    );

    -- 19. Document Management
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL,
      site_id TEXT,
      participant_record_id TEXT,
      visit_id TEXT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT '1.0',
      file_name TEXT NOT NULL,
      expiry_date TEXT,
      verification_status TEXT NOT NULL DEFAULT 'Verified',
      restricted_access INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL,
      uploaded_at TEXT NOT NULL
    );

    -- 20. Database Freeze & Lock
    CREATE TABLE IF NOT EXISTS database_locks (
      id TEXT PRIMARY KEY,
      lock_level TEXT NOT NULL,
      target_id TEXT NOT NULL,
      action TEXT NOT NULL,
      reason TEXT NOT NULL,
      checklist_json TEXT,
      performed_by TEXT NOT NULL,
      approved_by TEXT,
      performed_at TEXT NOT NULL
    );

    -- 21. Append-Only Audit Trail
    CREATE TABLE IF NOT EXISTS audit_trail (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      site_id TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      participant_id TEXT,
      visit_id TEXT,
      form_name TEXT,
      field_name TEXT,
      previous_value TEXT,
      new_value TEXT,
      reason TEXT,
      record_version INTEGER NOT NULL DEFAULT 1,
      session_id TEXT
    );

    -- 22. Phase 0: Requirements Traceability Matrix & Discrepancy Register
    CREATE TABLE IF NOT EXISTS rtm_items (
      id TEXT PRIMARY KEY,
      pdf_page_range TEXT NOT NULL,
      protocol_section TEXT NOT NULL,
      exact_requirement TEXT NOT NULL,
      classification TEXT NOT NULL,
      app_module TEXT NOT NULL,
      screen_name TEXT NOT NULL,
      db_table TEXT NOT NULL,
      db_field TEXT NOT NULL,
      validation_rule TEXT,
      conditional_logic TEXT,
      responsible_role TEXT NOT NULL,
      acceptance_test TEXT NOT NULL,
      implementation_status TEXT NOT NULL,
      clarification_required TEXT,
      approval_status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS protocol_discrepancies (
      id TEXT PRIMARY KEY,
      section_a TEXT NOT NULL,
      section_b TEXT NOT NULL,
      description TEXT NOT NULL,
      clinical_impact TEXT NOT NULL,
      proposed_operational_rule TEXT NOT NULL,
      approval_status TEXT NOT NULL DEFAULT 'Pending Study Team Approval',
      approved_by TEXT
    );
  `);
}
