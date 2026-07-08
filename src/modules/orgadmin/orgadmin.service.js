import prisma from '../../config/db.js';

export const getDashboardData = async (orgId) => {
  // Run aggregate queries in parallel
  const [
    totalUsers,
    activeRequests,
    pendingApprovals,
    deptCount,
    statusGroup,
    deptGroup,
    recentActivity
  ] = await Promise.all([
    prisma.employee.count({ where: { organization_id: orgId } }),
    prisma.request.count({ where: { organization_id: orgId, status: { in: ['PENDING', 'IN_REVIEW'] } } }),
    prisma.requestApproval.count({ where: { organization_id: orgId, action: 'PENDING' } }),
    prisma.department.count({ where: { organization_id: orgId } }),
    
    // Group requests by status for the Pie Chart
    prisma.request.groupBy({
      by: ['status'],
      where: { organization_id: orgId },
      _count: true
    }),

    // Group requests by department for the Bar Chart
    prisma.request.groupBy({
      by: ['department_id'],
      where: { organization_id: orgId },
      _count: true
    }),

    // Get latest activity
    prisma.requestStatusHistory.findMany({
      where: { organization_id: orgId },
      take: 8,
      orderBy: { changed_at: 'desc' },
      include: {
        request: { select: { request_number: true, title: true } },
        changer: { select: { first_name: true, last_name: true } }
      }
    })
  ]);

  // Format Status Distribution for Recharts
  const statusColors = { 'APPROVED': '#10B981', 'PENDING': '#F59E0B', 'IN_REVIEW': '#3B82F6', 'REJECTED': '#EF4444', 'DRAFT': '#94A3B8' };
  const statusDist = statusGroup.map(s => ({
    name: s.status,
    value: s._count,
    color: statusColors[s.status] || '#94A3B8'
  }));

  // Format Department Volume for Recharts
  const departments = await prisma.department.findMany({ where: { organization_id: orgId }, select: { id: true, name: true } });
  const deptVolume = deptGroup.map(dg => {
    const deptName = departments.find(d => d.id === dg.department_id)?.name || 'Unknown';
    return { dept: deptName, requests: dg._count };
  });

  return {
    stats: { totalUsers, activeRequests, pendingApprovals, deptCount },
    statusDist,
    deptVolume,
    recentActivity: recentActivity.map(a => ({
      id: a.id,
      user: `${a.changer.first_name} ${a.changer.last_name}`,
      action: `${a.new_status} ${a.request.request_number}`,
      type: a.new_status.toLowerCase(),
      time: a.changed_at
    }))
  };
};

export const getOrgAuditLogs = async (orgId) => {
  // Fetching Request Status History as the primary audit trail for now
  const logs = await prisma.requestStatusHistory.findMany({
    where: { organization_id: orgId },
    orderBy: { changed_at: 'desc' },
    include: {
      changer: { select: { first_name: true, last_name: true, email: true } },
      request: { select: { request_number: true } }
    }
  });

  return logs.map(log => ({
    id: log.id,
    timestamp: log.changed_at,
    user: `${log.changer.first_name} ${log.changer.last_name}`,
    email: log.changer.email,
    action: `Changed status to ${log.new_status}`,
    actionType: "Request",
    entity: "Request",
    entityId: log.request.request_number,
    ip: "System" // Placeholder until IP tracking is added to requests
  }));
};