import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const sequelize = new Sequelize({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'chat_app',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  pool: {
    max: parseInt(process.env.DB_POOL_MAX || '20'), // Maximum 20 connections
    min: parseInt(process.env.DB_POOL_MIN || '5'),  // Minimum 5 connections
    acquire: 30000, // Maximum time (ms) to acquire connection before throwing error
    idle: 10000,    // Maximum time (ms) a connection can be idle before being released
    evict: 1000     // Time interval (ms) to run eviction to remove idle connections
  },
  retry: {
    max: 3 // Retry failed connections up to 3 times
  }
});

// Connection health check
export async function checkDatabaseHealth() {
  try {
    await sequelize.authenticate();
    return { healthy: true, message: 'Database connection is healthy' };
  } catch (error) {
    console.error('Database health check failed:', error);
    return { healthy: false, message: error.message };
  }
}

// Graceful shutdown
export async function closeDatabaseConnection() {
  try {
    await sequelize.close();
    console.log('Database connection closed gracefully');
  } catch (error) {
    console.error('Error closing database connection:', error);
  }
}

export default sequelize;
