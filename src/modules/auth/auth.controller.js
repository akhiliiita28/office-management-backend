import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../../config/db.js';

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ status: 'error', message: 'Please provide email and password' });
    }

    // 2. UPDATED: Find user and include their ROLES and EMPLOYEE PROFILE
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        organization: {
          select: { name: true, is_active: true }
        },
        // THIS IS REQUIRED FOR REACT TO KNOW WHERE TO ROUTE THEM!
        assigned_system_roles: {
          include: {
            system_role: true
          }
        },
        employee_profile: true // Useful for the frontend to have the Employee ID
      }
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ status: 'error', message: 'Invalid credentials or inactive account' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    
    if (!isPasswordValid) {
      return res.status(401).json({ status: 'error', message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { 
        id: user.id, 
        user_type: user.user_type,
        organization_id: user.organization_id 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { last_login_at: new Date() }
    });

    const { password_hash, ...userWithoutPassword } = user;

    res.status(200).json({
      status: 'success',
      token,
      data: {
        user: userWithoutPassword
      }
    });

  } catch (error) {
    next(error); 
  }
};