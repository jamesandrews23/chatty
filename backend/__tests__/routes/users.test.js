import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import userRoutes from '../../src/routes/users.js';
import { onlineUsers } from '../../src/routes/users.js';
import db from '../../src/models/index.js';
import AuthService from '../../src/services/AuthService.js';

const { User, Message, RefreshToken, sequelize } = db;

// Set environment variables for testing
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

// Create a test app
const app = express();
app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use('/api/users', userRoutes);

/**
 * Integration tests for User Routes
 * These tests verify the endpoints work correctly with a real database
 */
describe('User Routes - Integration Tests', () => {
  let testUser1, testUser2, testUser3;
  let token1, token2;

  beforeAll(async () => {
    // Sync database
    await sequelize.sync({ force: true });
  });

  afterAll(async () => {
    // Clean up
    await sequelize.close();
  });

  beforeEach(async () => {
    // Clear database - delete in order to respect foreign key constraints
    await Message.destroy({ where: {}, force: true });
    await RefreshToken.destroy({ where: {}, force: true });
    await User.destroy({ where: {}, force: true });
    
    // Clear online users map
    onlineUsers.clear();

    // Create test users
    testUser1 = await AuthService.register('user1@test.com', 'password123', 'User One');
    testUser2 = await AuthService.register('user2@test.com', 'password123', 'User Two');
    testUser3 = await AuthService.register('user3@test.com', 'password123', 'User Three');

    // Generate tokens
    const tokens1 = AuthService.generateTokens(testUser1.id);
    const tokens2 = AuthService.generateTokens(testUser2.id);
    token1 = tokens1.accessToken;
    token2 = tokens2.accessToken;
  });

  describe('GET /api/users', () => {
    it('should return list of all users except current user', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(response.body.users).toBeDefined();
      expect(Array.isArray(response.body.users)).toBe(true);
      expect(response.body.users.length).toBe(2); // testUser2 and testUser3

      // Verify current user is not in the list
      const userIds = response.body.users.map(u => u.id);
      expect(userIds).not.toContain(testUser1.id);
      expect(userIds).toContain(testUser2.id);
      expect(userIds).toContain(testUser3.id);
    });

    it('should return users with correct attributes', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const user = response.body.users[0];
      expect(user).toHaveProperty('id');
      expect(user).toHaveProperty('displayName');
      expect(user).toHaveProperty('email');
      expect(user).toHaveProperty('authProvider');

      // Verify sensitive data is not exposed
      expect(user).not.toHaveProperty('passwordHash');
      expect(user).not.toHaveProperty('oauthId');
    });

    it('should return users ordered by display name', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const displayNames = response.body.users.map(u => u.displayName);
      const sortedNames = [...displayNames].sort();
      expect(displayNames).toEqual(sortedNames);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/users')
        .expect(401);
    });

    it('should reject invalid token', async () => {
      await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should work for different authenticated users', async () => {
      // Request from user1
      const response1 = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Request from user2
      const response2 = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      // Both should get 2 users, but different sets
      expect(response1.body.users.length).toBe(2);
      expect(response2.body.users.length).toBe(2);

      // User1 should not see themselves
      const userIds1 = response1.body.users.map(u => u.id);
      expect(userIds1).not.toContain(testUser1.id);

      // User2 should not see themselves
      const userIds2 = response2.body.users.map(u => u.id);
      expect(userIds2).not.toContain(testUser2.id);
    });
  });

  describe('GET /api/users/online', () => {
    it('should return empty list when no users are online', async () => {
      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(response.body.users).toBeDefined();
      expect(Array.isArray(response.body.users)).toBe(true);
      expect(response.body.users.length).toBe(0);
    });

    it('should return online users from onlineUsers map', async () => {
      // Simulate users being online by adding to onlineUsers map
      onlineUsers.set('socket-1', testUser2.id);
      onlineUsers.set('socket-2', testUser3.id);

      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(response.body.users.length).toBe(2);
      
      const userIds = response.body.users.map(u => u.id);
      expect(userIds).toContain(testUser2.id);
      expect(userIds).toContain(testUser3.id);
      expect(userIds).not.toContain(testUser1.id);
    });

    it('should exclude current user even if they are online', async () => {
      // Add all users to online map
      onlineUsers.set('socket-1', testUser1.id);
      onlineUsers.set('socket-2', testUser2.id);
      onlineUsers.set('socket-3', testUser3.id);

      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Should only return 2 users (not including current user)
      expect(response.body.users.length).toBe(2);
      
      const userIds = response.body.users.map(u => u.id);
      expect(userIds).not.toContain(testUser1.id);
    });

    it('should handle duplicate user IDs in onlineUsers map', async () => {
      // Same user with multiple socket connections
      onlineUsers.set('socket-1', testUser2.id);
      onlineUsers.set('socket-2', testUser2.id);
      onlineUsers.set('socket-3', testUser3.id);

      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Should return 2 unique users
      expect(response.body.users.length).toBe(2);
      
      const userIds = response.body.users.map(u => u.id);
      expect(userIds).toContain(testUser2.id);
      expect(userIds).toContain(testUser3.id);
    });

    it('should return users with correct attributes', async () => {
      onlineUsers.set('socket-1', testUser2.id);

      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const user = response.body.users[0];
      expect(user).toHaveProperty('id');
      expect(user).toHaveProperty('displayName');
      expect(user).toHaveProperty('email');
      expect(user).toHaveProperty('authProvider');

      // Verify sensitive data is not exposed
      expect(user).not.toHaveProperty('passwordHash');
      expect(user).not.toHaveProperty('oauthId');
    });

    it('should return users ordered by display name', async () => {
      onlineUsers.set('socket-1', testUser3.id);
      onlineUsers.set('socket-2', testUser2.id);

      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const displayNames = response.body.users.map(u => u.displayName);
      const sortedNames = [...displayNames].sort();
      expect(displayNames).toEqual(sortedNames);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/users/online')
        .expect(401);
    });

    it('should reject invalid token', async () => {
      await request(app)
        .get('/api/users/online')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should update dynamically as users connect/disconnect', async () => {
      // Initially no users online
      let response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);
      expect(response.body.users.length).toBe(0);

      // User2 comes online
      onlineUsers.set('socket-1', testUser2.id);
      response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);
      expect(response.body.users.length).toBe(1);

      // User3 comes online
      onlineUsers.set('socket-2', testUser3.id);
      response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);
      expect(response.body.users.length).toBe(2);

      // User2 disconnects
      onlineUsers.delete('socket-1');
      response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);
      expect(response.body.users.length).toBe(1);
      expect(response.body.users[0].id).toBe(testUser3.id);
    });
  });

  describe('GET /api/users/me - OAuth Support', () => {
    it('should return current user information', async () => {
      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(response.body.user).toBeDefined();
      expect(response.body.user.id).toBe(testUser1.id);
      expect(response.body.user.email).toBe(testUser1.email);
      expect(response.body.user.displayName).toBe(testUser1.displayName);
    });

    it('should return user with correct attributes', async () => {
      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const user = response.body.user;
      expect(user).toHaveProperty('id');
      expect(user).toHaveProperty('displayName');
      expect(user).toHaveProperty('email');
      expect(user).toHaveProperty('authProvider');

      // Verify sensitive data is not exposed
      expect(user).not.toHaveProperty('passwordHash');
      expect(user).not.toHaveProperty('oauthId');
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/users/me')
        .expect(401);
    });

    it('should reject invalid token', async () => {
      await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should return different user data for different tokens', async () => {
      // Request from user1
      const response1 = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Request from user2
      const response2 = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      expect(response1.body.user.id).toBe(testUser1.id);
      expect(response2.body.user.id).toBe(testUser2.id);
      expect(response1.body.user.id).not.toBe(response2.body.user.id);
    });

    it('should return 404 if user no longer exists', async () => {
      // Delete the user
      await User.destroy({ where: { id: testUser1.id } });

      await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token1}`)
        .expect(404);
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy Requirement 6.1: Display list of available users', async () => {
      // Requirement 6.1: THE Chat_Interface SHALL display a list of available Users to chat with
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Verify we get a list of users
      expect(response.body.users).toBeDefined();
      expect(Array.isArray(response.body.users)).toBe(true);
      expect(response.body.users.length).toBeGreaterThan(0);

      // Verify users have necessary information for chat
      response.body.users.forEach(user => {
        expect(user.id).toBeDefined();
        expect(user.displayName).toBeDefined();
      });
    });

    it('should satisfy Requirement 6.5: Indicate when users are online', async () => {
      // Requirement 6.5: THE Chat_Interface SHALL indicate when other Users are online
      
      // Mark some users as online
      onlineUsers.set('socket-1', testUser2.id);
      
      const response = await request(app)
        .get('/api/users/online')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Verify we get only online users
      expect(response.body.users).toBeDefined();
      expect(Array.isArray(response.body.users)).toBe(true);
      expect(response.body.users.length).toBe(1);
      expect(response.body.users[0].id).toBe(testUser2.id);

      // Verify offline users are not included
      const userIds = response.body.users.map(u => u.id);
      expect(userIds).not.toContain(testUser3.id);
    });
  });
});
