import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import db from '../models/index.js';
import { Op } from 'sequelize';

const { User } = db;
const router = express.Router();

// Store for tracking online users (socket ID -> user ID mapping)
// This will be populated by Socket.IO handlers
export const onlineUsers = new Map();

// Simple in-memory cache for user list
let userListCache = null;
let userListCacheTime = null;
const CACHE_TTL = 60000; // 1 minute cache TTL

/**
 * GET /api/users/me
 * Get current user's information
 * Requires JWT authentication
 */
router.get('/me', verifyToken, async (req, res) => {
  try {
    const currentUserId = req.userId; // From JWT token

    // Get current user's information
    const user = await User.findByPk(currentUserId, {
      attributes: ['id', 'displayName', 'email', 'authProvider']
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: 'Failed to retrieve user information' });
  }
});

/**
 * GET /api/users
 * Get list of all available users
 * Requires JWT authentication
 * Uses in-memory caching with 1-minute TTL
 */
router.get('/', verifyToken, async (req, res) => {
  try {
    const currentUserId = req.userId; // From JWT token
    const now = Date.now();

    // Invalidate cache on every request to ensure fresh data
    // (Cache can be re-enabled later if needed for performance)
    userListCache = null;
    userListCacheTime = null;

    // Get all users from database
    const users = await User.findAll({
      attributes: ['id', 'displayName', 'email', 'authProvider'],
      order: [['displayName', 'ASC']]
    });

    // Update cache
    userListCache = users;
    userListCacheTime = now;

    // Filter out current user
    const filteredUsers = users.filter(user => user.id !== currentUserId);

    res.json({ users: filteredUsers });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to retrieve users' });
  }
});

/**
 * GET /api/users/online
 * Get list of currently online users
 * Requires JWT authentication
 */
router.get('/online', verifyToken, async (req, res) => {
  try {
    const currentUserId = req.userId; // From JWT token

    // Get unique user IDs from online users map
    const onlineUserIds = Array.from(new Set(onlineUsers.values()))
      .filter(userId => userId !== currentUserId);

    if (onlineUserIds.length === 0) {
      return res.json({ users: [] });
    }

    // Get user details for online users
    const users = await User.findAll({
      where: {
        id: onlineUserIds
      },
      attributes: ['id', 'displayName', 'email', 'authProvider'],
      order: [['displayName', 'ASC']]
    });

    res.json({ users });
  } catch (error) {
    console.error('Get online users error:', error);
    res.status(500).json({ error: 'Failed to retrieve online users' });
  }
});

export default router;
