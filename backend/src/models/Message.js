import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Message = sequelize.define('Message', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  senderId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  },
  recipientId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Message content cannot be empty'
      },
      len: {
        args: [1, 5000],
        msg: 'Message content must be between 1 and 5000 characters'
      }
    }
  },
  deliveredAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  readAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'messages',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      fields: ['senderId', 'recipientId', 'createdAt']
    },
    {
      fields: ['recipientId', 'senderId', 'createdAt']
    },
    {
      fields: ['createdAt']
    }
  ],
  validate: {
    senderNotRecipient() {
      if (this.senderId === this.recipientId) {
        throw new Error('Sender and recipient cannot be the same user');
      }
    }
  }
});

export default Message;
