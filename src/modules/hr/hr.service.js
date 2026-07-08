import prisma from '../../config/db.js';

// Helper to get the last 6 months buckets dynamically based on current date
const getLast6MonthsBuckets = () => {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const buckets = [];
  const today = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    buckets.push({ 
      monthIndex: d.getMonth(), 
      year: d.getFullYear(), 
      name: monthNames[d.getMonth()], 
      leave: 0, 
      wfh: 0 
    });
  }
  return buckets;
};

export const getHRDashboardData = async (orgId) => {
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  
  // For 6-month trend queries
  const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 5, 1);

  // 1. TOP CARDS DATA
  const [
    pendingApprovals,
    overdueRequests,
    approvedToday,
    todayRequests,
    recentRequests // Fetch all requests from the last 6 months for trend lines
  ] = await Promise.all([
    prisma.request.count({ where: { organization_id: orgId, status: { in: ['PENDING', 'IN_REVIEW'] } } }),
    prisma.requestApproval.count({ where: { organization_id: orgId, action: 'PENDING', due_at: { lt: today } } }),
    prisma.requestStatusHistory.count({ where: { organization_id: orgId, new_status: 'APPROVED', changed_at: { gte: startOfToday } } }),
    
    // Proxy for "Active Today" (Requests completed/approved recently)
    // In a fully scaled DB, this would check against a dedicated start_date / end_date column
    prisma.request.findMany({
      where: {
        organization_id: orgId,
        status: 'APPROVED',
        completed_at: { gte: startOfToday } 
      },
      include: { request_type: true, employee: { include: { department: true } } }
    }),

    // Real historical data for the 6-month trend chart
    prisma.request.findMany({
      where: {
        organization_id: orgId,
        submitted_at: { gte: sixMonthsAgo }
      },
      include: { request_type: true }
    })
  ]);

  const onLeaveToday = todayRequests.filter(r => r.request_type.is_leave_type).length;
  const wfhToday = todayRequests.filter(r => r.request_type.code === 'WFH').length;

  // 2. DEPARTMENT AVAILABILITY
  const departments = await prisma.department.findMany({
    where: { organization_id: orgId },
    include: { _count: { select: { employees: true } } }
  });

  const deptAvailability = departments.map(dept => {
    const deptLeaves = todayRequests.filter(r => r.department_id === dept.id && r.request_type.is_leave_type).length;
    const deptWfh = todayRequests.filter(r => r.department_id === dept.id && r.request_type.code === 'WFH').length;
    const present = Math.max(0, dept._count.employees - deptLeaves - deptWfh);
    return { name: dept.name, present, wfh: deptWfh, leave: deptLeaves };
  });

  // 3. LEAVE DISTRIBUTION (No Dummy Data)
  const leaveTypes = await prisma.requestType.findMany({ where: { organization_id: orgId, is_leave_type: true } });
  const leaveDistribution = leaveTypes.map(lt => ({
    name: lt.name,
    value: todayRequests.filter(r => r.request_type_id === lt.id).length
  })).filter(ld => ld.value > 0); // Only include types that actually have active requests today

  // 4. TRENDS (Real Last 6 Months)
  const buckets = getLast6MonthsBuckets();
  recentRequests.forEach(req => {
    if (!req.submitted_at) return;
    const d = new Date(req.submitted_at);
    const bucket = buckets.find(b => b.monthIndex === d.getMonth() && b.year === d.getFullYear());
    
    if (bucket) {
      if (req.request_type.is_leave_type) bucket.leave += 1;
      if (req.request_type.code === 'WFH') bucket.wfh += 1;
    }
  });
  
  // Format for the Recharts component
  const leaveTrend = buckets.map(b => ({ name: b.name, leave: b.leave, wfh: b.wfh }));

  // 5. LISTS (Probation ending in next 30 days)
  // If probation is 90 days, it ends in the next 30 days if they joined between 90 and 60 days ago.
  const ninetyDaysAgo = new Date(today); ninetyDaysAgo.setDate(today.getDate() - 90);
  const sixtyDaysAgo = new Date(today); sixtyDaysAgo.setDate(today.getDate() - 60);

  const probations = await prisma.employee.findMany({
    where: { organization_id: orgId, joined_date: { gte: ninetyDaysAgo, lte: sixtyDaysAgo } },
    include: { user: { select: { first_name: true, last_name: true } }, department: true },
    orderBy: { joined_date: 'asc' },
    take: 5
  });

  return {
    topCards: { 
      pendingApprovals, 
      employeesOnLeave: onLeaveToday, 
      wfhToday, 
      overdueRequests, 
      approvedToday, 
      absentToday: onLeaveToday 
    },
    deptAvailability,
    leaveDistribution,
    leaveTrend,
    probationsEnding: probations.map(p => ({
      id: p.id,
      name: `${p.user.first_name} ${p.user.last_name}`,
      dept: p.department?.name || 'Unassigned',
      joined: p.joined_date
    }))
  };
};

