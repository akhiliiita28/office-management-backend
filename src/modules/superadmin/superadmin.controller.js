import * as SuperAdminService from './superadmin.service.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const stats = await SuperAdminService.getPlatformStats();
    res.status(200).json({ status: 'success', data: stats });
  } catch (error) {
    next(error);
  }
};

export const getAllUsers = async (req, res, next) => {
  try {
    const users = await SuperAdminService.getPlatformUsers();
    res.status(200).json({ status: 'success', results: users.length, data: { users } });
  } catch (error) {
    next(error);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await SuperAdminService.getPlatformAuditLogs();
    res.status(200).json({ status: 'success', results: logs.length, data: { logs } });
  } catch (error) {
    next(error);
  }
};