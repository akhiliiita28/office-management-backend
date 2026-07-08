import express from 'express';
import * as Controller from './request.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();

router.use(protect);

// Global Workflows (Super Admin only)
router.route('/workflows')
  .get(restrictTo('SUPER_ADMIN'), Controller.getGlobalWorkflows)
  .post(restrictTo('SUPER_ADMIN'), Controller.createWorkflow);

// Request Types (e.g., Leave, WFH)
router.route('/types')
  .get(Controller.getRequestTypes)
  .post(restrictTo('SUPER_ADMIN', 'ORG_ADMIN', 'HR_MANAGER'), Controller.createRequestType);

// Toggle Request Type Status
router.route('/types/:id/status')
  .patch(restrictTo('SUPER_ADMIN', 'ORG_ADMIN', 'HR_MANAGER'), Controller.toggleTypeStatus);

// Build/Edit Workflow Routings
router.route('/types/:id/routings')
  .patch(restrictTo('SUPER_ADMIN', 'ORG_ADMIN', 'HR_MANAGER'), Controller.updateTypeRoutings);

// Approver Inbox (Must be before /:id routes!)
router.route('/inbox')
  .get(Controller.getApproverInbox);

router.route('/inbox/history')
  .get(Controller.getApproverHistory);

// HR / Admins viewing all requests across the organization
router.route('/all')
  .get(restrictTo('HR_MANAGER', 'ORG_ADMIN', 'SUPER_ADMIN', 'DEPT_ADMIN'), Controller.getAllOrgRequests);

// Employee viewing their own requests
// FIX 1: Changed from '/' to '/me' to match the frontend overlap check
router.route('/me')
  .get(Controller.getMyRequests);

// Employee submitting a new request
router.route('/')
  .post(Controller.submitRequest);

// Approving / Updating Request Status
// FIX 2: Removed restrictTo(). Any user might be a Reporting Manager. 
// The service layer ensures they can only approve tasks assigned to them.
router.route('/:id/status')
  .patch(Controller.updateStatus);

export default router;