import express from 'express';
import * as EmployeeController from './employee.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();
router.use(protect);

router.route('/managers').get(EmployeeController.getManagersList);

router.route('/')
  .get(restrictTo('HR_MANAGER', 'ORG_ADMIN', 'DEPT_ADMIN'), EmployeeController.getOrgEmployees)
  .post(restrictTo('HR_MANAGER', 'ORG_ADMIN'), EmployeeController.addEmployee);

router.route('/:id')
  .patch(restrictTo('HR_MANAGER', 'ORG_ADMIN'), EmployeeController.updateEmployee);

// NEW: Get Next Available Employee Code
router.route('/next-code').get(restrictTo('HR_MANAGER', 'ORG_ADMIN'), EmployeeController.getNextCode);

// NEW: Get Logged In User's Profile
router.route('/me')
  .get(EmployeeController.getMyProfile)
  .patch(EmployeeController.updateMyProfile);

// NEW: Status Toggle Route
router.route('/:id/status')
  .patch(restrictTo('HR_MANAGER', 'ORG_ADMIN'), EmployeeController.toggleStatus);

// NEW: Update Leave Balance Route
router.route('/:id/leave-balance/:balanceId')
  .patch(restrictTo('HR_MANAGER', 'ORG_ADMIN'), EmployeeController.updateLeaveBalance);

export default router;