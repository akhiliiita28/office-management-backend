import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';

export const protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ status: 'error', message: 'You are not logged in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // FIX: We must include the assigned system roles so we know if they are an HR_MANAGER
    const currentUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: {
        assigned_system_roles: {
          include: {
            system_role: true
          }
        }
      }
    });

    if (!currentUser) {
      return res.status(401).json({ status: 'error', message: 'User no longer exists.' });
    }

    req.user = currentUser;
    // Extract an array of role codes (e.g., ['HR_MANAGER', 'EMPLOYEE']) for easy checking
    req.user.roleCodes = currentUser.assigned_system_roles.map(r => r.system_role.code);
    
    next();
  } catch (error) {
    return res.status(401).json({ status: 'error', message: 'Invalid or expired token.' });
  }
};

export const restrictTo = (...allowedRoles) => {
  return (req, res, next) => {
    // Check if their base user_type is allowed (e.g., 'SUPER_ADMIN')
    const hasUserType = allowedRoles.includes(req.user.user_type);
    
    // Check if any of their assigned system roles are allowed (e.g., 'HR_MANAGER')
    const hasSystemRole = req.user.roleCodes?.some(code => allowedRoles.includes(code));

    if (!hasUserType && !hasSystemRole) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to perform this action.' });
    }
    next();
  };
};