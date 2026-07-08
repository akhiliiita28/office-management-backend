import express from 'express';
import prisma from '../../config/db.js';
import { protect } from '../../middlewares/auth.middleware.js';

const router = express.Router();

router.use(protect);

// GET /api/v1/system/roles
router.get('/roles', async (req, res, next) => {
  try {
    const roles = await prisma.systemRole.findMany({
      where: { is_active: true },
      select: {id:true, code: true, name: true, description: true }
    });
    
    res.status(200).json({ status: 'success', results: roles.length, data: { roles } });
  } catch (error) {
    next(error);
  }
});

export default router;