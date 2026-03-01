# Design Document: Chat Application

## Overview

This document describes the technical design for a real-time chat application built with Node.js backend and Vue.js frontend. The system enables users to authenticate via email/password or social media OAuth, send and receive messages in real-time, and persist conversation history.

### Key Design Decisions

**Real-time Communication**: WebSocket protocol via Socket.IO for bidirectional, low-latency message delivery. Socket.IO provides automatic reconnection, fallback mechanisms, and room-based message routing.

**Persistence Layer**: PostgreSQL for structured data storage with JSONB support for flexible message metadata. PostgreSQL provides ACID compliance for authentication data and message integrity, with excellent Node.js ecosystem support via node-postgres or Sequelize ORM.

**Authentication**: Passport.js middleware for unified authentication strategy supporting both local (email/password) and OAuth providers (Google, Facebook, GitHub). JWT tokens for stateless session management with refresh token rotation.

**State Management**: Vuex for centralized client-side state management, handling authentication state, active conversations, and real-time message updates.

### Technology Stack

- **Backend**: Node.js with Express.js framework
- **Frontend**: Vue.js 3 with Composition API
- **Real-time**: Socket.IO (WebSocket with fallbacks)
- **Database**: PostgreSQL 14+
- **Authentication**: Passport.js with JWT
- **ORM**: Sequelize for database abstraction
- **State Management**: Vuex 4

## Architecture

### System Architecture

```mermaid
graph TB
    Client[Vue.js Client]
    API[Express API Server]
    WS[Socket.IO Server]
    Auth[Passport Auth Service]
    DB[(PostgreSQL Database)]
    OAuth[OAuth Providers]
    
    Client -->|HTTP/REST| API
    Client -->|WebSocket| WS
    API --> Auth
    Auth --> DB
    Auth -->|OAuth Flow| OAuth
    WS --> DB
    API --> DB
```

### Component Architecture

The system is organized into three main layers:

**Presentation Layer (Vue.js)**
- Authentication components (Login, Register, OAuth callback)
- Chat interface components (MessageList, MessageInput, UserList)
- Vuex store modules for state management

**Application Layer (Express.js)**
- REST API endpoints for authentication and message history
- Socket.IO event handlers for real-time messaging
- Passport.js authentication strategies
- JWT token generation and validation middleware

**Data Layer (PostgreSQL)**
- User accounts and authentication credentials
- Message storage with sender, recipient, content, and timestamps
- Session management (optional, for refresh tokens)

### Data Flow

**Authentication Flow**:
1. User submits credentials via Vue component
2. Express API validates via Passport.js strategy
3. On success, generate JWT access token (15min) and refresh token (7 days)
4. Client stores tokens in memory (access) and httpOnly cookie (refresh)
5. Client establishes WebSocket connection with JWT in handshake

**Message Send Flow**:
1. User types message in Vue MessageInput component
2. Component emits Socket.IO event with message data
3. Server validates JWT, stores message in PostgreSQL
4. Server emits message to recipient's Socket.IO room
5. Recipient's Vue client receives event and updates Vuex store
6. MessageList component reactively displays new message

**Message Retrieval Flow**:
1. User logs in and selects conversation
2. Vue component dispatches Vuex action
3. Action calls REST API endpoint with JWT
4. Express queries PostgreSQL for message history
5. API returns paginated messages (50 per page)
6. Vuex commits messages to store
7. MessageList renders conversation history

## Components and Interfaces

### Backend Components

#### Express API Server

**Responsibilities**:
- Handle HTTP requests for authentication and message history
- Serve static Vue.js build files
- Apply middleware (CORS, body parsing, JWT validation)

**Key Endpoints**:
```
POST   /api/auth/register          - Create new user account
POST   /api/auth/login             - Authenticate with email/password
POST   /api/auth/refresh           - Refresh access token
GET    /api/auth/google            - Initiate Google OAuth flow
GET    /api/auth/google/callback   - Handle Google OAuth callback
GET    /api/auth/facebook          - Initiate Facebook OAuth flow
GET    /api/auth/facebook/callback - Handle Facebook OAuth callback
POST   /api/auth/logout            - Invalidate refresh token
GET    /api/messages/:userId       - Retrieve message history with user
GET    /api/users                  - List available users
GET    /api/users/online           - List currently online users
```

#### Socket.IO Server

**Responsibilities**:
- Manage WebSocket connections
- Authenticate connections via JWT
- Route messages to appropriate recipients
- Track online user presence

