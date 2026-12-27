import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function authenticate(request, _response, next) {
  let claims;
  try {
    const header = request.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return next(Object.assign(new Error('Authentication required'), { status: 401 }));
    }
    claims = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    next(Object.assign(new Error('Invalid authentication token'), { status: 401 }));
    return;
  }
  try {
    const user = await User.findById(claims.sub).select('_id name email role');
    if (!user) return next(Object.assign(new Error('Invalid authentication token'), { status: 401 }));
    request.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(role) {
  return (request, _response, next) => {
    if (request.user?.role !== role) {
      return next(Object.assign(new Error('Insufficient permissions'), { status: 403 }));
    }
    next();
  };
}
