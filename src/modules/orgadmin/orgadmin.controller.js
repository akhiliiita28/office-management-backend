import * as OrgAdminService from './orgadmin.service.js';

export const getDashboard = async (req, res, next) => {
  try {
    const data = await OrgAdminService.getDashboardData(req.user.organization_id);
    res.status(200).json({ status: 'success', data });
  } catch (error) {
    next(error);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await OrgAdminService.getOrgAuditLogs(req.user.organization_id);
    res.status(200).json({ status: 'success', data: { logs } });
  } catch (error) {
    next(error);
  }
};