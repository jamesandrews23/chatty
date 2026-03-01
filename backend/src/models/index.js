import sequelize from '../config/database.js';
import User from './User.js';
import Message from './Message.js';
import RefreshToken from './RefreshToken.js';

// Define model associations
User.hasMany(Message, {
  foreignKey: 'senderId',
  as: 'sentMessages'
});

User.hasMany(Message, {
  foreignKey: 'recipientId',
  as: 'receivedMessages'
});

Message.belongsTo(User, {
  foreignKey: 'senderId',
  as: 'sender'
});

Message.belongsTo(User, {
  foreignKey: 'recipientId',
  as: 'recipient'
});

User.hasMany(RefreshToken, {
  foreignKey: 'userId',
  as: 'refreshTokens'
});

RefreshToken.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

const db = {
  sequelize,
  Sequelize: sequelize.Sequelize,
  User,
  Message,
  RefreshToken
};

export default db;
