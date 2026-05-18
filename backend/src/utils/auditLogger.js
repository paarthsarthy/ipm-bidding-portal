const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

/**
 * Write an entry to the audit_log table.
 * This is fire-and-forget; errors are swallowed to never block the main request.
 */
async function logAudit({ actorType, actorId, action, metadata = {}, ipAddress = '0.0.0.0' }) {
  try {
    await prisma.auditLog.create({
      data: {
        actor_type: actorType,
        actor_id: actorId,
        action,
        metadata,
        ip_address: ipAddress,
      },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit entry:', err.message);
  }
}

module.exports = { logAudit };
