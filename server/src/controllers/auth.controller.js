const { User } = require('../models/User');
const AppError = require('../utils/AppError');
const { hashPassword, verifyPassword, signToken } = require('../services/auth.service');

async function register(req, res) {
  const { name, email, password, role } = req.body;
  const passwordHash = await hashPassword(password);
  const user = await User.create({ name, email, passwordHash, role });
  res.status(201).json({ user, token: signToken(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await verifyPassword(password, user.passwordHash));
  if (!ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  res.json({ user, token: signToken(user) });
}

async function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };