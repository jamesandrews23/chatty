import passport from 'passport';
import AuthService from '../services/AuthService.js';

/**
 * Middleware to authenticate JWT token
 * Uses passport JWT strategy
 */
export const authenticateJWT = passport.authenticate('jwt', { session: false });

/**
 * Middleware to extract and verify JWT token manually
 * Useful for optional authentication or custom error handling
 */
export const verifyToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const decoded = AuthService.verifyAccessToken(token);
    
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

/**
 * Optional authentication middleware
 * Attaches user if token is valid, but doesn't reject if missing
 */
export const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = AuthService.verifyAccessToken(token);
      req.userId = decoded.userId;
    }
    
    next();
  } catch (error) {
    // Token invalid, but continue without user
    next();
  }
};
