import express from 'express';
import * as Controller from './hr.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();
router.use(protect);
router.use(restrictTo('HR_MANAGER', 'ORG_ADMIN')); // HR & Org Admin can view

router.get('/dashboard', Controller.getDashboard);
router.get('/analytics', Controller.getAnalytics);

export default router;