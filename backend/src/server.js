import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import passport from './config/passport.js';
import { configurePassport } from './config/passport.js';
import authRoutes from './routes/auth.js';
import messageRoutes from './routes/messages.js';
import userRoutes, { onlineUsers } from './routes/users.js';
import AuthService from './services/AuthService.js';
import MessageService from './services/MessageService.js';
import { errorHandler } from './middleware/errorHandler.js';
import { checkDatabaseHealth, closeDatabaseConnection } from './config/database.js';
import db from './models/index.js';

const { User } = db;

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      
      const allowedOrigins = process.env.CORS_ORIGIN 
        ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
        : ['http://localhost:5173'];
      
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST']
  }
});

// Configure Passport strategies
configurePassport();

// CORS configuration for production
const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // Parse allowed origins from environment variable
    const allowedOrigins = process.env.CORS_ORIGIN 
      ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
      : ['http://localhost:5173'];
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

// Middleware
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/users', userRoutes);

// Health check endpoint
app.get('/health', async (_req, res) => {
  const dbHealth = await checkDatabaseHealth();
  
  res.status(dbHealth.healthy ? 200 : 503).json({
    status: dbHealth.healthy ? 'ok' : 'degraded',
    database: dbHealth
  });
});

// Serve static frontend files in production
if (process.env.NODE_ENV === 'production') {
  const frontendDistPath = path.join(__dirname, '../../frontend/dist');
  
  // Serve static files
  app.use(express.static(frontendDistPath));
  
  // Handle client-side routing - serve index.html for all non-API routes
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

// Error handling middleware (must be last)
app.use(errorHandler);

// Track last activity timestamps for session timeout
const sessionActivity = new Map(); // socketId -> lastActivityTimestamp

// Track timeout handles for each socket
const sessionTimeouts = new Map(); // socketId -> timeoutHandle

// Session timeout duration: 30 minutes in milliseconds
const SESSION_TIMEOUT = 30 * 60 * 1000;

// Function to set or reset the timeout for a socket
function resetSessionTimeout(socket) {
  const socketId = socket.id;
  
  // Clear existing timeout if any
  if (sessionTimeouts.has(socketId)) {
    clearTimeout(sessionTimeouts.get(socketId));
  }
  
  // Update last activity timestamp
  sessionActivity.set(socketId, Date.now());
  
  // Set new timeout
  const timeoutHandle = setTimeout(() => {
    console.log(`Session timeout for user ${socket.userId} (socket ${socketId})`);
    
    // Emit session_expired event before disconnecting
    socket.emit('session_expired', {
      message: 'Your session has expired due to inactivity. Please login again.'
    });
    
    // Disconnect the socket
    socket.disconnect(true);
    
    // Clean up tracking data
    sessionActivity.delete(socketId);
    sessionTimeouts.delete(socketId);
  }, SESSION_TIMEOUT);
  
  // Store the timeout handle
  sessionTimeouts.set(socketId, timeoutHandle);
}

// Function to manually check and expire sessions (for testing)
function checkSessionTimeouts() {
  const now = Date.now();
  
  for (const [socketId, lastActivity] of sessionActivity.entries()) {
    const inactiveDuration = now - lastActivity;
    
    if (inactiveDuration >= SESSION_TIMEOUT) {
      // Find the socket and terminate it
      const socket = io.sockets.sockets.get(socketId);
      
      if (socket) {
        console.log(`Session timeout for user ${socket.userId} (socket ${socketId})`);
        
        // Emit session_expired event before disconnecting
        socket.emit('session_expired', {
          message: 'Your session has expired due to inactivity. Please login again.'
        });
        
        // Disconnect the socket
        socket.disconnect(true);
      }
      
      // Clean up tracking data
      sessionActivity.delete(socketId);
      if (sessionTimeouts.has(socketId)) {
        clearTimeout(sessionTimeouts.get(socketId));
        sessionTimeouts.delete(socketId);
      }
    }
  }
}

// Function to clear timeout for a socket
function clearSessionTimeout(socketId) {
  if (sessionTimeouts.has(socketId)) {
    clearTimeout(sessionTimeouts.get(socketId));
    sessionTimeouts.delete(socketId);
  }
  sessionActivity.delete(socketId);
}

// Socket.IO connection handling with JWT authentication
io.use(async (socket, next) => {
  try {
    // Extract token from handshake auth or query
    const token = socket.handshake.auth.token || socket.handshake.query.token;
    
    if (!token) {
      return next(new Error('Authentication token required'));
    }

    // Verify JWT token
    const decoded = AuthService.verifyAccessToken(token);
    
    // Attach user ID to socket
    socket.userId = decoded.userId;
    
    next();
  } catch (error) {
    console.error('Socket authentication error:', error.message);
    next(new Error('Authentication failed'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.userId;
  console.log(`User ${userId} connected with socket ${socket.id}`);

  // Track connected user
  onlineUsers.set(socket.id, userId);
  
  // Initialize session timeout
  resetSessionTimeout(socket);

  // Get list of currently online users (excluding duplicates)
  const currentlyOnlineUsers = Array.from(new Set(onlineUsers.values()));
  
  // Send list of online users to the newly connected user
  socket.emit('online_users', { users: currentlyOnlineUsers });

  // Notify other users that this user is online
  socket.broadcast.emit('user_online', { userId });

  // Send authenticated confirmation to client
  socket.emit('authenticated', { userId });

  // Handle send_message event
  socket.on('send_message', async (data, callback) => {
    try {
      // Reset session timeout on activity
      resetSessionTimeout(socket);
      
      const { recipientId, content } = data;
      
      console.log(`[send_message] From user ${userId} to ${recipientId}: "${content}"`);

      // Validate input
      if (!recipientId) {
        const error = { error: 'Recipient ID is required', success: false };
        console.error('[send_message] Error: No recipient ID');
        if (callback) callback(error);
        return socket.emit('error', error);
      }

      if (!content) {
        const error = { error: 'Message content is required', success: false };
        console.error('[send_message] Error: No content');
        if (callback) callback(error);
        return socket.emit('error', error);
      }

      // Store message using MessageService
      const message = await MessageService.createMessage(userId, recipientId, content);
      console.log(`[send_message] Message saved with ID: ${message.id}`);

      // Get sender info to include in the message
      const sender = await User.findByPk(userId, {
        attributes: ['id', 'displayName', 'email']
      });

      // Find recipient's socket(s) if online
      const recipientSockets = [];
      for (const [socketId, uid] of onlineUsers.entries()) {
        if (uid === recipientId) {
          recipientSockets.push(socketId);
        }
      }

      // Emit new_message event to recipient if online
      if (recipientSockets.length > 0) {
        console.log(`[send_message] Emitting to ${recipientSockets.length} recipient socket(s)`);
        for (const socketId of recipientSockets) {
          io.to(socketId).emit('new_message', {
            id: message.id,
            senderId: message.senderId,
            recipientId: message.recipientId,
            content: message.content,
            createdAt: message.createdAt,
            senderName: sender.displayName
          });
        }
      } else {
        console.log(`[send_message] Recipient ${recipientId} is offline`);
      }

      // Return success to sender
      const response = {
        success: true,
        message: {
          id: message.id,
          senderId: message.senderId,
          recipientId: message.recipientId,
          content: message.content,
          createdAt: message.createdAt,
          senderName: sender.displayName
        }
      };

      console.log(`[send_message] Sending success callback to sender`);
      if (callback) callback(response);
    } catch (error) {
      console.error('Error handling send_message:', error.message);
      
      // Return error to sender
      const errorResponse = { 
        error: error.message || 'Failed to send message',
        success: false
      };
      
      if (callback) callback(errorResponse);
      socket.emit('error', errorResponse);
    }
  });

  // Handle typing_start event
  socket.on('typing_start', (data) => {
    try {
      // Reset session timeout on activity
      resetSessionTimeout(socket);
      
      const { recipientId } = data;

      if (!recipientId) {
        return socket.emit('error', { error: 'Recipient ID is required' });
      }

      // Find recipient's socket(s) if online
      for (const [socketId, uid] of onlineUsers.entries()) {
        if (uid === recipientId) {
          io.to(socketId).emit('typing_indicator', {
            userId,
            isTyping: true
          });
        }
      }
    } catch (error) {
      console.error('Error handling typing_start:', error.message);
      socket.emit('error', { error: 'Failed to send typing indicator' });
    }
  });

  // Handle typing_stop event
  socket.on('typing_stop', (data) => {
    try {
      // Reset session timeout on activity
      resetSessionTimeout(socket);
      
      const { recipientId } = data;

      if (!recipientId) {
        return socket.emit('error', { error: 'Recipient ID is required' });
      }

      // Find recipient's socket(s) if online
      for (const [socketId, uid] of onlineUsers.entries()) {
        if (uid === recipientId) {
          io.to(socketId).emit('typing_indicator', {
            userId,
            isTyping: false
          });
        }
      }
    } catch (error) {
      console.error('Error handling typing_stop:', error.message);
      socket.emit('error', { error: 'Failed to send typing indicator' });
    }
  });

  socket.on('disconnect', () => {
    console.log(`User ${userId} disconnected (socket ${socket.id})`);
    
    // Remove from online users
    onlineUsers.delete(socket.id);
    
    // Clean up session timeout and activity tracking
    clearSessionTimeout(socket.id);
    
    // Check if user has any other active connections
    const hasOtherConnections = Array.from(onlineUsers.values()).includes(userId);
    
    // Only notify offline if user has no other connections
    if (!hasOtherConnections) {
      socket.broadcast.emit('user_offline', { userId });
    }
  });
});

const PORT = process.env.PORT || 3000;

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
  
  // Graceful shutdown handling
  const gracefulShutdown = async (signal) => {
    console.log(`\n${signal} received. Starting graceful shutdown...`);
    
    // Stop accepting new connections
    httpServer.close(async () => {
      console.log('HTTP server closed');
      
      // Close database connections
      await closeDatabaseConnection();
      
      console.log('Graceful shutdown complete');
      process.exit(0);
    });
    
    // Force shutdown after 10 seconds
    setTimeout(() => {
      console.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };
  
  // Listen for termination signals
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

export { app, io, httpServer, sessionActivity, SESSION_TIMEOUT, checkSessionTimeouts };
