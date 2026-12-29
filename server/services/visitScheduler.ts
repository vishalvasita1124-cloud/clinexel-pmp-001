import { getDb, logAudit } from '../db/connection.js';

export interface VisitDefinition {
  visitNumber: string;
  visitName: string;
  monthsOffset: number;
  toleranceDays: number;
  isBaseline?: boolean;
}

export const PROTOCOL_VISIT_SCHEDULE: VisitDefinition[] = [
  { visitNumber: 'V0', visitName: 'Screening & Baseline (Post-Index ≤7d)', monthsOffset: 0, toleranceDays: 7, isBaseline: true },
  { visitNumber: 'V1', visitName: '1-Month Follow-up', monthsOffset: 1, toleranceDays: 7 },
  { visitNumber: 'V2', visitName: '6-Month Follow-up', monthsOffset: 6, toleranceDays: 14 },
  { visitNumber: 'V3', visitName: '12-Month Follow-up', monthsOffset: 12, toleranceDays: 28 },
  { visitNumber: 'V4', visitName: '24-Month Follow-up', monthsOffset: 24, toleranceDays: 28 },
  { visitNumber: 'V5', visitName: '36-Month Follow-up', monthsOffset: 36, toleranceDays: 28 },
  { visitNumber: 'V6', visitName: '48-Month Follow-up', monthsOffset: 48, toleranceDays: 28 },
  { visitNumber: 'V7', visitName: '60-Month Follow-up', monthsOffset: 60, toleranceDays: 28 },
];

/**
 * Calendar-month arithmetic with documented month-end policy:
 * If anchor day exceeds target month's last day (e.g., Jan 31 + 1 month),
 * clamp to the last day of the target month (Feb 28/29).
 */
export function addCalendarMonths(isoDate: string, months: number): string {
  const [yStr, mStr, dStr] = isoDate.split('T')[0].split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10) - 1;
  const day = parseInt(dStr, 10);

  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  const daysInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  const result = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
  return result.toISOString().split('T')[0];
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.split('T')[0]}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

export function generateVisitSchedule(
  participantRecordId: string,
  implantationDate: string,
  assignedStaff: string,
  actor?: { userId: string; userName: string; userRole: string; siteId?: string },
  recalculationReason?: string
): { created: number; updated: number; preservedCompleted: number } {
  const db = getDb();
  const now = new Date().toISOString();
  let created = 0;
  let updated = 0;
  let preservedCompleted = 0;

  const existingStmt = db.prepare(
    'SELECT * FROM visits WHERE participant_record_id = ? AND visit_number = ?'
  );
  const insertStmt = db.prepare(`
    INSERT INTO visits (
      id, participant_record_id, visit_number, visit_name, target_date,
      window_open_date, window_close_date, assigned_staff, contact_status,
      visit_status, edc_completion_pct, sdv_status, pi_signature_status,
      freeze_status, lock_status, version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateStmt = db.prepare(`
    UPDATE visits
    SET target_date = ?, window_open_date = ?, window_close_date = ?, version = version + 1, updated_at = ?
    WHERE id = ?
  `);

  for (const def of PROTOCOL_VISIT_SCHEDULE) {
    const targetDate = def.isBaseline
      ? implantationDate.split('T')[0]
      : addCalendarMonths(implantationDate, def.monthsOffset);
    const windowOpen = def.isBaseline
      ? implantationDate.split('T')[0]
      : addDays(targetDate, -def.toleranceDays);
    const windowClose = addDays(targetDate, def.toleranceDays);

    const existing = existingStmt.get(participantRecordId, def.visitNumber) as Record<string, unknown> | undefined;

    if (!existing) {
      const visitId = `VIS-${participantRecordId}-${def.visitNumber}`;
      insertStmt.run(
        visitId,
        participantRecordId,
        def.visitNumber,
        def.visitName,
        targetDate,
        windowOpen,
        windowClose,
        assignedStaff,
        def.isBaseline ? 'In-Clinic' : 'Not Contacted',
        def.isBaseline ? 'In Progress' : 'Scheduled',
        0,
        'Not reviewed',
        'Pending',
        'Open',
        'Unlocked',
        1,
        now,
        now
      );
      created++;
    } else if (existing.visit_status === 'Completed' || existing.visit_status === 'Missed') {
      // Never silently overwrite completed or missed visits
      preservedCompleted++;
    } else if (existing.target_date !== targetDate) {
      updateStmt.run(targetDate, windowOpen, windowClose, now, existing.id as string);
      if (actor) {
        logAudit({
          userId: actor.userId,
          userName: actor.userName,
          userRole: actor.userRole,
          siteId: actor.siteId,
          action: 'RECALCULATE_VISIT_SCHEDULE',
          entityType: 'visit',
          entityId: existing.id as string,
          participantId: participantRecordId,
          visitId: existing.id as string,
          fieldName: 'target_date',
          previousValue: String(existing.target_date),
          newValue: targetDate,
          reason: recalculationReason ?? 'Index implantation date updated',
          recordVersion: Number(existing.version) + 1,
        });
      }
      updated++;
    }
  }

  return { created, updated, preservedCompleted };
}
