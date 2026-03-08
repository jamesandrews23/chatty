# User List Endpoints

This document describes the user list endpoints that provide information about available users and their online status.

## Endpoints

### GET /api/users

Returns a list of all users in the system (excluding the current user).

**Authentication:** Required (JWT Bearer token)

**Response:**
```json
{
  "users": [
    {
      "id": "uuid",
      "displayName": "User Name",
      "email": "user@example.com",
      "authProvider": "local"
    }
  ]
}
```

**Features:**
- Excludes the current authenticated user from results
- Returns users ordered alphabetically by display name
- Only exposes safe user attributes (no passwords or sensitive data)

**Requirements:** Satisfies Requirement 6.1 - Display list of available users to chat with

---

### GET /api/users/online

Returns a list of currently online users (users with active WebSocket connections).

**Authentication:** Required (JWT Bearer token)

**Response:**
```json
{
  "users": [
    {
      "id": "uuid",
      "displayName": "User Name",
      "email": "user@example.com",
      "authProvider": "local"
    }
  ]
}
```

**Features:**
- Returns only users with active WebSocket connections
- Excludes the current authenticated user from results
- Returns users ordered alphabetically by display name
- Handles multiple connections from the same user (deduplicates)
- Returns empty array when no users are online

**Requirements:** Satisfies Requirement 6.5 - Indicate when other users are online

---

## Online User Tracking

The `/api/users/online` endpoint relies on the `onlineUsers` Map that is exported from the users route module. This Map should be populated by Socket.IO connection handlers.

### Integration with Socket.IO

To track online users, the Socket.IO handlers should:

1. **On connection:** Add the user to the onlineUsers Map
   ```javascript
   import { onlineUsers } from './routes/users.js';
   
   io.on('connection', (socket) => {
     const userId = socket.handshake.auth.userId; // or from JWT
     onlineUsers.set(socket.id, userId);
     
     // Broadcast user_online event to other users
     socket.broadcast.emit('user_online', { userId });
   });
   ```

2. **On disconnection:** Remove the user from the onlineUsers Map
   ```javascript
   socket.on('disconnect', () => {
     const userId = onlineUsers.get(socket.id);
     onlineUsers.delete(socket.id);
     
     // Check if user has other active connections
     const stillOnline = Array.from(onlineUsers.values()).includes(userId);
     
     if (!stillOnline) {
       // Broadcast user_offline event to other users
       socket.broadcast.emit('user_offline', { userId });
     }
   });
   ```

### Data Structure

The `onlineUsers` Map uses the following structure:
- **Key:** Socket ID (string) - unique identifier for each WebSocket connection
- **Value:** User ID (UUID string) - the authenticated user's ID

This structure allows:
- Multiple connections per user (e.g., user on multiple devices)
- Easy cleanup when a socket disconnects
- Quick lookup of online users

---

## Error Handling

Both endpoints handle errors gracefully:

- **401 Unauthorized:** Missing or invalid JWT token
- **500 Internal Server Error:** Database connection or query errors

All errors are logged to the console for debugging purposes.

---

## Security

- Both endpoints require JWT authentication
- Only safe user attributes are exposed (id, displayName, email, authProvider)
- Sensitive data (passwordHash, oauthId) is never returned
- Current user is always excluded from results to prevent confusion

---

## Testing

### Basic Tests
Run basic tests (no database required):
```bash
npm test -- users.basic.test.js
```

### Integration Tests
Run integration tests (requires PostgreSQL):
```bash
npm test -- users.test.js
```

**Prerequisites for integration tests:**
1. PostgreSQL must be running
2. Database credentials must be configured in `.env` file
3. Database must be initialized with proper schema

---

## Usage Example

### Frontend Integration

```javascript
// Fetch all available users
async function fetchUsers() {
  const response = await fetch('/api/users', {
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  });
  const data = await response.json();
  return data.users;
}

// Fetch online users
async function fetchOnlineUsers() {
  const response = await fetch('/api/users/online', {
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  });
  const data = await response.json();
  return data.users;
}

// Update online status in real-time
socket.on('user_online', ({ userId }) => {
  // Update UI to show user is online
});

socket.on('user_offline', ({ userId }) => {
  // Update UI to show user is offline
});
```
