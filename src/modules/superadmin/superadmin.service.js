import prisma from '../../config/db.js';

export const getPlatformStats = async () => {
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Run all aggregate queries in parallel for performance
  const [
    totalOrgs,
    newOrgsThisMonth,
    totalUsers,
    openRequests,
    recentOrgs,
    todayOrgsCreated,
    todayUsersAdded,
    todayRequestsApproved,
    topOrgs,
    recentAdminLogs // NEW: Fetching REAL admin logs instead of dummy data
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { created_at: { gte: firstDayOfMonth } } }),
    prisma.user.count(),
    prisma.request.count({ where: { status: { in: ['PENDING', 'IN_REVIEW'] } } }),
    
    // Recent Organizations
    prisma.organization.findMany({
      take: 5,
      orderBy: { created_at: 'desc' },
      include: { _count: { select: { users: true } } }
    }),

    // Today's Activity Metrics
    prisma.organization.count({ where: { created_at: { gte: startOfDay } } }),
    prisma.user.count({ where: { created_at: { gte: startOfDay } } }),
    prisma.requestStatusHistory.count({ 
      where: { new_status: 'APPROVED', changed_at: { gte: startOfDay } } 
    }),

    // Top Organizations by Request Volume
    prisma.organization.findMany({
      take: 4,
      orderBy: { requests: { _count: 'desc' } },
      include: { _count: { select: { users: true, requests: true } } }
    }),

    // NEW: Real recent admin actions (wipes out the dummy data)
    prisma.superAdminAuditLog.findMany({
      take: 5,
      orderBy: { created_at: 'desc' },
      include: { actor: { select: { first_name: true, last_name: true } } }
    })
  ]);

  return {
    topCards: {
      totalOrgs,
      newOrgsThisMonth,
      totalUsers,
      openRequests
    },
    platformActivity: {
      todayOrgsCreated,
      todayUsersAdded,
      todayRequestsApproved,
      mostActiveOrg: topOrgs.length > 0 ? topOrgs[0].name : 'N/A'
    },
    recentOrgs,
    topOrgs,
    recentAdminLogs // Passed to the frontend
  };
};

export const getPlatformUsers = async () => {
  return await prisma.user.findMany({
    orderBy: { created_at: 'desc' },
    include: {
      organization: { select: { name: true } },
      employee_profile: { select: { department: { select: { name: true } } } },
      assigned_system_roles: { include: { system_role: { select: { name: true } } } }
    }
  });
};

export const getPlatformAuditLogs = async () => {
  return await prisma.superAdminAuditLog.findMany({
    orderBy: { created_at: 'desc' },
    include: { actor: { select: { first_name: true, last_name: true, user_type: true } } },
    take: 100 
  });
};