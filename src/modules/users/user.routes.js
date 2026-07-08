import express from 'express';
import * as UserController from './user.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = express.Router();

// Only logged in Super Admins can view the master user list
router.use(protect);
router.use(restrictTo('SUPER_ADMIN'));

router.route('/')
  .get(UserController.getUsers);

export default router;