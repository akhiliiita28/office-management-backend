import prisma from '../../config/db.js';

export const getAllUsers = async (page = 1, limit = 10) => {
  const skip = (page - 1) * limit;
  
  // Fetch users with their organizations and system roles
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      skip,
      take: limit,
      include: { organization: true },
      orderBy: { created_at: 'desc' }
    }),
    prisma.user.count()
  ]);

  return { users, total, page, limit, totalPages: Math.ceil(total / limit) };
};