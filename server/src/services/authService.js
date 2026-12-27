import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';

const publicUser = (user) => ({
  _id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role
});

export async function signup({ email, password, name }) {
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'Enter a valid email address');
  }
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) {
    throw new ApiError(400, 'Name is required and must be at most 80 characters');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new ApiError(400, 'Password must be between 8 and 128 characters');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) throw new ApiError(409, 'Email is already registered');
  const saltRounds = Math.min(14, Math.max(10, Number(process.env.BCRYPT_SALT_ROUNDS) || 12));
  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, saltRounds),
      role: 'fan'
    });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'Email is already registered');
    throw error;
  }
  return issueSession(user);
}

export async function login({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new ApiError(400, 'Email and password are required');
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Email or password is incorrect');
  }
  return issueSession(user);
}

function issueSession(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters');
  return {
    token: jwt.sign(
      { sub: user._id.toString(), role: user.role },
      secret,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    ),
    user: publicUser(user)
  };
}
