import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'pmp_crms.db');

let _db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!_db) {
    _db = new DatabaseSync(DB_PATH);
    _db.exec('PRAGMA journal_mode = WAL;');
    _db.exec('PRAGMA foreign_keys = ON;');
  }
  return _db;
}

export interface AuditEntryInput {
  userId: string;
  userName: string;
  userRole: string;
  siteId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  participantId?: string | null;
  visitId?: string | null;
  formName?: string | null;
  fieldName?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
  reason?: string | null;
  recordVersion?: number;
  sessionId?: string | null;
}

export function logAudit(entry: AuditEntryInput): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO audit_trail (
      id, timestamp, user_id, user_name, user_role, site_id, action,
      entity_type, entity_id, participant_id, visit_id, form_name, field_name,
      previous_value, new_value, reason, record_version, session_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const id = `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  stmt.run(
    id,
    new Date().toISOString(),
    entry.userId,
    entry.userName,
    entry.userRole,
    entry.siteId ?? null,
    entry.action,
    entry.entityType,
    entry.entityId,
    entry.participantId ?? null,
    entry.visitId ?? null,
    entry.formName ?? null,
    entry.fieldName ?? null,
    entry.previousValue ?? null,
    entry.newValue ?? null,
    entry.reason ?? null,
    entry.recordVersion ?? 1,
    entry.sessionId ?? null
  );
}
