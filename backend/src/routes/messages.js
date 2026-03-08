import express from 'express';
import MessageService from '../services/MessageService.js';
import { verifyToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

/**
 * GET /api/messages/:userId
 * Get conversation history between current user and specified user
 * Requires JWT authentication
 */
router.get('/:userId', verifyToken, asyncHandler(async (req, res) => {
  const currentUserId = req.userId; // From JWT token
  const { userId } = req.params;
  const { page = 1, limit = 50 } = req.query;

  // Validate userId parameter
  if (!userId) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  // Get conversation history
  const result = await MessageService.getConversation(
    currentUserId,
    userId,
    page,
    limit
  );

  res.json(result);
}));

export default router;
