import prisma from './db.js';

export const setupAuditLogging = () => {
  prisma.$use(async (params, next) => {
    // Only track 'update' or 'delete' actions
    if (params.action === 'update' || params.action === 'delete') {
      // Logic to fetch old value, perform update, and log change
      console.log(`🔍 Audit: Action ${params.action} performed on ${params.model}`);
    }
    return next(params);
  });
};