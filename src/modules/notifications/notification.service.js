import prisma from '../../config/db.js';
import { emitToUser } from '../../utils/socket.js';

export const createAndEmitNotification = async (userId, orgId, title, message, type = 'SYSTEM') => {
  const notification = await prisma.notification.create({
    data: {
      user_id: userId,
      organization_id: orgId,
      title,
      message,
      type
    }
  });

  // Emit instantly if user is online
  emitToUser(userId, 'new_notification', notification);

  return notification;
};

export const getUnreadCount = async (userId, orgId) => {
  return await prisma.notification.count({
    where: { user_id: userId, organization_id: orgId, is_read: false }
  });
};

export const getMyNotifications = async (userId, orgId) => {
  return await prisma.notification.findMany({
    where: { user_id: userId, organization_id: orgId },
    orderBy: { created_at: 'desc' },
    take: 50 // Limit to 50 most recent
  });
};

// Fixed: Using updateMany to allow compound filtering for security
export const markAsRead = async (userId, orgId, notificationId) => {
  return await prisma.notification.updateMany({
    where: { 
      id: notificationId, 
      user_id: userId, 
      organization_id: orgId 
    },
    data: { is_read: true }
  });
};

export const markAllAsRead = async (userId, orgId) => {
  return await prisma.notification.updateMany({
    where: { user_id: userId, organization_id: orgId, is_read: false },
    data: { is_read: true }
  });
};