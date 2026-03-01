import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true,
    validate: {
      isEmail: {
        msg: 'Must be a valid email address'
      }
    }
  },
  passwordHash: {
    type: DataTypes.STRING,
    allowNull: true
  },
  displayName: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Display name cannot be empty'
      }
    }
  },
  authProvider: {
    type: DataTypes.ENUM('local', 'google', 'facebook'),
    allowNull: false,
    defaultValue: 'local'
  },
  oauthId: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  tableName: 'users',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['email'],
      where: {
        email: { [sequelize.Sequelize.Op.ne]: null }
      }
    },
    {
      unique: true,
      fields: ['authProvider', 'oauthId'],
      where: {
        oauthId: { [sequelize.Sequelize.Op.ne]: null }
      }
    }
  ],
  validate: {
    eitherLocalOrOAuth() {
      const hasLocal = this.email && this.passwordHash;
      const hasOAuth = this.authProvider !== 'local' && this.oauthId;
      
      if (!hasLocal && !hasOAuth) {
        throw new Error('User must have either email/password or OAuth credentials');
      }
    }
  }
});

export default User;
