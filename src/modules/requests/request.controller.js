import * as RequestService from "./request.service.js";
import prisma from "../../config/db.js";

// ==========================================
// TEMPLATES & WORKFLOWS
// ==========================================

export const getRequestTypes = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id || req.body.organization_id;

    if (!orgId) {
      return res.status(400).json({
        status: "error",
        message: "Organization ID is required",
      });
    }

    const types = await RequestService.getAllRequestTypes(orgId);

    res.status(200).json({
      status: "success",
      results: types.length,
      data: { types },
    });
  } catch (error) {
    next(error);
  }
};

export const createRequestType = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id || req.body.organization_id;

    if (!orgId) {
      return res.status(400).json({
        status: "error",
        message: "Organization ID is required",
      });
    }

    const newType = await RequestService.createRequestTypeWithWorkflow(
      orgId,
      req.body
    );

    res.status(201).json({
      status: "success",
      data: { type: newType },
    });
  } catch (error) {
    next(error);
  }
};
// Add this below createRequestType

export const toggleTypeStatus = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id } = req.params;
    
    const newStatus = await RequestService.toggleRequestTypeStatus(orgId, id);
    res.status(200).json({ status: 'success', data: { is_active: newStatus } });
  } catch (error) {
    next(error);
  }
};

// Add this below toggleTypeStatus

export const updateTypeRoutings = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id } = req.params;
    const { steps } = req.body;
    
    await RequestService.updateTypeRoutings(orgId, id, steps);
    res.status(200).json({ status: 'success', message: 'Workflow updated successfully' });
  } catch (error) {
    next(error);
  }
};


// Alias for now
export const getGlobalWorkflows = getRequestTypes;
export const createWorkflow = createRequestType;

// ==========================================
// REQUESTS
// ==========================================

export const submitRequest = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;

    const employee = await prisma.employee.findUnique({
      where: {
        user_id: req.user.id,
      },
    });

    if (!employee) {
      return res.status(404).json({
        status: "error",
        message: "Employee profile not found",
      });
    }

    const request = await RequestService.createRequest(
      req.body,
      employee.id,
      orgId
    );

    res.status(201).json({
      status: "success",
      data: { request },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyRequests = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;

    const employee = await prisma.employee.findUnique({
      where: {
        user_id: req.user.id,
      },
    });

    if (!employee) {
      return res.status(404).json({
        status: "error",
        message: "Employee profile not found",
      });
    }

    const requests = await RequestService.getEmployeeRequests(
      employee.id,
      orgId
    );

    res.status(200).json({
      status: "success",
      results: requests.length,
      data: { requests },
    });
  } catch (error) {
    next(error);
  }
};

export const getAllOrgRequests = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    let deptId = null;

    // If the user is a Dept Admin, lock the query to their department
    if (req.user.role === 'DEPT_ADMIN') {
      const employee = await prisma.employee.findUnique({
        where: { user_id: req.user.id },
        select: { department_id: true }
      });
      
      if (!employee || !employee.department_id) {
        return res.status(403).json({ 
          status: 'error', 
          message: 'You are not assigned to a department.' 
        });
      }
      deptId = employee.department_id;
    }

    const requests = await RequestService.getOrgRequests(orgId, deptId);

    res.status(200).json({
      status: "success",
      results: requests.length,
      data: { requests },
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// APPROVER INBOX
// ==========================================

export const getApproverInbox = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;

    const employee = await prisma.employee.findUnique({
      where: {
        user_id: req.user.id,
      },
    });

    if (!employee) {
      return res.status(404).json({
        status: "error",
        message: "Employee profile not found",
      });
    }

    const pendingTasks =
      await RequestService.getPendingApprovalsForUser(
        employee.id,
        orgId
      );

    res.status(200).json({
      status: "success",
      results: pendingTasks.length,
      data: {
        inbox: pendingTasks,
      },
    });
  } catch (error) {
    next(error);
  }
};
// Add this below getApproverInbox

export const getApproverHistory = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const employee = await prisma.employee.findUnique({ where: { user_id: req.user.id } });

    if (!employee) return res.status(404).json({ status: 'error', message: 'Employee profile not found' });

    const history = await RequestService.getApproverHistory(employee.id, orgId);

    res.status(200).json({ status: 'success', results: history.length, data: { history } });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// APPROVE / REJECT REQUEST
// ==========================================

// Replace your existing updateStatus function

export const updateStatus = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id } = req.params;
    // NEW: Extract forwardRoleCode from body
    const { action, comments, forwardRoleCode } = req.body; 

    if (!action) {
      return res.status(400).json({ status: "error", message: "Please provide an action (APPROVED, REJECTED, FORWARDED)." });
    }

    const employee = await prisma.employee.findUnique({ where: { user_id: req.user.id } });

    if (!employee) {
      return res.status(404).json({ status: "error", message: "Employee profile not found" });
    }

    // Pass forwardRoleCode down to the service
    const updatedRequest = await RequestService.processApproval(
      id, orgId, action, comments, employee.id, req.user.id, forwardRoleCode || 'AUTO'
    );

    res.status(200).json({ status: "success", data: { request: updatedRequest } });
  } catch (error) {
    next(error);
  }
};