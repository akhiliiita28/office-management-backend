import express from 'express';
import * as Controller from './notification.controller.js';
import { protect } from '../../middlewares/auth.middleware.js';

const router = express.Router();
router.use(protect); // Available to ALL logged-in users

router.get('/', Controller.getNotifications);
router.get('/unread-count', Controller.getUnreadCount);
router.post('/read-all', Controller.markAllRead);
router.patch('/:id/read', Controller.markRead);

export default router;