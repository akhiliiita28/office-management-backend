import prisma from '../../config/db.js';
import { createAndEmitNotification } from '../notifications/notification.service.js';

// ==========================================
// TEMPLATES & WORKFLOWS
// ==========================================

export const getAllRequestTypes = async (orgId) => {
  return await prisma.requestType.findMany({
    where: { organization_id: orgId },
    include: {
      routings: { orderBy: { approval_level: 'asc' }, include: { target_role: true } },
      fields: { orderBy: { sort_order: 'asc' } }
    }
  });
};

export const createRequestTypeWithWorkflow = async (orgId, data) => {
  return await prisma.requestType.create({
    data: {
      organization_id: orgId,
      code: data.code,
      name: data.name,
      description: data.description,
      is_leave_type: data.is_leave_type || false,
      fields: {
        create: data.fields?.map((field, index) => ({
          organization_id: orgId,
          field_name: field.name,
          field_label: field.label,
          field_type: field.type,
          required: field.required || false,
          sort_order: index + 1
        })) || []
      },
      routings: {
        create: data.steps?.map((step, index) => ({
          organization_id: orgId,
          approval_level: index + 1,
          target_role_id: step.role_id,
          sla_hours: step.sla_hours || 48
        })) || []
      }
    }
  });
};

export const toggleRequestTypeStatus = async (orgId, typeId) => {
  return await prisma.$transaction(async (tx) => {
    const type = await tx.requestType.findUnique({ where: { id: typeId, organization_id: orgId } });
    if (!type) throw new Error('Request Template not found');
    const updated = await tx.requestType.update({ where: { id: type.id }, data: { is_active: !type.is_active } });
    return updated.is_active;
  });
};

export const updateTypeRoutings = async (orgId, typeId, steps) => {
  return await prisma.$transaction(async (tx) => {
    const type = await tx.requestType.findUnique({ where: { id: typeId, organization_id: orgId } });
    if (!type) throw new Error('Request Template not found');

    await tx.requestTypeRouting.deleteMany({ where: { request_type_id: typeId, organization_id: orgId } });

    if (steps && steps.length > 0) {
      // For leave types: Level 1 is always the reporting manager (implicit),
      // so any extra steps configured in the UI start at Level 2.
      const startingLevel = type.is_leave_type ? 2 : 1;

      for (let i = 0; i < steps.length; i++) {
        await tx.requestTypeRouting.create({
          data: {
            organization_id: orgId,
            request_type_id: typeId,
            approval_level: startingLevel + i,
            target_role_id: steps[i].role_id,
            sla_hours: parseInt(steps[i].sla_hours) || 48
          }
        });
      }
    }
    return true;
  });
};

// ==========================================
// ACTUAL REQUESTS (EMPLOYEE SUBMISSIONS)
// ==========================================

export const createRequest = async (data, employeeId, orgId) => {
  return await prisma.$transaction(async (tx) => {
    // 1. Load the submitter's full profile
    const submitter = await tx.employee.findUnique({ where: { id: employeeId }, include: { user: true } });
    if (!submitter) throw new Error('Employee profile not found');

    // 2. Load the request type
    const requestType = await tx.requestType.findUnique({
      where: { id: data.request_type_id },
      include: { routings: { orderBy: { approval_level: 'asc' } } }
    });
    if (!requestType) throw new Error('Invalid request type');

    // === NEW: BACKEND OVERLAP VALIDATION ===
    if (requestType.is_leave_type && data.startDate && data.endDate) {
      const newStart = new Date(data.startDate);
      const newEnd = new Date(data.endDate);

      // Fetch all previously APPROVED leave requests for this employee
      const existingLeaves = await tx.request.findMany({
        where: {
          employee_id: employeeId,
          status: 'APPROVED',
          request_type: { is_leave_type: true }
        }
      });

      for (const req of existingLeaves) {
        // Parse the dates out of the description we formatted in the frontend
        const match = req.description?.match(/Requested Dates: (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})/);
        if (match) {
          const existingStart = new Date(match[1]);
          const existingEnd = new Date(match[2]);
          
          // Overlap formula: StartA <= EndB && EndA >= StartB
          if (newStart <= existingEnd && newEnd >= existingStart) {
            throw new Error(`Overlap detected: You already have an approved leave scheduled from ${match[1]} to ${match[2]}.`);
          }
        }
      }
    }
    // =======================================

    const newRequest = await tx.request.create({
      data: {
        organization_id: orgId,
        employee_id: employeeId,
        request_type_id: data.request_type_id,
        department_id: submitter.department_id ?? null,
        title: data.title,
        description: data.description || null,
        request_number: `REQ-${Math.floor(100000 + Math.random() * 900000)}`,
        status: 'PENDING',
        current_stage: 1,
        submitted_at: new Date()
      }
    });

    // 3. Figure out who Level 1 approver is
    let approverId = null;

    if (requestType.is_leave_type) {
      if (!submitter.reporting_manager_id) {
        const hrRole = await tx.systemRole.findUnique({ where: { code: 'HR_MANAGER' } });
        if (hrRole) {
          const hrHolder = await tx.userSystemRole.findFirst({
            where: { system_role_id: hrRole.id, organization_id: orgId },
            include: { user: { include: { employee_profile: true } } }
          });
          approverId = hrHolder?.user?.employee_profile?.id ?? null;
        }
      } else {
        approverId = submitter.reporting_manager_id;
      }
    } else {
      const level1Routing = requestType.routings.find(r => r.approval_level === 1);
      if (level1Routing) {
        const roleHolder = await tx.userSystemRole.findFirst({
          where: { system_role_id: level1Routing.target_role_id, organization_id: orgId },
          include: { user: { include: { employee_profile: true } } }
        });
        approverId = roleHolder?.user?.employee_profile?.id ?? null;
      }
    }

    // 4. Create the approval task
    if (approverId) {
      await tx.requestApproval.create({
        data: {
          organization_id: orgId,
          request_id: newRequest.id,
          approval_level: 1,
          approver_id: approverId,
          action: 'PENDING'
        }
      });
      // NEW: Notify the approver
      const approverEmployee = await tx.employee.findUnique({ where: { id: approverId } });
      if (approverEmployee) {
        await createAndEmitNotification(
          approverEmployee.user_id,
          orgId,
          'New Request to Review',
          `${submitter.user.first_name} ${submitter.user.last_name || ''} has submitted a new ${requestType.name} (${newRequest.request_number}).`,
          'APPROVAL_NEEDED'
        );
      }
    } else {
      await tx.request.update({
        where: { id: newRequest.id },
        data: { status: 'APPROVED' }
      });
    }

    // 5. Write history
    await tx.requestStatusHistory.create({
      data: {
        organization_id: orgId,
        request_id: newRequest.id,
        old_status: null,
        new_status: 'PENDING',
        changed_by: submitter.user_id
      }
    });

    return newRequest;
  });
};

