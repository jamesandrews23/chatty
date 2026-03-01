import sequelize from '../config/database.js';

// Placeholder for model imports
// Models will be defined in separate files and imported here

const db = {
  sequelize,
  Sequelize: sequelize.Sequelize
};

export default db;
