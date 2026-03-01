# Quick Setup Guide

This guide will help you get the chat application running quickly.

## Prerequisites Check

Before starting, ensure you have:

- [ ] Node.js 18 or higher installed (`node --version`)
- [ ] npm installed (`npm --version`)
- [ ] PostgreSQL 14 or higher installed and running
- [ ] Git installed (optional, for version control)

## Step-by-Step Setup

### 1. Install Dependencies

Install backend dependencies:
```bash
cd backend
npm install
```

Install frontend dependencies:
```bash
cd ../frontend
npm install
```

### 2. Configure Database

Create the PostgreSQL database:

**Option A: Using createdb command**
```bash
createdb chat_app
```

**Option B: Using psql**
```bash
psql -U postgres
CREATE DATABASE chat_app;
\q
```

**Option C: Using pgAdmin**
- Open pgAdmin
- Right-click on "Databases"
- Select "Create" → "Database"
- Name it "chat_app"

### 3. Configure Environment Variables

Copy the example environment file:
```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and update these required values:

```env
# Database - Update with your PostgreSQL credentials
DB_HOST=localhost
DB_PORT=5432
DB_NAME=chat_app
DB_USER=postgres
DB_PASSWORD=your_actual_password

# JWT Secrets - Generate secure random strings
JWT_SECRET=your_secure_random_string_here
JWT_REFRESH_SECRET=another_secure_random_string_here
```

**Generating Secure JWT Secrets:**

Option 1 - Using Node.js:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Option 2 - Using OpenSSL:
```bash
openssl rand -hex 64
```

### 4. Start the Application

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

You should see:
```
Server running on port 3000
Database connection established successfully.
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

You should see:
```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
```

### 5. Verify Installation

Open your browser and navigate to:
- Frontend: http://localhost:5173
- Backend health check: http://localhost:3000/health

You should see the authentication page on the frontend and `{"status":"ok"}` on the backend health endpoint.

## Optional: OAuth Setup

If you want to enable social media login:

### Google OAuth

1. Visit [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add redirect URI: `http://localhost:3000/api/auth/google/callback`
6. Update `.env`:
   ```env
   GOOGLE_CLIENT_ID=your_client_id
   GOOGLE_CLIENT_SECRET=your_client_secret
   ```

### Facebook OAuth

1. Visit [Facebook Developers](https://developers.facebook.com/)
2. Create an app
3. Add Facebook Login product
4. Add redirect URI: `http://localhost:3000/api/auth/facebook/callback`
5. Update `.env`:
   ```env
   FACEBOOK_APP_ID=your_app_id
   FACEBOOK_APP_SECRET=your_app_secret
   ```

## Troubleshooting

### Database Connection Issues

**Error: "Unable to connect to the database"**

Solutions:
- Verify PostgreSQL is running: `pg_isready`
- Check database credentials in `.env`
- Ensure database exists: `psql -l | grep chat_app`
- Check PostgreSQL is accepting connections on port 5432

### Port Already in Use

**Error: "Port 3000 is already in use"**

Solutions:
- Change backend port in `.env`: `PORT=3001`
- Kill process using port: `lsof -ti:3000 | xargs kill` (Mac/Linux)
- Or on Windows: `netstat -ano | findstr :3000` then `taskkill /PID <PID> /F`

**Error: "Port 5173 is already in use"**

Solutions:
- Vite will automatically try the next available port
- Or manually specify port in `frontend/vite.config.js`

### Module Not Found Errors

**Error: "Cannot find module"**

Solutions:
- Delete `node_modules` and reinstall:
  ```bash
  rm -rf node_modules package-lock.json
  npm install
  ```
- Ensure you're in the correct directory (backend or frontend)

### JWT Secret Warnings

If you see warnings about JWT secrets, ensure you've:
- Copied `.env.example` to `.env`
- Generated secure random strings for JWT secrets
- Restarted the backend server after updating `.env`

## Next Steps

Now that your application is running:

1. Review the [README.md](./README.md) for full documentation
2. Check the [requirements document](./.kiro/specs/chat-app/requirements.md) for feature details
3. Review the [design document](./.kiro/specs/chat-app/design.md) for architecture
4. Start implementing features according to [tasks.md](./.kiro/specs/chat-app/tasks.md)

## Running Tests

Backend tests:
```bash
cd backend
npm test
```

Frontend tests:
```bash
cd frontend
npm test
```

## Development Workflow

1. Make changes to code
2. Backend auto-reloads with nodemon
3. Frontend auto-reloads with Vite HMR
4. Run tests to verify changes
5. Commit your changes

Happy coding! 🚀