// ==========================================
// SERVICE REQUESTS (GET & UPDATE WORKFLOW)
// ==========================================

export const getEmployeeRequests = async (employeeId, orgId) => {
  return await prisma.request.findMany({
    where: { employee_id: employeeId, organization_id: orgId },
    include: { 
      request_type: true,
      // NEW: Include approvals so the employee can read the manager comments!
      approvals: {
        orderBy: { acted_at: 'desc' }, 
        include: {
          approver: { include: { user: { select: { first_name: true, last_name: true } } } }
        }
      }
    },
    orderBy: { created_at: 'desc' }
  });
};

export const getOrgRequests = async (orgId, deptId = null) => {
  const whereClause = { organization_id: orgId };
  
  // Apply department filter if a deptId is provided
  if (deptId) {
    whereClause.department_id = deptId;
  }

  return await prisma.request.findMany({
    where: whereClause,
    include: {
      request_type: true,
      department: true,
      employee: {
        include: { user: { select: { first_name: true, last_name: true } } }
      },
      // Include ALL approvals (not just pending) ordered by level.
      approvals: {
        orderBy: { approval_level: 'asc' },
        include: {
          approver: { include: { user: { select: { first_name: true, last_name: true } } } }
        }
      }
    },
    orderBy: { created_at: 'desc' }
  });
};

export const getPendingApprovalsForUser = async (approverEmployeeId, orgId) => {
  return await prisma.requestApproval.findMany({
    where: {
      organization_id: orgId,
      approver_id: approverEmployeeId,
      action: 'PENDING'
    },
    include: {
      request: {
        include: {
          request_type: true,
          department: true,
          employee: { include: { user: { select: { first_name: true, last_name: true } } } },
          // NEW: Fetch all past approvals and their comments for this request
          approvals: {
            orderBy: { approval_level: 'asc' },
            include: {
              approver: { include: { user: { select: { first_name: true, last_name: true } } } }
            }
          }
        }
      }
    },
    orderBy: { created_at: 'desc' }
  });
};

export const getApproverHistory = async (approverEmployeeId, orgId) => {
  return await prisma.requestApproval.findMany({
    where: {
      organization_id: orgId,
      approver_id: approverEmployeeId,
      // RESTORED: FORWARDED must be here so the inbox history tab shows forwarded actions
      action: { in: ['APPROVED', 'REJECTED', 'FORWARDED'] }
    },
    include: {
      request: {
        include: {
          request_type: true,
          department: true,
          employee: { include: { user: { select: { first_name: true, last_name: true } } } }
        }
      }
    },
    orderBy: { acted_at: 'desc' }
  });
};

