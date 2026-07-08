import * as HRService from './hr.service.js';

export const getDashboard = async (req, res, next) => {
  try {
    const data = await HRService.getHRDashboardData(req.user.organization_id);
    res.status(200).json({ status: 'success', data });
  } catch (error) { next(error); }
};

export const getAnalytics = async (req, res, next) => {
  try {
    const data = await HRService.getHRAnalyticsData(req.user.organization_id);
    res.status(200).json({ status: 'success', data });
  } catch (error) { next(error); }
};