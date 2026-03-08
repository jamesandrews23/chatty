import db from '../models/index.js';
import { Op } from 'sequelize';

const { Message, User } = db;

class MessageService {
  /**
   * Validate message content
   * @param {string} content - Message content to validate
   * @returns {Object} - { valid: boolean, error: string }
   */
  validateMessageContent(content) {
    if (!content || typeof content !== 'string') {
      return { valid: false, error: 'Message content is required' };
    }

    const trimmedContent = content.trim();
    
    if (trimmedContent.length === 0) {
      return { valid: false, error: 'Message content cannot be empty' };
    }

    if (trimmedContent.length > 5000) {
      return { valid: false, error: 'Message content must not exceed 5000 characters' };
    }

    return { valid: true, error: null };
  }

  /**
   * Sanitize message content
   * @param {string} content - Message content to sanitize
   * @returns {string} - Sanitized content
   */
  sanitizeContent(content) {
    // Remove any potential XSS vectors while preserving basic formatting
    return content
      .trim()
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  /**
   * Create a new message with transaction support and retry logic
   * @param {string} senderId - UUID of the sender
   * @param {string} recipientId - UUID of the recipient
   * @param {string} content - Message content
   * @returns {Promise<Object>} - Created message object
   */
  async createMessage(senderId, recipientId, content) {
    const maxRetries = 3;
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const transaction = await db.sequelize.transaction();
      
      try {
        // Validate content
        const validation = this.validateMessageContent(content);
        if (!validation.valid) {
          throw new Error(validation.error);
        }

        // Sanitize content
        const sanitizedContent = this.sanitizeContent(content);

        // Verify sender and recipient exist
        const [sender, recipient] = await Promise.all([
          User.findByPk(senderId, { transaction }),
          User.findByPk(recipientId, { transaction })
        ]);

        if (!sender) {
          throw new Error('Sender user not found');
        }

        if (!recipient) {
          throw new Error('Recipient user not found');
        }

        if (senderId === recipientId) {
          throw new Error('Cannot send message to yourself');
        }

        // Create message
        const message = await Message.create({
          senderId,
          recipientId,
          content: sanitizedContent
        }, { transaction });

        await transaction.commit();
        return message;
      } catch (error) {
        await transaction.rollback();
        lastError = error;

        // Don't retry validation errors
        if (error.message.includes('not found') || 
            error.message.includes('validation') ||
            error.message.includes('yourself') ||
            error.message.includes('content')) {
          throw error;
        }

        // Retry connection errors with exponential backoff
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt - 1) * 1000; // 1s, 2s, 4s
          console.log(`Message creation attempt ${attempt} failed, retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // All retries exhausted
    throw new Error(`Failed to create message after ${maxRetries} attempts: ${lastError.message}`);
  }

  /**
   * Get conversation between two users with pagination and error handling
   * @param {string} userId1 - UUID of first user
   * @param {string} userId2 - UUID of second user
   * @param {number} page - Page number (default: 1)
   * @param {number} limit - Messages per page (default: 50)
   * @returns {Promise<Object>} - { messages: Array, pagination: Object }
   */
  async getConversation(userId1, userId2, page = 1, limit = 50) {
    const maxRetries = 3;
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Validate inputs
        if (!userId1 || !userId2) {
          throw new Error('Both user IDs are required');
        }

        if (userId1 === userId2) {
          throw new Error('Cannot retrieve conversation with yourself');
        }

        // Ensure page and limit are positive integers
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || 50), 100); // Cap at 100

        const offset = (pageNum - 1) * limitNum;

        // Query messages between the two users
        const { count, rows: messages } = await Message.findAndCountAll({
          where: {
            [Op.or]: [
              { senderId: userId1, recipientId: userId2 },
              { senderId: userId2, recipientId: userId1 }
            ]
          },
          order: [['createdAt', 'ASC']], // Chronological order
          limit: limitNum,
          offset: offset,
          include: [
            {
              model: User,
              as: 'sender',
              attributes: ['id', 'displayName', 'email']
            },
            {
              model: User,
              as: 'recipient',
              attributes: ['id', 'displayName', 'email']
            }
          ]
        });

        const totalPages = Math.ceil(count / limitNum);

        return {
          messages,
          pagination: {
            currentPage: pageNum,
            totalPages,
            totalMessages: count,
            messagesPerPage: limitNum,
            hasNextPage: pageNum < totalPages,
            hasPreviousPage: pageNum > 1
          }
        };
      } catch (error) {
        lastError = error;

        // Don't retry validation errors
        if (error.message.includes('required') || error.message.includes('yourself')) {
          throw error;
        }

        // Retry connection errors with exponential backoff
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt - 1) * 1000; // 1s, 2s, 4s
          console.log(`Conversation retrieval attempt ${attempt} failed, retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // All retries exhausted
    throw new Error(`Failed to retrieve conversation after ${maxRetries} attempts: ${lastError.message}`);
  }

  /**
   * Get recent conversations for a user
   * @param {string} userId - UUID of the user
   * @returns {Promise<Array>} - Array of recent conversation partners
   */
  async getRecentConversations(userId) {
    if (!userId) {
      throw new Error('User ID is required');
    }

    // Get all messages where user is sender or recipient
    const messages = await Message.findAll({
      where: {
        [Op.or]: [
          { senderId: userId },
          { recipientId: userId }
        ]
      },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'displayName', 'email']
        },
        {
          model: User,
          as: 'recipient',
          attributes: ['id', 'displayName', 'email']
        }
      ]
    });

    // Extract unique conversation partners
    const conversationMap = new Map();
    
    for (const message of messages) {
      const partnerId = message.senderId === userId ? message.recipientId : message.senderId;
      
      if (!conversationMap.has(partnerId)) {
        const partner = message.senderId === userId ? message.recipient : message.sender;
        conversationMap.set(partnerId, {
          user: partner,
          lastMessage: message,
          lastMessageAt: message.createdAt
        });
      }
    }

    return Array.from(conversationMap.values());
  }
}

export default new MessageService();
