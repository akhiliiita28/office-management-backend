import prisma from '../config/db.js';

export const logAction = async ({ actorId, orgId, entityType, entityId, action, oldVal, newVal, ip }) => {
  return await prisma.auditLog.create({
    data: {
      actor_id: actorId,
      organization_id: orgId,
      entity_type: entityType,
      entity_id: entityId,
      action: action,
      old_value: oldVal,
      new_value: newVal,
      ip_address: ip
    }
  });
};