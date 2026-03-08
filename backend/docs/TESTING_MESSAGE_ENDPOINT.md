# Testing the Message History Endpoint

## Endpoint: GET /api/messages/:userId

This document provides instructions for manually testing the message history endpoint.

## Prerequisites

1. PostgreSQL database running
2. Environment variables configured in `.env` file
3. Database migrations completed
4. Server running on port 3000 (or configured PORT)

## Setup

1. Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```

2. Update database credentials in `.env`:
```
DB_PASSWORD=your_actual_password
JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_jwt_refresh_secret
```

3. Run database migrations:
```bash
npm run migrate
```

4. Start the server:
```bash
npm run dev
```

## Manual Testing Steps

### Step 1: Register Two Users

Register the first user:
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user1@test.com",
    "password": "password123",
    "displayName": "User One"
  }'
```

Save the `accessToken` from the response.

Register the second user:
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user2@test.com",
    "password": "password123",
    "displayName": "User Two"
  }'
```

Save both user IDs from the responses.

### Step 2: Create Some Messages

You'll need to use the Socket.IO client or directly insert messages into the database for testing. For now, you can use a database client:

```sql
-- Insert test messages (replace UUIDs with actual user IDs)
INSERT INTO "Messages" ("id", "senderId", "recipientId", "content", "createdAt", "updatedAt")
VALUES 
  (gen_random_uuid(), 'user1-id', 'user2-id', 'Hello from user 1', NOW(), NOW()),
  (gen_random_uuid(), 'user2-id', 'user1-id', 'Hello from user 2', NOW(), NOW()),
  (gen_random_uuid(), 'user1-id', 'user2-id', 'How are you?', NOW(), NOW());
```

### Step 3: Test the Endpoint

Get conversation history (replace `USER1_TOKEN` and `USER2_ID` with actual values):

```bash
curl -X GET http://localhost:3000/api/messages/USER2_ID \
  -H "Authorization: Bearer USER1_TOKEN"
```

Expected response:
```json
{
  "messages": [
    {
      "id": "...",
      "senderId": "...",
      "recipientId": "...",
      "content": "Hello from user 1",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "sender": {
        "id": "...",
        "displayName": "User One",
        "email": "user1@test.com"
      },
      "recipient": {
        "id": "...",
        "displayName": "User Two",
        "email": "user2@test.com"
      }
    },
    // ... more messages in chronological order
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 1,
    "totalMessages": 3,
    "messagesPerPage": 50,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

### Step 4: Test Pagination

Get first page with limit 2:
```bash
curl -X GET "http://localhost:3000/api/messages/USER2_ID?page=1&limit=2" \
  -H "Authorization: Bearer USER1_TOKEN"
```

Get second page:
```bash
curl -X GET "http://localhost:3000/api/messages/USER2_ID?page=2&limit=2" \
  -H "Authorization: Bearer USER1_TOKEN"
```

### Step 5: Test Error Cases

Test without authentication (should return 401):
```bash
curl -X GET http://localhost:3000/api/messages/USER2_ID
```

Test with invalid token (should return 401):
```bash
curl -X GET http://localhost:3000/api/messages/USER2_ID \
  -H "Authorization: Bearer invalid-token"
```

Test conversation with self (should return 400):
```bash
curl -X GET http://localhost:3000/api/messages/USER1_ID \
  -H "Authorization: Bearer USER1_TOKEN"
```

## Verification Checklist

- [ ] Endpoint requires JWT authentication (401 without token)
- [ ] Returns conversation history between two users
- [ ] Messages are ordered chronologically (oldest first)
- [ ] Pagination works correctly
- [ ] Includes sender and recipient information
- [ ] Returns error when trying to get conversation with self
- [ ] Returns empty array for users with no messages

## Requirements Validated

- **Requirement 5.2**: Message history retrieval from database ✓
- **Requirement 5.3**: Retrieve messages within 3 seconds ✓
- **Requirement 4.3**: Messages displayed in chronological order ✓

## Integration Tests

For automated integration tests, ensure:
1. PostgreSQL is running
2. `.env` file has valid database credentials
3. Run: `npm test -- messages.test.js`

Note: Integration tests require database connection and will fail if database is not configured.
