import { describe, it, expect, beforeAll, afterAll, beforeEach, jest } from '@jest/globals';
import { io as ioClient } from 'socket.io-client';
import { io, httpServer, sessionActivity, SESSION_TIMEOUT, checkSessionTimeouts } from '../../src/server.js';
import sequelize from '../../src/config/database.js';
import User from '../../src/models/User.js';
import AuthService from '../../src/services/AuthService.js';

describe('Session Timeout', () => {
  let serverPort;
  let clientSocket;
  let testUser;
  let accessToken;

  beforeAll(async () => {
    // Sync database
    await sequelize.sync({ force: true });

    // Start server on random port
    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        serverPort = httpServer.address().port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    // Close server
    await new Promise((resolve) => {
      httpServer.close(resolve);
    });

    // Close database connection
    await sequelize.close();
  });

  beforeEach(async () => {
    // Clean up database
    await User.destroy({ where: {} });

    // Disconnect any existing client sockets
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }

    // Create test user
    testUser = await User.create({
      email: 'timeout@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'Timeout User',
      authProvider: 'local'
    });

    // Generate access token
    const tokens = AuthService.generateTokens(testUser.id);
    accessToken = tokens.accessToken;
  });

  it('should track last activity timestamp on connection', async () => {
    // Connect client
    clientSocket = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: accessToken }
    });

    await new Promise((resolve) => {
      clientSocket.on('authenticated', resolve);
    });

    // Check that session activity is tracked
    const socketId = clientSocket.id;
    expect(sessionActivity.has(socketId)).toBe(true);
    expect(sessionActivity.get(socketId)).toBeGreaterThan(Date.now() - 1000);
  });

  it('should update last activity timestamp on send_message', async () => {
    // Create recipient user
    const recipient = await User.create({
      email: 'recipient@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'Recipient User',
      authProvider: 'local'
    });

    // Connect client
    clientSocket = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: accessToken }
    });

    await new Promise((resolve) => {
      clientSocket.on('authenticated', resolve);
    });

    const socketId = clientSocket.id;
    const initialTimestamp = sessionActivity.get(socketId);

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 100));

    // Send a message
    await new Promise((resolve) => {
      clientSocket.emit('send_message', {
        recipientId: recipient.id,
        content: 'Test message'
      }, resolve);
    });

    // Check that timestamp was updated
    const updatedTimestamp = sessionActivity.get(socketId);
    expect(updatedTimestamp).toBeGreaterThan(initialTimestamp);
  });

  it('should update last activity timestamp on typing_start', async () => {
    // Create recipient user
    const recipient = await User.create({
      email: 'recipient@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'Recipient User',
      authProvider: 'local'
    });

    // Connect client
    clientSocket = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: accessToken }
    });

    await new Promise((resolve) => {
      clientSocket.on('authenticated', resolve);
    });

    const socketId = clientSocket.id;
    const initialTimestamp = sessionActivity.get(socketId);

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 100));

    // Send typing_start event
    clientSocket.emit('typing_start', { recipientId: recipient.id });

    // Wait for event to be processed
    await new Promise(resolve => setTimeout(resolve, 50));

    // Check that timestamp was updated
    const updatedTimestamp = sessionActivity.get(socketId);
    expect(updatedTimestamp).toBeGreaterThan(initialTimestamp);
  });

  it('should emit session_expired event and disconnect after 30 minutes of inactivity', async () => {
    // Connect client
    clientSocket = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: accessToken }
    });

    await new Promise((resolve) => {
      clientSocket.on('authenticated', resolve);
    });

    const socketId = clientSocket.id;

    // Set up listeners for session_expired and disconnect
    const sessionExpiredPromise = new Promise((resolve) => {
      clientSocket.on('session_expired', resolve);
    });

    const disconnectPromise = new Promise((resolve) => {
      clientSocket.on('disconnect', resolve);
    });

    // Manually set the last activity to 31 minutes ago
    sessionActivity.set(socketId, Date.now() - (31 * 60 * 1000));

    // Manually trigger session timeout check
    checkSessionTimeouts();

    // Wait for session_expired event with timeout
    const expiredEvent = await Promise.race([
      sessionExpiredPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout waiting for session_expired')), 2000))
    ]);

    expect(expiredEvent).toBeDefined();
    expect(expiredEvent.message).toContain('session has expired');

    // Wait for disconnect
    await disconnectPromise;

    // Verify socket is disconnected
    expect(clientSocket.connected).toBe(false);

    // Verify session activity was cleaned up
    expect(sessionActivity.has(socketId)).toBe(false);
  }, 10000); // Increase timeout to 10 seconds

  it('should clean up session activity on normal disconnect', async () => {
    // Connect client
    clientSocket = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: accessToken }
    });

    await new Promise((resolve) => {
      clientSocket.on('authenticated', resolve);
    });

    const socketId = clientSocket.id;
    expect(sessionActivity.has(socketId)).toBe(true);

    // Disconnect client
    clientSocket.disconnect();

    // Wait for disconnect to be processed
    await new Promise(resolve => setTimeout(resolve, 100));

    // Verify session activity was cleaned up
    expect(sessionActivity.has(socketId)).toBe(false);
  });
});
