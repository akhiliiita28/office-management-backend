import express from 'express';
import * as Controller from './superadmin.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();

router.use(protect);
router.use(restrictTo('SUPER_ADMIN')); // ONLY Super Admins can access these routes!

router.get('/stats', Controller.getDashboardStats);
router.get('/users', Controller.getAllUsers);
router.get('/logs', Controller.getAuditLogs);

export default router;