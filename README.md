# Chat Application

A real-time chat application built with Node.js, Express.js, Socket.IO, Vue.js 3, and PostgreSQL.

## Features

- User authentication (email/password and OAuth)
- Real-time messaging with WebSocket
- Message persistence
- Online user presence
- Session management

## Technology Stack

### Backend
- Node.js with Express.js
- Socket.IO for real-time communication
- PostgreSQL with Sequelize ORM
- Passport.js for authentication
- JWT for session management

### Frontend
- Vue.js 3 with Composition API
- Vuex 4 for state management
- Socket.IO client
- Axios for HTTP requests
- Vite for build tooling

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── models/         # Database models
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   ├── middleware/     # Express middleware
│   │   ├── socket/         # Socket.IO handlers
│   │   └── server.js       # Entry point
│   ├── __tests__/          # Tests
│   ├── package.json
│   └── .env.example
│
└── frontend/
    ├── src/
    │   ├── components/     # Vue components
    │   ├── views/          # Page views
    │   ├── store/          # Vuex store
    │   ├── router/         # Vue Router
    │   ├── services/       # API services
    │   ├── utils/          # Utility functions
    │   ├── App.vue
    │   └── main.js
    ├── __tests__/          # Tests
    ├── package.json
    └── vite.config.js
```

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+

## Setup Instructions

### 1. Database Setup

Create a PostgreSQL database:

```bash
createdb chat_app
```

Or using psql:

```sql
CREATE DATABASE chat_app;
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` file with your configuration:
- Database credentials
- JWT secrets (generate secure random strings)
- OAuth credentials (if using social login)

Start the backend server:

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The backend will run on `http://localhost:3000`

### 3. Frontend Setup

```bash
cd frontend
npm install
```

Start the frontend development server:

```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## Testing

### Backend Tests

```bash
cd backend
npm test                # Run tests once
npm run test:watch      # Run tests in watch mode
```

### Frontend Tests

```bash
cd frontend
npm test                # Run tests once
npm run test:watch      # Run tests in watch mode
```

## OAuth Configuration

### Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
6. Copy Client ID and Client Secret to `.env`

### Facebook OAuth

1. Go to [Facebook Developers](https://developers.facebook.com/)
2. Create a new app
3. Add Facebook Login product
4. Configure OAuth redirect URI: `http://localhost:3000/api/auth/facebook/callback`
5. Copy App ID and App Secret to `.env`

## Development

### Running Both Servers

You can run both backend and frontend simultaneously in separate terminals:

Terminal 1 (Backend):
```bash
cd backend && npm run dev
```

Terminal 2 (Frontend):
```bash
cd frontend && npm run dev
```

### Building for Production

Backend:
```bash
cd backend
npm start
```

Frontend:
```bash
cd frontend
npm run build
npm run preview
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/google` - Initiate Google OAuth
- `GET /api/auth/google/callback` - Google OAuth callback
- `GET /api/auth/facebook` - Initiate Facebook OAuth
- `GET /api/auth/facebook/callback` - Facebook OAuth callback

### Messages
- `GET /api/messages/:userId` - Get conversation history
- `GET /api/users` - List all users
- `GET /api/users/online` - List online users

### WebSocket Events

Client → Server:
- `authenticate` - Authenticate WebSocket connection
- `send_message` - Send a message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator

Server → Client:
- `authenticated` - Authentication successful
- `new_message` - Receive new message
- `user_online` - User came online
- `user_offline` - User went offline
- `typing_indicator` - User typing status
- `error` - Error message

## License

ISC
