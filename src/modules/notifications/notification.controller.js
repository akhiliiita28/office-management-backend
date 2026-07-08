import * as NotificationService from './notification.service.js';

export const getNotifications = async (req, res, next) => {
  try {
    const notifications = await NotificationService.getMyNotifications(req.user.id, req.user.organization_id);
    res.status(200).json({ status: 'success', data: { notifications } });
  } catch (error) { next(error); }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const count = await NotificationService.getUnreadCount(req.user.id, req.user.organization_id);
    res.status(200).json({ status: 'success', data: { count } });
  } catch (error) { next(error); }
};

export const markRead = async (req, res, next) => {
  try {
    await NotificationService.markAsRead(req.user.id, req.user.organization_id, req.params.id);
    res.status(200).json({ status: 'success', message: 'Notification marked as read' });
  } catch (error) { next(error); }
};

export const markAllRead = async (req, res, next) => {
  try {
    await NotificationService.markAllAsRead(req.user.id, req.user.organization_id);
    res.status(200).json({ status: 'success', message: 'All notifications marked as read' });
  } catch (error) { next(error); }
};