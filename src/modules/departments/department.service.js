import prisma from '../../config/db.js';

export const createDepartment = async (orgId, data) => {
  return await prisma.department.create({
    data: {
      organization_id: orgId,
      name: data.name,
      description: data.description,
    }
  });
};

export const getOrgDepartments = async (orgId) => {
  return await prisma.department.findMany({
    where: { organization_id: orgId },
    include: {
      _count: {
        select: { employees: true }
      },
      // Fetch the assigned department admins (Heads) if they exist
      admins: {
        include: { employee: { include: { user: true } } }
      }
    },
    orderBy: { name: 'asc' }
  });
};

export const updateDepartment = async (orgId, deptId, data) => {
  return await prisma.$transaction(async (tx) => {
    const updated = await tx.department.update({
      where: { 
        id: deptId,
        organization_id: orgId // Security check: Ensure org owns this dept
      },
      data: {
        name: data.name !== undefined ? data.name : undefined,
        description: data.description !== undefined ? data.description : undefined,
        is_active: data.is_active !== undefined ? data.is_active : undefined,
      }
    });

    if (data.head_employee_id !== undefined) {
      // Clear existing admins for this department
      await tx.departmentAdmin.deleteMany({
        where: { department_id: deptId, organization_id: orgId }
      });

      // Assign new admin if provided
      if (data.head_employee_id) {
        await tx.departmentAdmin.create({
          data: {
            organization_id: orgId,
            department_id: deptId,
            employee_id: data.head_employee_id
          }
        });

        // Also ensure this employee has the DEPT_ADMIN role
        const deptAdminRole = await tx.systemRole.findUnique({ where: { code: 'DEPT_ADMIN' } });
        if (deptAdminRole) {
          const emp = await tx.employee.findUnique({ where: { id: data.head_employee_id } });
          if (emp) {
            // Check if they already have it
            const existingRole = await tx.userSystemRole.findFirst({
              where: { user_id: emp.user_id, system_role_id: deptAdminRole.id }
            });
            if (!existingRole) {
              await tx.userSystemRole.create({
                data: { user_id: emp.user_id, system_role_id: deptAdminRole.id, organization_id: orgId }
              });
            }
          }
        }
      }
    }
    
    return updated;
  });
};