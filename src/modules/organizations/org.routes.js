import express from 'express';
import { getAllOrganizations, createOrganizationWithAdmin, getAllOrgAdmins } from './org.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();

router.use(protect);
router.use(restrictTo('SUPER_ADMIN')); // Secure all org routes to Super Admins only

// Organizations Collection
router.route('/')
  .get(getAllOrganizations)
  .post(createOrganizationWithAdmin);

// NEW: Org Admins Collection
router.route('/admins')
  .get(getAllOrgAdmins);

export default router;