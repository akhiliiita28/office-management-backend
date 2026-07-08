import * as DepartmentService from './department.service.js';

export const addDepartment = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const department = await DepartmentService.createDepartment(orgId, req.body);
    res.status(201).json({ status: 'success', data: { department } });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ status: 'error', message: 'A department with this name already exists.' });
    }
    next(error);
  }
};

export const getDepartments = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const departments = await DepartmentService.getOrgDepartments(orgId);
    res.status(200).json({ status: 'success', results: departments.length, data: { departments } });
  } catch (error) {
    next(error);
  }
};

// NEW: Update Controller
export const updateDepartment = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id } = req.params;
    
    const department = await DepartmentService.updateDepartment(orgId, id, req.body);
    res.status(200).json({ status: 'success', data: { department } });
  } catch (error) {
    next(error);
  }
};