**Key Events**:
```
Client -> Server:
  authenticate        - Provide JWT for connection auth
  send_message        - Send message to recipient
  typing_start        - Notify recipient user is typing
  typing_stop         - Notify recipient user stopped typing

Server -> Client:
  authenticated       - Confirm successful authentication
  new_message         - Deliver incoming message
  user_online         - Notify when user comes online
  user_offline        - Notify when user goes offline
  typing_indicator    - Show typing status from sender
  error               - Deliver error messages
```

#### Authentication Service

**Responsibilities**:
- Validate user credentials
- Hash passwords using bcrypt (cost factor 12)
- Generate and verify JWT tokens
- Manage OAuth flows with external providers
- Handle token refresh logic

**Interface**:
```javascript
class AuthService {
  async register(email, password)
  async login(email, password)
  async validateOAuth(provider, profile)
  generateTokens(userId)
  verifyAccessToken(token)
  verifyRefreshToken(token)
  async revokeRefreshToken(token)
}
```

#### Message Service

**Responsibilities**:
- Store messages in database
- Retrieve message history with pagination
- Validate message content (length, sanitization)
- Associate messages with sender and recipient

**Interface**:
```javascript
class MessageService {
  async createMessage(senderId, recipientId, content)
  async getConversation(userId1, userId2, page, limit)
  async getRecentConversations(userId)
  validateMessageContent(content)
}
```

### Frontend Components

#### Vue Components

**AuthView**
- Login form with email/password inputs
- Social media login buttons
- Registration form
- Error message display

**ChatView**
- Main chat interface container
- Manages active conversation state

**UserList**
- Displays available users
- Shows online/offline status
- Handles user selection for conversation

**MessageList**
- Renders conversation history
- Implements virtual scrolling for performance
- Shows sender, timestamp, and message content
- Auto-scrolls to latest message

**MessageInput**
- Text input field for composing messages
- Send button
- Emits typing indicators
- Handles Enter key submission

#### Vuex Store Modules

**auth module**
```javascript
state: {
  user: null,
  accessToken: null,
  isAuthenticated: false
}
actions: {
  login({ commit }, credentials)
  register({ commit }, userData)
  logout({ commit })
  refreshToken({ commit })
}
```

**chat module**
```javascript
state: {
  conversations: {},
  activeConversation: null,
  onlineUsers: []
}
actions: {
  loadConversation({ commit }, userId)
  sendMessage({ commit }, message)
  receiveMessage({ commit }, message)
  updateOnlineUsers({ commit }, users)
}
```

**socket module**
```javascript
state: {
  connected: false,
  socket: null
}
actions: {
  connect({ commit }, token)
  disconnect({ commit })
  emit({ state }, event, data)
}
```

## Data Models

### User Model

```javascript
{
  id: UUID (primary key),
  email: STRING (unique, nullable for OAuth-only users),
  passwordHash: STRING (nullable for OAuth-only users),
  displayName: STRING,
  authProvider: ENUM('local', 'google', 'facebook'),
  oauthId: STRING (nullable, unique per provider),
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP
}
```

**Indexes**:
- Primary key on `id`
- Unique index on `email` (where not null)
- Composite unique index on `(authProvider, oauthId)` (where not null)

**Constraints**:
- Email must be valid format when provided
- Either (email AND passwordHash) OR (authProvider AND oauthId) must be present

### Message Model

```javascript
{
  id: UUID (primary key),
  senderId: UUID (foreign key -> User.id),
  recipientId: UUID (foreign key -> User.id),
  content: TEXT,
  createdAt: TIMESTAMP,
  deliveredAt: TIMESTAMP (nullable),
  readAt: TIMESTAMP (nullable)
}
```

**Indexes**:
- Primary key on `id`
- Composite index on `(senderId, recipientId, createdAt)` for conversation queries
- Composite index on `(recipientId, senderId, createdAt)` for reverse conversation queries
- Index on `createdAt` for chronological ordering

**Constraints**:
- Content length between 1 and 5000 characters
- senderId and recipientId must reference valid users
- senderId cannot equal recipientId

### RefreshToken Model (Optional)

```javascript
{
  id: UUID (primary key),
  userId: UUID (foreign key -> User.id),
  token: STRING (unique),
  expiresAt: TIMESTAMP,
  createdAt: TIMESTAMP
}
```

**Indexes**:
- Primary key on `id`
- Unique index on `token`
- Index on `userId` for user token lookup
- Index on `expiresAt` for cleanup queries

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Valid Registration Creates Account

