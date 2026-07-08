import express from 'express';
import * as DepartmentController from './department.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(DepartmentController.getDepartments)
  .post(restrictTo('HR_MANAGER', 'ORG_ADMIN', 'DEPT_ADMIN'), DepartmentController.addDepartment);

// NEW: Update Route
router.route('/:id')
  .patch(restrictTo('HR_MANAGER', 'ORG_ADMIN'), DepartmentController.updateDepartment);

export default router;