export const getHRAnalyticsData = async (orgId) => {
  const today = new Date();
  const currentYear = today.getFullYear();
  const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 5, 1);

  // Aggregate real data for Analytics
  const [
    totalRequests, 
    approvedRequests, 
    allRequests,
    recentRequests,
    leaveBalances
  ] = await Promise.all([
    prisma.request.count({ where: { organization_id: orgId } }),
    prisma.request.count({ where: { organization_id: orgId, status: 'APPROVED' } }),
    
    prisma.request.findMany({
      where: { organization_id: orgId },
      include: { request_type: true, department: true }
    }),

    // For the 6-month area chart
    prisma.request.findMany({
      where: { organization_id: orgId, submitted_at: { gte: sixMonthsAgo } },
      include: { request_type: true }
    }),

    // For the utilization chart
    prisma.leaveBalance.findMany({
      where: { organization_id: orgId, year: currentYear }
    })
  ]);

  const approvalRate = totalRequests > 0 ? Math.round((approvedRequests / totalRequests) * 100) : 0;
  
  const leaveRequests = allRequests.filter(r => r.request_type?.is_leave_type);
  
  // Group Leave by Department
  const deptMap = {};
  leaveRequests.forEach(r => {
    const dept = r.department?.name || 'Unassigned';
    deptMap[dept] = (deptMap[dept] || 0) + 1;
  });
  const leaveByDept = Object.keys(deptMap).map(k => ({ dept: k, leave: deptMap[k] }));

  // Group by Leave Type
  const typeMap = {};
  leaveRequests.forEach(r => {
    const type = r.request_type?.name || 'Unknown';
    typeMap[type] = (typeMap[type] || 0) + 1;
  });
  const leaveTypeDist = Object.keys(typeMap).map(k => ({ name: k, value: typeMap[k] }));

  // Real Leave Balance Utilization Buckets
  const utilization = { '0-25%': 0, '26-50%': 0, '51-75%': 0, '76-100%': 0 };
  
  leaveBalances.forEach(b => {
    const entitled = parseFloat(b.entitled_days) || 0;
    const used = parseFloat(b.used_days) || 0;
    
    if (entitled > 0) {
      const pct = (used / entitled) * 100;
      if (pct <= 25) utilization['0-25%'] += 1;
      else if (pct <= 50) utilization['26-50%'] += 1;
      else if (pct <= 75) utilization['51-75%'] += 1;
      else utilization['76-100%'] += 1;
    }
  });

  const leaveBalanceUtilization = [
    { range: '0-25%', count: utilization['0-25%'] },
    { range: '26-50%', count: utilization['26-50%'] },
    { range: '51-75%', count: utilization['51-75%'] },
    { range: '76-100%', count: utilization['76-100%'] },
  ];

  // Real Monthly Trend Grouping
  const buckets = getLast6MonthsBuckets();
  recentRequests.forEach(req => {
    if (!req.submitted_at || !req.request_type?.is_leave_type) return;
    const d = new Date(req.submitted_at);
    const bucket = buckets.find(b => b.monthIndex === d.getMonth() && b.year === d.getFullYear());
    if (bucket) bucket.leave += 1;
  });

  // Format exactly to match what Recharts expects in AnalyticsPage.jsx
  const monthlyTrend = buckets.map(b => ({ month: b.name, leave: b.leave }));

  return {
    topCards: {
      approvalRate,
      employeesOnLeaveToday: leaveRequests.filter(r => r.status === 'APPROVED').length, 
      pendingRequests: allRequests.filter(r => r.status === 'PENDING').length,
      // Total approved leaves / 12 months as a rough monthly average
      avgMonthlyLeave: Math.round(leaveRequests.filter(r => r.status === 'APPROVED').length / 12) || 0
    },
    monthlyTrend,
    leaveByDept,
    leaveTypeDist,
    leaveBalanceUtilization
  };
};