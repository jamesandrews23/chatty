// Set up environment variables FIRST before any imports
process.env.JWT_SECRET = 'test-secret-key-for-socket-auth';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key';
process.env.JWT_ACCESS_EXPIRY = '15m';
process.env.JWT_REFRESH_EXPIRY = '7d';
process.env.DB_PASSWORD = 'postgres';
process.env.NODE_ENV = 'test';

import { io as ioClient } from 'socket.io-client';
import User from '../../src/models/User.js';
import AuthService from '../../src/services/AuthService.js';
import sequelize from '../../src/config/database.js';

// Import server after environment is set up
const { io, httpServer } = await import('../../src/server.js');

describe('Socket.IO typing indicators', () => {
  let serverPort;
  let user1, user2;
  let user1Token, user2Token;
  let user1Socket, user2Socket;

  beforeAll(async () => {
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
    await sequelize.close();
    io.close();
    httpServer.close();
  });

  beforeEach(async () => {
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

    // Generate tokens
    const user1Tokens = AuthService.generateTokens(user1.id);
    const user2Tokens = AuthService.generateTokens(user2.id);
    user1Token = user1Tokens.accessToken;
    user2Token = user2Tokens.accessToken;
  });

  afterEach(async () => {
    // Disconnect sockets
    if (user1Socket?.connected) {
      user1Socket.disconnect();
    }
    if (user2Socket?.connected) {
      user2Socket.disconnect();
    }

    // Clean up database
    await User.destroy({ where: {} });
  });

  const connectSocket = (token) => {
    return new Promise((resolve, reject) => {
      const socket = ioClient(`http://localhost:${serverPort}`, {
        auth: { token },
        transports: ['websocket']
      });

      socket.on('authenticated', () => resolve(socket));
      socket.on('connect_error', (error) => reject(error));
      
      setTimeout(() => reject(new Error('Connection timeout')), 5000);
    });
  };

  test('should emit typing_indicator when user starts typing', async () => {
    // Connect both users
    user1Socket = await connectSocket(user1Token);
    user2Socket = await connectSocket(user2Token);

    // Set up user2 to receive typing indicator
    const typingPromise = new Promise((resolve) => {
      user2Socket.on('typing_indicator', (data) => resolve(data));
    });

    // User1 starts typing
    user1Socket.emit('typing_start', { recipientId: user2.id });

    // Wait for typing indicator
    const typingIndicator = await typingPromise;

    // Verify typing indicator
    expect(typingIndicator.userId).toBe(user1.id);
    expect(typingIndicator.isTyping).toBe(true);
  });

  test('should emit typing_indicator when user stops typing', async () => {
    // Connect both users
    user1Socket = await connectSocket(user1Token);
    user2Socket = await connectSocket(user2Token);

    // Set up user2 to receive typing indicator
    const typingPromise = new Promise((resolve) => {
      user2Socket.on('typing_indicator', (data) => resolve(data));
    });

    // User1 stops typing
    user1Socket.emit('typing_stop', { recipientId: user2.id });

    // Wait for typing indicator
    const typingIndicator = await typingPromise;

    // Verify typing indicator
    expect(typingIndicator.userId).toBe(user1.id);
    expect(typingIndicator.isTyping).toBe(false);
  });

  test('should handle typing_start and typing_stop sequence', async () => {
    // Connect both users
    user1Socket = await connectSocket(user1Token);
    user2Socket = await connectSocket(user2Token);

    const typingIndicators = [];

    // Set up user2 to receive typing indicators
    user2Socket.on('typing_indicator', (data) => {
      typingIndicators.push(data);
    });

    // User1 starts typing
    user1Socket.emit('typing_start', { recipientId: user2.id });

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 100));

    // User1 stops typing
    user1Socket.emit('typing_stop', { recipientId: user2.id });

    // Wait for both indicators
    await new Promise(resolve => setTimeout(resolve, 100));

    // Verify we received both indicators
    expect(typingIndicators.length).toBe(2);
    expect(typingIndicators[0]).toEqual({
      userId: user1.id,
      isTyping: true
    });
    expect(typingIndicators[1]).toEqual({
      userId: user1.id,
      isTyping: false
    });
  });

  test('should not send typing indicator when recipient is offline', async () => {
    // Only connect user1
    user1Socket = await connectSocket(user1Token);

    // Set up error handler
    const errorPromise = new Promise((resolve) => {
      user1Socket.on('error', (data) => resolve(data));
      setTimeout(() => resolve(null), 500);
    });

    // User1 starts typing to offline user2
    user1Socket.emit('typing_start', { recipientId: user2.id });

    // Should not receive error (just silently not send)
    const error = await errorPromise;
    expect(error).toBeNull();
  });

  test('should return error for missing recipient ID in typing_start', async () => {
    user1Socket = await connectSocket(user1Token);

    const errorPromise = new Promise((resolve) => {
      user1Socket.on('error', (data) => resolve(data));
    });

    // Send typing_start without recipient ID
    user1Socket.emit('typing_start', {});

    const error = await errorPromise;
    expect(error.error).toBe('Recipient ID is required');
  });

  test('should return error for missing recipient ID in typing_stop', async () => {
    user1Socket = await connectSocket(user1Token);

    const errorPromise = new Promise((resolve) => {
      user1Socket.on('error', (data) => resolve(data));
    });

    // Send typing_stop without recipient ID
    user1Socket.emit('typing_stop', {});

    const error = await errorPromise;
    expect(error.error).toBe('Recipient ID is required');
  });

  test('should send typing indicator to multiple connections of same recipient', async () => {
    // Connect user1
    user1Socket = await connectSocket(user1Token);

    // Connect user2 with two different sockets (simulating multiple devices)
    user2Socket = await connectSocket(user2Token);
    const user2Socket2 = await connectSocket(user2Token);

    const typingIndicators1 = [];
    const typingIndicators2 = [];

    // Set up both user2 sockets to receive typing indicators
    user2Socket.on('typing_indicator', (data) => {
      typingIndicators1.push(data);
    });

    user2Socket2.on('typing_indicator', (data) => {
      typingIndicators2.push(data);
    });

    // User1 starts typing
    user1Socket.emit('typing_start', { recipientId: user2.id });

    // Wait for indicators
    await new Promise(resolve => setTimeout(resolve, 100));

    // Verify both sockets received the indicator
    expect(typingIndicators1.length).toBe(1);
    expect(typingIndicators2.length).toBe(1);
    expect(typingIndicators1[0]).toEqual({
      userId: user1.id,
      isTyping: true
    });
    expect(typingIndicators2[0]).toEqual({
      userId: user1.id,
      isTyping: true
    });

    // Clean up second socket
    user2Socket2.disconnect();
  });

  test('should handle rapid typing_start and typing_stop events', async () => {
    // Connect both users
    user1Socket = await connectSocket(user1Token);
    user2Socket = await connectSocket(user2Token);

    const typingIndicators = [];

    // Set up user2 to receive typing indicators
    user2Socket.on('typing_indicator', (data) => {
      typingIndicators.push(data);
    });

    // Rapidly send typing events
    user1Socket.emit('typing_start', { recipientId: user2.id });
    user1Socket.emit('typing_stop', { recipientId: user2.id });
    user1Socket.emit('typing_start', { recipientId: user2.id });
    user1Socket.emit('typing_stop', { recipientId: user2.id });

    // Wait for all indicators
    await new Promise(resolve => setTimeout(resolve, 200));

    // Verify we received all indicators
    expect(typingIndicators.length).toBe(4);
    expect(typingIndicators[0].isTyping).toBe(true);
    expect(typingIndicators[1].isTyping).toBe(false);
    expect(typingIndicators[2].isTyping).toBe(true);
    expect(typingIndicators[3].isTyping).toBe(false);
  });
});
