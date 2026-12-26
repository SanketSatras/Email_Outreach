import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { UnauthorizedError } from './errorHandler.js';

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies?.token) {
    // Optional: read from cookie
    token = req.cookies.token;
  }

  if (!token) {
    return next(new UnauthorizedError('Please log in to access this resource.'));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret-jwt-key');
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return next(new UnauthorizedError('User no longer exists.'));
    }

    req.user = user;
    next();
  } catch (error) {
    return next(new UnauthorizedError('Invalid or expired authentication token.'));
  }
};