// forwardRoleCode: pass a SystemRole code string (e.g. 'HR_MANAGER') for manual
// forwarding, or omit / pass 'AUTO' to let the workflow template decide next level.
export const processApproval = async (requestId, orgId, action, comments, approverEmployeeId, changedByUserId, forwardRoleCode = 'AUTO') => {
  return await prisma.$transaction(async (tx) => {
    // 1. Find *this approver's* pending task on this request
    const pendingTask = await tx.requestApproval.findFirst({
      where: { request_id: requestId, approver_id: approverEmployeeId, action: 'PENDING' }
    });
    if (!pendingTask) throw new Error('No pending approval task found for you on this request.');

    // 2. Stamp the task as actioned
    await tx.requestApproval.update({
      where: { id: pendingTask.id },
      data: { action, comments: comments || null, acted_at: new Date() }
    });

    // 3. Load the full request + workflow
    const request = await tx.request.findUnique({
      where: { id: requestId },
      include: { request_type: { include: { routings: { orderBy: { approval_level: 'asc' } } } } }
    });

    // CLEAR OLD NOTIFICATION FOR THIS APPROVER
    const approverEmployee = await tx.employee.findUnique({ where: { id: approverEmployeeId } });
    if (approverEmployee) {
      await tx.notification.updateMany({
        where: {
          user_id: approverEmployee.user_id,
          type: 'APPROVAL_NEEDED',
          is_read: false,
          message: { contains: request.request_number }
        },
        data: { is_read: true }
      });
    }

    let newRequestStatus = action; // default — overridden below for APPROVED/FORWARDED
    let newStage = request.current_stage;

    // 4a. FORWARDED — manual or auto-workflow forward to next approver
    if (action === 'FORWARDED') {
      let nextApproverId = null;
      const nextLevel = request.current_stage + 1;

      if (forwardRoleCode !== 'AUTO') {
        // Explicit role chosen by the approver in the UI
        const roleHolder = await tx.userSystemRole.findFirst({
          where: { system_role: { code: forwardRoleCode }, organization_id: orgId },
          include: { user: { include: { employee_profile: true } } }
        });
        if (!roleHolder?.user?.employee_profile) {
          throw new Error(`Cannot forward: No user holds the role ${forwardRoleCode} in this organization.`);
        }
        nextApproverId = roleHolder.user.employee_profile.id;
      } else {
        // Follow the configured workflow template (look for the next level)
        const nextRouting = request.request_type.routings.find(r => r.approval_level === nextLevel);
        if (!nextRouting) {
          throw new Error('No automatic next level configured. Please manually select a role to forward to.');
        }
        const roleHolder = await tx.userSystemRole.findFirst({
          where: { system_role_id: nextRouting.target_role_id, organization_id: orgId },
          include: { user: { include: { employee_profile: true } } }
        });
        if (!roleHolder?.user?.employee_profile) {
          throw new Error('Cannot forward: No user is assigned to the next approval role.');
        }
        nextApproverId = roleHolder.user.employee_profile.id;
      }

      newRequestStatus = 'IN_REVIEW';
      newStage = nextLevel;

      await tx.requestApproval.create({
        data: {
          organization_id: orgId,
          request_id: request.id,
          approval_level: nextLevel,
          approver_id: nextApproverId,
          action: 'PENDING'
        }
      });
      
      // NEW: Notify the new approver
      const nextApproverEmployee = await tx.employee.findUnique({ where: { id: nextApproverId } });
      if (nextApproverEmployee) {
        await createAndEmitNotification(
          nextApproverEmployee.user_id,
          orgId,
          'Forwarded Request to Review',
          `A ${request.request_type.name} (${request.request_number}) has been forwarded to you for approval.`,
          'APPROVAL_NEEDED'
        );
      }

    // 4b. APPROVED — FULLY APPROVED (Terminal Action)
    } else if (action === 'APPROVED') {
      newRequestStatus = 'APPROVED';
      // We removed the code that automatically routes it to the next level. 
      // Clicking "Approve" now instantly completes the request.
    }
    
    // 4c. REJECTED — FULLY REJECTED (Terminal Action)
    else if (action === 'REJECTED') {
      newRequestStatus = 'REJECTED';
    }

    // 5. Update the main request row
    const updatedRequest = await tx.request.update({
      where: { id: requestId },
      data: {
        status: newRequestStatus,
        current_stage: newStage,
        completed_at: newRequestStatus === 'APPROVED' || newRequestStatus === 'REJECTED' ? new Date() : null
      }
    });

    // 6. Write history
    await tx.requestStatusHistory.create({
      data: {
        organization_id: orgId,
        request_id: requestId,
        old_status: request.status,
        new_status: newRequestStatus,
        changed_by: changedByUserId
      }
    });

    // 7. NEW: Send Notifications
    const submitter = await tx.employee.findUnique({
      where: { id: request.employee_id },
      include: { user: true }
    });

    if (action === 'FORWARDED') {
      // Notify original submitter
      await createAndEmitNotification(
        submitter.user_id,
        orgId,
        'Request Forwarded',
        `Your ${request.request_type.name} has been forwarded to the next approval level.`,
        'REQUEST_UPDATE'
      );
    } else if (action === 'APPROVED') {
      await createAndEmitNotification(
        submitter.user_id,
        orgId,
        'Request Approved',
        `Your ${request.request_type.name} has been approved.`,
        'REQUEST_APPROVED'
      );
    } else if (action === 'REJECTED') {
      await createAndEmitNotification(
        submitter.user_id,
        orgId,
        'Request Rejected',
        `Your ${request.request_type.name} has been rejected.`,
        'REQUEST_REJECTED'
      );
    }

    return updatedRequest;
  });
};
