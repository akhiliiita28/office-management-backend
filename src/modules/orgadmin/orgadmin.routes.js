import express from 'express';
import * as Controller from './orgadmin.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();
router.use(protect);
router.use(restrictTo('ORG_ADMIN', 'HR_MANAGER'));

router.get('/dashboard', Controller.getDashboard);
router.get('/audit-logs', Controller.getAuditLogs);

export default router;