import * as OrgService from './org.service.js';

export const getAllOrganizations = async (req, res, next) => {
  try {
    const organizations = await OrgService.getAllOrgs();
    res.status(200).json({ status: 'success', results: organizations.length, data: { organizations } });
  } catch (error) {
    next(error);
  }
};

export const createOrganizationWithAdmin = async (req, res, next) => {
  try {
    // Calling the service logic we just wrote
    const newOrg = await OrgService.createOrgWithAdmin(req.body, req.user.id);
    res.status(201).json({ status: 'success', data: { organization: newOrg } });
  } catch (error) {
    next(error);
  }
};

// NEW: Endpoint for the Org Admins Page
export const getAllOrgAdmins = async (req, res, next) => {
  try {
    const admins = await OrgService.getOrgAdmins();
    res.status(200).json({ status: 'success', results: admins.length, data: { admins } });
  } catch (error) {
    next(error);
  }
};