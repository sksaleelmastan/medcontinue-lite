const AppError = require('../utils/AppError');
const { verifyToken } = require('../services/auth.service');
const { User } = require('../models/User');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Missing or malformed Authorization header');
  }
  const payload = verifyToken(token);
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'User no longer exists');
  }
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this');
    }
    next();
  };
}

module.exports = { authenticate, requireRole };