const User = require('../models/User');
const ApiError = require('../utils/ApiError');

const requireAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId).select('role is_active').lean();
    if (!user || !user.is_active) {
      throw new ApiError(401, 'User account is unavailable');
    }
    if (user.role !== 'admin') {
      throw new ApiError(403, 'Administrator access is required');
    }
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { requireAdmin };