*For any* valid email address and password (8+ characters), registering with these credentials should create a new user account that can be retrieved from the database.

**Validates: Requirements 1.1**

### Property 2: Authentication Creates Session

*For any* valid user credentials (email/password or OAuth profile), successful authentication should return a valid session token that can be used for subsequent requests.

**Validates: Requirements 1.2, 2.3**

### Property 3: Invalid Email Rejection

*For any* string that does not match standard email format (missing @, invalid domain, etc.), attempting to register with it should be rejected with a validation error.

**Validates: Requirements 1.3**

### Property 4: Short Password Rejection

*For any* password string with fewer than 8 characters, attempting to register with it should be rejected with a validation error.

**Validates: Requirements 1.4**

### Property 5: Invalid Credentials Return Error

*For any* invalid credential combination (wrong password, non-existent email, etc.), attempting to login should return an authentication error without creating a session.

**Validates: Requirements 1.5**

### Property 6: OAuth Error Handling

*For any* OAuth error response from a provider, the authentication service should return an appropriate error message to the user without creating a session.

**Validates: Requirements 2.4**

### Property 7: Message Delivery and Persistence

*For any* message sent from one user to another, the message should be both delivered to the recipient (if online) and persisted in the database such that it can be retrieved later.

**Validates: Requirements 3.1, 3.2, 5.1**

### Property 8: Message Metadata Association

*For any* message sent through the system, the stored message should include the sender's user ID and a timestamp indicating when it was sent.

**Validates: Requirements 3.3**

### Property 9: Send Failure Notification

*For any* message that fails to send (network error, invalid recipient, etc.), the sending user should receive an error notification indicating the failure.

**Validates: Requirements 3.5**

### Property 10: Active Session Message Delivery

*For any* user with an active WebSocket connection, messages sent to that user should be delivered in real-time through the WebSocket connection.

**Validates: Requirements 4.1**

### Property 11: Message Display in UI

*For any* message received by a user, the message should appear in the chat interface with the sender's identity and timestamp visible.

**Validates: Requirements 4.2, 4.4**

### Property 12: Chronological Message Ordering

*For any* set of messages in a conversation, the messages should be displayed in chronological order based on their timestamps (earliest to latest).

**Validates: Requirements 4.3**

### Property 13: Message History Retrieval Round-Trip

*For any* set of messages sent between two users, storing those messages and then retrieving the conversation history should return the same messages with the same content, sender, recipient, and timestamps.

**Validates: Requirements 5.2**

### Property 14: Conversation Selection Display

*For any* user selection in the user list, the chat interface should display the conversation history between the current user and the selected user.

**Validates: Requirements 6.4**

### Property 15: Online Status Indication

*For any* user in the user list, the interface should correctly indicate whether that user is currently online (has an active WebSocket connection) or offline.

**Validates: Requirements 6.5**

### Property 16: Active Session Maintenance

*For any* user actively using the chat interface (sending messages, receiving messages, or interacting with UI), their session should remain valid and not expire.

**Validates: Requirements 7.1**

### Property 17: Disconnect Terminates Session

*For any* user who closes the chat interface or loses connection, their WebSocket session should be terminated and they should be marked as offline.

**Validates: Requirements 7.2**

### Property 18: Session Termination Notification

*For any* session that is terminated (timeout, disconnect, or logout), the user should receive a notification indicating they need to re-authenticate.

**Validates: Requirements 7.4**

### Property 19: Logout Terminates Session

*For any* user who initiates logout, their session should be terminated, removing their authentication token from the server's valid token list.

**Validates: Requirements 8.1**

### Property 20: Logout Clears Client Credentials

*For any* user who logs out, all authentication credentials (access tokens, refresh tokens) should be cleared from client-side storage (memory, cookies, localStorage).

**Validates: Requirements 8.2**

### Property 21: Logout Redirects to Login

*For any* user who logs out, the chat interface should navigate to the login page, preventing access to authenticated routes.

**Validates: Requirements 8.3**

## Error Handling

### Authentication Errors

**Invalid Credentials**
- Return 401 Unauthorized with message: "Invalid email or password"
- Do not reveal whether email exists (security best practice)
- Rate limit login attempts: max 5 attempts per 15 minutes per IP

**Duplicate Registration**
- Return 409 Conflict with message: "An account with this email already exists"
- For OAuth: silently login existing user instead of error

**OAuth Provider Errors**
- Return 502 Bad Gateway with message: "Authentication provider unavailable"
- Log detailed error for debugging
- Provide retry option to user

