import prisma from '../../config/db.js';
import bcrypt from 'bcrypt';

export const generateNextEmployeeCode = async (orgId, tx = prisma) => {
  const employees = await tx.employee.findMany({
    where: { organization_id: orgId, employee_code: { startsWith: 'EMP-' } },
    select: { employee_code: true }
  });
  let maxNum = 0;
  employees.forEach(emp => {
    const match = emp.employee_code.match(/EMP-(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `EMP-${String(maxNum + 1).padStart(3, '0')}`;
};

export const createEmployee = async (orgId, data) => {
  const { email, password, first_name, last_name, designation, role_code, reporting_manager_id, department_id } = data;
  let { employee_code } = data;

  const hashedPassword = await bcrypt.hash(password, 10);
  const role = await prisma.systemRole.findUnique({ where: { code: role_code || 'EMPLOYEE' } });

  if (!role) throw new Error('Invalid System Role code provided');

  return await prisma.$transaction(async (tx) => {
    if (!employee_code) {
      employee_code = await generateNextEmployeeCode(orgId, tx);
    } else {
      // If code was provided but is already taken, regenerate automatically to prevent overlap
      const existing = await tx.employee.findFirst({ where: { organization_id: orgId, employee_code } });
      if (existing) {
        employee_code = await generateNextEmployeeCode(orgId, tx);
      }
    }

    // 1. Create the base User
    const newUser = await tx.user.create({
      data: {
        email, password_hash: hashedPassword, first_name, last_name, user_type: 'ORG_USER', organization_id: orgId,
      }
    });

    // 2. Create the Employee Profile
    const newEmployee = await tx.employee.create({
      data: {
        user_id: newUser.id, organization_id: orgId, employee_code, designation,
        reporting_manager_id: reporting_manager_id || null, 
        department_id: department_id || null 
      }
    });

    // 3. Assign the System Role
    await tx.userSystemRole.create({
      data: { user_id: newUser.id, system_role_id: role.id, organization_id: orgId }
    });

    // 4. AUTO-INITIALIZE LEAVE BALANCES
    const currentYear = new Date().getFullYear();
    const leaveTypes = await tx.requestType.findMany({
      where: { organization_id: orgId, is_leave_type: true, is_active: true }
    });

    if (leaveTypes.length > 0) {
      const balancesToCreate = leaveTypes.map(lt => {
        // Smart defaults based on standard corporate policies
        let defaultDays = 15; 
        const name = lt.name.toLowerCase();
        if (name.includes('annual') || name.includes('vacation')) defaultDays = 20;
        if (name.includes('sick') || name.includes('medical')) defaultDays = 10;
        if (name.includes('maternity') || name.includes('paternity')) defaultDays = 90;

        return {
          organization_id: orgId,
          employee_id: newEmployee.id,
          request_type_id: lt.id,
          year: currentYear,
          entitled_days: defaultDays,
          used_days: 0,
          pending_days: 0
        };
      });

      await tx.leaveBalance.createMany({ data: balancesToCreate });
    }

    const { password_hash, ...cleanUser } = newUser;
    return { ...cleanUser, employee_profile: newEmployee };
  });
};

export const getEmployeesByOrg = async (orgId, deptId = null) => {
  const whereClause = { organization_id: orgId };
  if (deptId) {
    whereClause.department_id = deptId;
  }

  return await prisma.employee.findMany({
    where: whereClause,
    include: {
      user: { 
        select: { 
          first_name: true, last_name: true, email: true, is_active: true, last_login_at: true,
          assigned_system_roles: { include: { system_role: true } }
        }
      },
      department: true,
      reporting_manager: { include: { user: { select: { first_name: true, last_name: true } } } },
      leave_balances: {
        where: { year: new Date().getFullYear() },
        include: { request_type: true }
      }
    },
    orderBy: { created_at: 'desc' }
  });
};

export const updateEmployee = async (orgId, employeeId, data) => {
  const { first_name, last_name, designation, department_id, reporting_manager_id, role_code } = data;

  return await prisma.$transaction(async (tx) => {
    // 1. Get existing employee
    const existingEmp = await tx.employee.findUnique({
      where: { id: employeeId, organization_id: orgId },
      include: { user: { include: { assigned_system_roles: true } } }
    });

    if (!existingEmp) throw new Error('Employee not found');

    // 2. Update User (first_name, last_name)
    await tx.user.update({
      where: { id: existingEmp.user_id },
      data: {
        first_name: first_name !== undefined ? first_name : undefined,
        last_name: last_name !== undefined ? last_name : undefined,
      }
    });

    // 3. Update Employee (designation, department, manager)
    const updatedEmp = await tx.employee.update({
      where: { id: employeeId },
      data: {
        designation: designation !== undefined ? designation : undefined,
        department_id: department_id !== undefined ? department_id : undefined,
        reporting_manager_id: reporting_manager_id !== undefined ? reporting_manager_id : undefined,
      }
    });

    // 4. Update System Role if role_code changed
    if (role_code) {
      const newRole = await tx.systemRole.findUnique({ where: { code: role_code } });
      if (newRole) {
        // Delete all old roles (we assume 1 primary role for now)
        await tx.userSystemRole.deleteMany({
          where: { user_id: existingEmp.user_id, organization_id: orgId }
        });
        
        await tx.userSystemRole.create({
          data: {
            user_id: existingEmp.user_id,
            system_role_id: newRole.id,
            organization_id: orgId
          }
        });
      }
    }

    // 5. CRITICAL BUSINESS LOGIC: Reporting Managers
    // Changing the role here alters the JWT payload on next login, which the frontend router uses to unlock the Dept Admin menu.
    // If a reporting manager is assigned, ensure they have proper access.
    // We will automatically upgrade the assigned RM to DEPT_ADMIN if they are currently just a standard EMPLOYEE.
    if (reporting_manager_id) {
      const rmEmp = await tx.employee.findUnique({
        where: { id: reporting_manager_id },
        include: { user: { include: { assigned_system_roles: { include: { system_role: true } } } } }
      });
      
      if (rmEmp && rmEmp.user.assigned_system_roles.some(r => r.system_role.code === 'EMPLOYEE') && rmEmp.user.assigned_system_roles.length === 1) {
        // They are only an EMPLOYEE. Upgrade them to DEPT_ADMIN so they get manager-level access.
        const deptAdminRole = await tx.systemRole.findUnique({ where: { code: 'DEPT_ADMIN' } });
        if (deptAdminRole) {
           await tx.userSystemRole.deleteMany({ where: { user_id: rmEmp.user_id, organization_id: orgId } });
           await tx.userSystemRole.create({
             data: { user_id: rmEmp.user_id, system_role_id: deptAdminRole.id, organization_id: orgId }
           });
        }
      }
    }

    return updatedEmp;
  });
};

export const getEligibleManagers = async (orgId) => {
  return await prisma.employee.findMany({
    where: { 
      organization_id: orgId,
      user: { is_active: true }
    },
    include: { user: { select: { first_name: true, last_name: true, email: true } } },
    orderBy: { user: { first_name: 'asc' } }
  });
};

export const toggleEmployeeStatus = async (orgId, employeeId) => {
  return await prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findUnique({ where: { id: employeeId, organization_id: orgId } });
    if (!employee) throw new Error("Employee not found");

    const user = await tx.user.findUnique({ where: { id: employee.user_id } });
    
    await tx.user.update({
      where: { id: user.id },
      data: { is_active: !user.is_active }
    });

    return !user.is_active; 
  });
};

export const getMyProfile = async (userId) => {
  return await prisma.employee.findUnique({
    where: { user_id: userId },
    include: {
      user: { select: { first_name: true, last_name: true, email: true, phone: true } },
      department: { select: { name: true } },
      reporting_manager: { include: { user: { select: { first_name: true, last_name: true } } } }
    }
  });
};



// NEW: Update Employee Leave Balance
export const updateLeaveBalance = async (orgId, employeeId, balanceId, entitledDays) => {
  const balance = await prisma.leaveBalance.findUnique({
    where: { id: balanceId }
  });

  if (!balance || balance.organization_id !== orgId || balance.employee_id !== employeeId) {
    throw new Error("Leave balance record not found or access denied");
  }

  return await prisma.leaveBalance.update({
    where: { id: balanceId },
    data: { entitled_days: entitledDays }
  });
};

// NEW: Update My Profile
export const updateMyProfile = async (userId, data) => {
  const { first_name, last_name, phone } = data;
  
  // Only update personal fields on the User model
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { 
      first_name: first_name || undefined, 
      last_name: last_name || undefined, 
      phone: phone || null 
    },
    select: { first_name: true, last_name: true, email: true, phone: true }
  });

  return updatedUser;
};