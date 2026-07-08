import * as EmployeeService from './employee.service.js';

export const addEmployee = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    if (!orgId) {
      return res.status(403).json({ status: 'error', message: 'Super Admins cannot be employees. Log in as an Org User.' });
    }

    const employee = await EmployeeService.createEmployee(orgId, req.body);
    
    res.status(201).json({ status: 'success', data: { employee } });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ status: 'error', message: 'Email or Employee Code already exists.' });
    }
    next(error);
  }
};

export const updateEmployee = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id } = req.params;
    
    const employee = await EmployeeService.updateEmployee(orgId, id, req.body);
    res.status(200).json({ status: 'success', data: { employee } });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ status: 'error', message: 'A unique constraint failed (e.g. email or code).' });
    }
    next(error);
  }
};

export const getNextCode = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const code = await EmployeeService.generateNextEmployeeCode(orgId);
    res.status(200).json({ status: 'success', data: { code } });
  } catch (error) {
    next(error);
  }
};

export const getOrgEmployees = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    let deptId = null;

    if (req.user.role === 'DEPT_ADMIN') {
      const profile = await EmployeeService.getMyProfile(req.user.id);
      if (!profile.department_id) {
        return res.status(403).json({ status: 'error', message: 'You are not assigned to a department.' });
      }
      deptId = profile.department_id;
    }

    const employees = await EmployeeService.getEmployeesByOrg(orgId, deptId);
    
    res.status(200).json({ status: 'success', results: employees.length, data: { employees } });
  } catch (error) {
    next(error);
  }
};
export const getManagersList = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const managers = await EmployeeService.getEligibleManagers(orgId);
    
    res.status(200).json({ status: 'success', results: managers.length, data: { managers } });
  } catch (error) {
    next(error);
  }
};
// ... keep existing imports and functions ...

// NEW: Toggle Status Controller
export const toggleStatus = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id } = req.params; // This is the Employee ID
    
    const newStatus = await EmployeeService.toggleEmployeeStatus(orgId, id);
    res.status(200).json({ status: 'success', data: { is_active: newStatus } });
  } catch (error) {
    next(error);
  }
};

export const getMyProfile = async (req, res, next) => {
  try {
    const profile = await EmployeeService.getMyProfile(req.user.id);
    if (!profile) return res.status(404).json({ status: 'error', message: 'Profile not found' });
    res.status(200).json({ status: 'success', data: { profile } });
  } catch (error) {
    next(error);
  }
};



// NEW: Update Leave Balance Controller
export const updateLeaveBalance = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const { id, balanceId } = req.params;
    const { entitled_days } = req.body;

    if (entitled_days === undefined || entitled_days === null) {
      return res.status(400).json({ status: 'error', message: 'entitled_days is required' });
    }

    const updatedBalance = await EmployeeService.updateLeaveBalance(
      orgId, 
      id, 
      balanceId, 
      parseFloat(entitled_days)
    );
    
    res.status(200).json({ status: 'success', data: { leave_balance: updatedBalance } });
  } catch (error) {
    next(error);
  }
};

// NEW: Update My Profile Controller
export const updateMyProfile = async (req, res, next) => {
  try {
    const updatedUser = await EmployeeService.updateMyProfile(req.user.id, req.body);
    res.status(200).json({ status: 'success', data: { user: updatedUser } });
  } catch (error) {
    next(error);
  }
};