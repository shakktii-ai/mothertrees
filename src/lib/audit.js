import AuditEvent from '../models/AuditEvent.js';

export async function logAuditEvent({
  entityType,
  entityId = null,
  entityCode = '',
  action,
  actor = null,
  previousValue = null,
  newValue = null,
  note = '',
}) {
  try {
    await AuditEvent.create({
      entityType,
      entityId,
      entityCode,
      action,
      actorId: actor?._id || null,
      actorName: actor?.name || 'System',
      actorRole: actor?.role || 'SYSTEM',
      previousValue,
      newValue,
      note,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}