**Token Expiration**
- Access token expired: Return 401 with message: "Session expired, please refresh"
- Refresh token expired: Return 401 with message: "Please login again"
- Client should automatically attempt refresh before prompting re-login

### Message Errors

**Invalid Message Content**
- Empty message: Return 400 Bad Request with message: "Message cannot be empty"
- Message too long (>5000 chars): Return 400 with message: "Message exceeds maximum length"
- Invalid recipient: Return 404 Not Found with message: "Recipient user not found"

**Delivery Failures**
- Recipient offline: Store message, return 200 OK (message will be delivered when recipient connects)
- Database error: Return 500 Internal Server Error, retry up to 3 times with exponential backoff
- WebSocket disconnected: Client should queue message and retry when reconnected

### Session Errors

**Inactive Session Timeout**
- After 30 minutes of inactivity, terminate session
- Send WebSocket event "session_expired" before disconnecting
- Client displays modal: "Your session has expired. Please login again."

**Concurrent Session Handling**
- Allow multiple sessions per user (different devices)
- Each session has independent WebSocket connection
- Logout from one device does not affect other sessions

### Database Errors

**Connection Failures**
- Implement connection pooling with automatic retry
- Max retry attempts: 3 with exponential backoff (1s, 2s, 4s)
- If all retries fail, return 503 Service Unavailable
- Log error with full stack trace for debugging

**Query Failures**
- Wrap all database operations in try-catch blocks
- Return 500 Internal Server Error to client
- Log query, parameters, and error details
- For critical operations (message send), implement transaction rollback

**Data Integrity Violations**
- Foreign key violations: Return 400 Bad Request with descriptive message
- Unique constraint violations: Return 409 Conflict
- Check constraints: Return 400 Bad Request with validation details

## Testing Strategy

### Unit Testing

**Backend Unit Tests** (Jest)
- Authentication service: test password hashing, token generation, validation logic
- Message service: test message creation, retrieval, validation
- Database models: test model methods, validations, associations
- Middleware: test JWT validation, error handling, rate limiting

**Frontend Unit Tests** (Vitest)
- Vuex store modules: test actions, mutations, getters in isolation
- Utility functions: test date formatting, message sanitization, validation helpers
- Component logic: test computed properties, methods, event handlers

**Example Unit Tests**:
- Test that bcrypt hashing produces different hashes for same password (salt randomization)
- Test that JWT tokens contain expected payload (userId, expiration)
- Test that message validation rejects empty strings and strings over 5000 characters
- Test that OAuth initiation redirects to provider URL (Requirement 2.2)
- Test that UI components render required elements: user list, message input, send button (Requirements 6.1, 6.2, 6.3)
- Test that session timeout occurs after exactly 30 minutes of inactivity (Requirement 7.3)

### Property-Based Testing

**Testing Library**: fast-check for JavaScript/TypeScript property-based testing

**Configuration**: Each property test should run minimum 100 iterations to ensure comprehensive input coverage

**Backend Property Tests** (Jest + fast-check)

Test each correctness property defined in this document with randomly generated inputs:

- **Property 1**: Generate random valid emails and passwords, verify account creation
  - Tag: **Feature: chat-app, Property 1: For any valid email address and password (8+ characters), registering with these credentials should create a new user account that can be retrieved from the database.**

- **Property 2**: Generate random user credentials, verify session token returned
  - Tag: **Feature: chat-app, Property 2: For any valid user credentials (email/password or OAuth profile), successful authentication should return a valid session token that can be used for subsequent requests.**

- **Property 3**: Generate random invalid email strings, verify rejection
  - Tag: **Feature: chat-app, Property 3: For any string that does not match standard email format (missing @, invalid domain, etc.), attempting to register with it should be rejected with a validation error.**

- **Property 4**: Generate random short passwords (<8 chars), verify rejection
  - Tag: **Feature: chat-app, Property 4: For any password string with fewer than 8 characters, attempting to register with it should be rejected with a validation error.**

- **Property 5**: Generate random invalid credentials, verify error returned
  - Tag: **Feature: chat-app, Property 5: For any invalid credential combination (wrong password, non-existent email, etc.), attempting to login should return an authentication error without creating a session.**

- **Property 7**: Generate random messages, verify delivery and persistence
  - Tag: **Feature: chat-app, Property 7: For any message sent from one user to another, the message should be both delivered to the recipient (if online) and persisted in the database such that it can be retrieved later.**

