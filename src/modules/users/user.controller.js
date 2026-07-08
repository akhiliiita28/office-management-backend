import * as UserService from './user.service.js';

export const getUsers = async (req, res, next) => {
  try {
    // Get page and limit from URL query (e.g., ?page=1&limit=10), default to 1 and 10
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const result = await UserService.getAllUsers(page, limit);

    res.status(200).json({
      status: 'success',
      data: result
    });
  } catch (error) {
    next(error);
  }
};