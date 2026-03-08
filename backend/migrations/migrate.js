import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readdir } from 'fs/promises';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const sequelize = new Sequelize({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'chat_app',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  dialect: 'postgres',
  logging: console.log
});

async function createMigrationsTable() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getExecutedMigrations() {
  const [results] = await sequelize.query(
    'SELECT name FROM migrations ORDER BY id'
  );
  return results.map(row => row.name);
}

async function recordMigration(name) {
  await sequelize.query(
    'INSERT INTO migrations (name) VALUES (?)',
    { replacements: [name] }
  );
}

async function runMigrations() {
  try {
    await sequelize.authenticate();
    console.log('Database connection established successfully.');

    await createMigrationsTable();
    
    const executedMigrations = await getExecutedMigrations();
    console.log('Executed migrations:', executedMigrations);

    const files = await readdir(__dirname);
    const migrationFiles = files
      .filter(f => f.match(/^\d{3}-.*\.js$/) && f !== 'migrate.js')
      .sort();

    console.log('Found migration files:', migrationFiles);

    for (const file of migrationFiles) {
      if (executedMigrations.includes(file)) {
        console.log(`Skipping ${file} (already executed)`);
        continue;
      }

      console.log(`Running migration: ${file}`);
      const migrationPath = new URL(file, import.meta.url).href;
      const migration = await import(migrationPath);
      
      await migration.up(sequelize.getQueryInterface(), Sequelize);
      await recordMigration(file);
      
      console.log(`✓ ${file} completed`);
    }

    console.log('\nAll migrations completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

runMigrations();