- **Property 8**: Generate random messages, verify sender and timestamp stored
  - Tag: **Feature: chat-app, Property 8: For any message sent through the system, the stored message should include the sender's user ID and a timestamp indicating when it was sent.**

- **Property 12**: Generate random message sets with different timestamps, verify chronological ordering
  - Tag: **Feature: chat-app, Property 12: For any set of messages in a conversation, the messages should be displayed in chronological order based on their timestamps (earliest to latest).**

- **Property 13**: Generate random messages, store and retrieve, verify round-trip equality
  - Tag: **Feature: chat-app, Property 13: For any set of messages sent between two users, storing those messages and then retrieving the conversation history should return the same messages with the same content, sender, recipient, and timestamps.**

**Frontend Property Tests** (Vitest + fast-check)

- **Property 11**: Generate random messages, verify display with sender and timestamp
  - Tag: **Feature: chat-app, Property 11: For any message received by a user, the message should appear in the chat interface with the sender's identity and timestamp visible.**

- **Property 14**: Generate random user selections, verify correct conversation displayed
  - Tag: **Feature: chat-app, Property 14: For any user selection in the user list, the chat interface should display the conversation history between the current user and the selected user.**

- **Property 15**: Generate random online/offline states, verify UI indication
  - Tag: **Feature: chat-app, Property 15: For any user in the user list, the interface should correctly indicate whether that user is currently online (has an active WebSocket connection) or offline.**

- **Property 20**: Generate random logout actions, verify credentials cleared
  - Tag: **Feature: chat-app, Property 20: For any user who logs out, all authentication credentials (access tokens, refresh tokens) should be cleared from client-side storage (memory, cookies, localStorage).**

- **Property 21**: Generate random logout actions, verify redirect to login
  - Tag: **Feature: chat-app, Property 21: For any user who logs out, the chat interface should navigate to the login page, preventing access to authenticated routes.**

**Integration Property Tests** (Jest + fast-check + Socket.IO client)

- **Property 10**: Generate random active sessions and messages, verify real-time delivery
  - Tag: **Feature: chat-app, Property 10: For any user with an active WebSocket connection, messages sent to that user should be delivered in real-time through the WebSocket connection.**

- **Property 16**: Generate random user activity, verify session remains valid
  - Tag: **Feature: chat-app, Property 16: For any user actively using the chat interface (sending messages, receiving messages, or interacting with UI), their session should remain valid and not expire.**

- **Property 17**: Generate random disconnect events, verify session termination
  - Tag: **Feature: chat-app, Property 17: For any user who closes the chat interface or loses connection, their WebSocket session should be terminated and they should be marked as offline.**

- **Property 19**: Generate random logout actions, verify session termination
  - Tag: **Feature: chat-app, Property 19: For any user who initiates logout, their session should be terminated, removing their authentication token from the server's valid token list.**

### Integration Testing

**API Integration Tests**
- Test complete authentication flows: register -> login -> access protected endpoint
- Test message flow: send message -> verify storage -> retrieve history
- Test OAuth flow: initiate -> callback -> session creation (using mock OAuth provider)

**WebSocket Integration Tests**
- Test connection lifecycle: connect -> authenticate -> send/receive -> disconnect
- Test room-based message routing: multiple users, verify correct delivery
- Test reconnection handling: disconnect -> reconnect -> resume session

**Database Integration Tests**
- Test transaction handling: message send with rollback on error
- Test concurrent operations: multiple users sending messages simultaneously
- Test query performance: retrieve conversation with 1000+ messages

### End-to-End Testing

**E2E Testing Framework**: Playwright or Cypress

**Critical User Flows**:
1. User registration -> login -> send message -> receive message -> logout
2. OAuth login -> send message -> close browser -> reopen -> session restored
3. Two users chatting: send messages back and forth, verify real-time delivery
4. Session timeout: idle for 30 minutes -> verify forced re-authentication
5. Offline message delivery: send message to offline user -> user comes online -> message delivered

### Test Coverage Goals

- Unit test coverage: 80% minimum for business logic
- Property test coverage: 100% of correctness properties
- Integration test coverage: All API endpoints and WebSocket events
- E2E test coverage: All critical user flows

### Testing Best Practices

- Use test database separate from development/production
- Reset database state between tests for isolation
- Mock external OAuth providers in unit/integration tests
- Use real OAuth providers only in E2E tests (staging environment)
- Implement test fixtures for common data (users, messages, conversations)
- Run property tests with increased iterations (500+) in CI/CD pipeline
- Monitor test execution time, optimize slow tests
