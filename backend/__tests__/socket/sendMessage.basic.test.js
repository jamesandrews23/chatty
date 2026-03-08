// Set up environment variables FIRST before any imports
process.env.JWT_SECRET = 'test-secret-key-for-socket-auth';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key';
process.env.JWT_ACCESS_EXPIRY = '15m';
process.env.JWT_REFRESH_EXPIRY = '7d';
process.env.DB_PASSWORD = 'postgres';
process.env.NODE_ENV = 'test';

import { io as ioClient } from 'socket.io-client';
import User from '../../src/models/User.js';
import Message from '../../src/models/Message.js';
import AuthService from '../../src/services/AuthService.js';
import sequelize from '../../src/config/database.js';

// Import server after environment is set up
const { io, httpServer } = await import('../../src/server.js');

describe('Socket.IO send_message event handler', () => {
  let serverPort;
  let sender, recipient;
  let senderToken, recipientToken;
  let senderSocket, recipientSocket;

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
    sender = await User.create({
      email: 'sender@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'Sender User',
      authProvider: 'local'
    });

    recipient = await User.create({
      email: 'recipient@test.com',
      passwordHash: await AuthService.hashPassword('password123'),
      displayName: 'Recipient User',
      authProvider: 'local'
    });

    // Generate tokens
    const senderTokens = AuthService.generateTokens(sender.id);
    const recipientTokens = AuthService.generateTokens(recipient.id);
    senderToken = senderTokens.accessToken;
    recipientToken = recipientTokens.accessToken;
  });

  afterEach(async () => {
    // Disconnect sockets
    if (senderSocket?.connected) {
      senderSocket.disconnect();
    }
    if (recipientSocket?.connected) {
      recipientSocket.disconnect();
    }

    // Clean up database
    await Message.destroy({ where: {} });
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

  test('should store message and deliver to online recipient', async () => {
    // Connect both users
    senderSocket = await connectSocket(senderToken);
    recipientSocket = await connectSocket(recipientToken);

    // Set up recipient to receive message
    const messagePromise = new Promise((resolve) => {
      recipientSocket.on('new_message', (data) => resolve(data));
    });

    // Send message from sender
    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: recipient.id,
        content: 'Hello, recipient!'
      }, (response) => resolve(response));
    });

    // Wait for both operations
    const [sendResponse, receivedMessage] = await Promise.all([sendPromise, messagePromise]);

    // Verify sender received success response
    expect(sendResponse.success).toBe(true);
    expect(sendResponse.message).toMatchObject({
      senderId: sender.id,
      recipientId: recipient.id,
      content: 'Hello, recipient!'
    });
    expect(sendResponse.message.id).toBeDefined();
    expect(sendResponse.message.createdAt).toBeDefined();

    // Verify recipient received message
    expect(receivedMessage).toMatchObject({
      senderId: sender.id,
      recipientId: recipient.id,
      content: 'Hello, recipient!'
    });
    expect(receivedMessage.id).toBeDefined();
    expect(receivedMessage.createdAt).toBeDefined();

    // Verify message was stored in database
    const storedMessage = await Message.findByPk(sendResponse.message.id);
    expect(storedMessage).toBeDefined();
    expect(storedMessage.senderId).toBe(sender.id);
    expect(storedMessage.recipientId).toBe(recipient.id);
    expect(storedMessage.content).toBe('Hello, recipient!');
  });

  test('should store message when recipient is offline', async () => {
    // Only connect sender
    senderSocket = await connectSocket(senderToken);

    // Send message to offline recipient
    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: recipient.id,
        content: 'Message to offline user'
      }, (response) => resolve(response));
    });

    const sendResponse = await sendPromise;

    // Verify sender received success response
    expect(sendResponse.success).toBe(true);
    expect(sendResponse.message).toMatchObject({
      senderId: sender.id,
      recipientId: recipient.id,
      content: 'Message to offline user'
    });

    // Verify message was stored in database
    const storedMessage = await Message.findByPk(sendResponse.message.id);
    expect(storedMessage).toBeDefined();
    expect(storedMessage.senderId).toBe(sender.id);
    expect(storedMessage.recipientId).toBe(recipient.id);
  });

  test('should return error for empty message content', async () => {
    senderSocket = await connectSocket(senderToken);

    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: recipient.id,
        content: ''
      }, (response) => resolve(response));
    });

    const response = await sendPromise;

    expect(response.success).toBe(false);
    expect(response.error).toBeDefined();
    expect(response.error).toContain('required');
  });

  test('should return error for missing recipient ID', async () => {
    senderSocket = await connectSocket(senderToken);

    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        content: 'Hello!'
      }, (response) => resolve(response));
    });

    const response = await sendPromise;

    expect(response.success).toBe(false);
    expect(response.error).toBe('Recipient ID is required');
  });

  test('should return error for invalid recipient', async () => {
    senderSocket = await connectSocket(senderToken);

    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: '00000000-0000-0000-0000-000000000000',
        content: 'Hello!'
      }, (response) => resolve(response));
    });

    const response = await sendPromise;

    expect(response.success).toBe(false);
    expect(response.error).toContain('not found');
  });

  test('should return error for message exceeding length limit', async () => {
    senderSocket = await connectSocket(senderToken);

    const longMessage = 'a'.repeat(5001);

    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: recipient.id,
        content: longMessage
      }, (response) => resolve(response));
    });

    const response = await sendPromise;

    expect(response.success).toBe(false);
    expect(response.error).toBeDefined();
    expect(response.error).toContain('5000');
  });

  test('should sanitize message content', async () => {
    senderSocket = await connectSocket(senderToken);
    recipientSocket = await connectSocket(recipientToken);

    const maliciousContent = '<script>alert("xss")</script>';

    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: recipient.id,
        content: maliciousContent
      }, (response) => resolve(response));
    });

    const response = await sendPromise;

    expect(response.success).toBe(true);
    expect(response.message.content).not.toContain('<script>');
    expect(response.message.content).toContain('&lt;');
    expect(response.message.content).toContain('&gt;');
  });

  test('should deliver message to multiple connections of same recipient', async () => {
    // Connect sender
    senderSocket = await connectSocket(senderToken);

    // Connect recipient with two different sockets (simulating multiple devices)
    recipientSocket = await connectSocket(recipientToken);
    const recipientSocket2 = await connectSocket(recipientToken);

    // Set up both recipient sockets to receive message
    const message1Promise = new Promise((resolve) => {
      recipientSocket.on('new_message', (data) => resolve(data));
    });

    const message2Promise = new Promise((resolve) => {
      recipientSocket2.on('new_message', (data) => resolve(data));
    });

    // Send message
    const sendPromise = new Promise((resolve) => {
      senderSocket.emit('send_message', {
        recipientId: recipient.id,
        content: 'Multi-device message'
      }, (response) => resolve(response));
    });

    // Wait for all operations
    const [sendResponse, receivedMessage1, receivedMessage2] = await Promise.all([
      sendPromise,
      message1Promise,
      message2Promise
    ]);

    // Verify both recipient sockets received the message
    expect(receivedMessage1.content).toBe('Multi-device message');
    expect(receivedMessage2.content).toBe('Multi-device message');
    expect(receivedMessage1.id).toBe(receivedMessage2.id);

    // Clean up second socket
    recipientSocket2.disconnect();
  });
});
