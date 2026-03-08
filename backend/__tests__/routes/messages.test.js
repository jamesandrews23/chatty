import { describe, it, expect, beforeAll, beforeEach, afterAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import messageRoutes from '../../src/routes/messages.js';
import db from '../../src/models/index.js';
import AuthService from '../../src/services/AuthService.js';

const { User, Message, sequelize } = db;

// Create a test app
const app = express();
app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use('/api/messages', messageRoutes);

/**
 * Integration tests for Message Routes
 * 
 * PREREQUISITES:
 * - PostgreSQL database must be running
 * - Database credentials must be configured in .env file
 * - Run migrations before running these tests
 * 
 * To run these tests:
 * 1. Ensure PostgreSQL is running
 * 2. Create a .env file with valid DB_PASSWORD
 * 3. Run: npm test -- messages.test.js
 */
describe('Message Routes - Integration Tests', () => {
  let user1, user2, accessToken1;

  beforeAll(async () => {
    await sequelize.sync({ force: true });
  });

  beforeEach(async () => {
    // Clean up database
    await Message.destroy({ where: {} });
    await User.destroy({ where: {} });

    // Create test users
    user1 = await User.create({
      email: 'user1@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'User One',
      authProvider: 'local'
    });

    user2 = await User.create({
      email: 'user2@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'User Two',
      authProvider: 'local'
    });

    // Generate access token for user1
    const tokens = AuthService.generateTokens(user1.id);
    accessToken1 = tokens.accessToken;
  });

  afterAll(async () => {
    await sequelize.close();
  });

  describe('GET /api/messages/:userId', () => {
    it('should return conversation history between two users', async () => {
      // Create some messages
      await Message.create({
        senderId: user1.id,
        recipientId: user2.id,
        content: 'Hello from user1'
      });

      await Message.create({
        senderId: user2.id,
        recipientId: user1.id,
        content: 'Hello from user2'
      });

      await Message.create({
        senderId: user1.id,
        recipientId: user2.id,
        content: 'How are you?'
      });

      const response = await request(app)
        .get(`/api/messages/${user2.id}`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(200);

      expect(response.body).toHaveProperty('messages');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.messages).toHaveLength(3);
      expect(response.body.pagination.totalMessages).toBe(3);
    });

    it('should return messages in chronological order', async () => {
      // Create messages with slight delays to ensure different timestamps
      const msg1 = await Message.create({
        senderId: user1.id,
        recipientId: user2.id,
        content: 'First message'
      });

      await new Promise(resolve => setTimeout(resolve, 10));

      const msg2 = await Message.create({
        senderId: user2.id,
        recipientId: user1.id,
        content: 'Second message'
      });

      await new Promise(resolve => setTimeout(resolve, 10));

      const msg3 = await Message.create({
        senderId: user1.id,
        recipientId: user2.id,
        content: 'Third message'
      });

      const response = await request(app)
        .get(`/api/messages/${user2.id}`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(200);

      expect(response.body.messages).toHaveLength(3);
      expect(response.body.messages[0].content).toBe('First message');
      expect(response.body.messages[1].content).toBe('Second message');
      expect(response.body.messages[2].content).toBe('Third message');
    });

    it('should support pagination', async () => {
      // Create 5 messages
      for (let i = 1; i <= 5; i++) {
        await Message.create({
          senderId: user1.id,
          recipientId: user2.id,
          content: `Message ${i}`
        });
      }

      // Get first page with limit 2
      const response1 = await request(app)
        .get(`/api/messages/${user2.id}?page=1&limit=2`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(200);

      expect(response1.body.messages).toHaveLength(2);
      expect(response1.body.pagination.currentPage).toBe(1);
      expect(response1.body.pagination.totalPages).toBe(3);
      expect(response1.body.pagination.hasNextPage).toBe(true);

      // Get second page
      const response2 = await request(app)
        .get(`/api/messages/${user2.id}?page=2&limit=2`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(200);

      expect(response2.body.messages).toHaveLength(2);
      expect(response2.body.pagination.currentPage).toBe(2);
      expect(response2.body.pagination.hasPreviousPage).toBe(true);
    });

    it('should require authentication', async () => {
      await request(app)
        .get(`/api/messages/${user2.id}`)
        .expect(401);
    });

    it('should reject invalid token', async () => {
      await request(app)
        .get(`/api/messages/${user2.id}`)
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should return empty conversation for users with no messages', async () => {
      const response = await request(app)
        .get(`/api/messages/${user2.id}`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(200);

      expect(response.body.messages).toHaveLength(0);
      expect(response.body.pagination.totalMessages).toBe(0);
    });

    it('should return error when trying to get conversation with self', async () => {
      const response = await request(app)
        .get(`/api/messages/${user1.id}`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(400);

      expect(response.body.error).toContain('yourself');
    });

    it('should include sender and recipient information', async () => {
      await Message.create({
        senderId: user1.id,
        recipientId: user2.id,
        content: 'Test message'
      });

      const response = await request(app)
        .get(`/api/messages/${user2.id}`)
        .set('Authorization', `Bearer ${accessToken1}`)
        .expect(200);

      expect(response.body.messages[0]).toHaveProperty('sender');
      expect(response.body.messages[0]).toHaveProperty('recipient');
      expect(response.body.messages[0].sender.displayName).toBe('User One');
      expect(response.body.messages[0].recipient.displayName).toBe('User Two');
    });
  });
});
