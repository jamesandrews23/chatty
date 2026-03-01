export async function up(queryInterface, Sequelize) {
  await queryInterface.createTable('messages', {
    id: {
      type: Sequelize.UUID,
      defaultValue: Sequelize.UUIDV4,
      primaryKey: true
    },
    senderId: {
      type: Sequelize.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE'
    },
    recipientId: {
      type: Sequelize.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE'
    },
    content: {
      type: Sequelize.TEXT,
      allowNull: false
    },
    deliveredAt: {
      type: Sequelize.DATE,
      allowNull: true
    },
    readAt: {
      type: Sequelize.DATE,
      allowNull: true
    },
    createdAt: {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
    }
  });

  // Create composite index for conversation queries (sender -> recipient)
  await queryInterface.addIndex('messages', ['senderId', 'recipientId', 'createdAt'], {
    name: 'messages_sender_recipient_created'
  });

  // Create composite index for reverse conversation queries (recipient -> sender)
  await queryInterface.addIndex('messages', ['recipientId', 'senderId', 'createdAt'], {
    name: 'messages_recipient_sender_created'
  });

  // Create index on createdAt for chronological ordering
  await queryInterface.addIndex('messages', ['createdAt'], {
    name: 'messages_created_at'
  });

  // Add check constraint for content length (1-5000 characters)
  await queryInterface.sequelize.query(`
    ALTER TABLE messages
    ADD CONSTRAINT messages_content_length_check
    CHECK (LENGTH(content) >= 1 AND LENGTH(content) <= 5000)
  `);

  // Add check constraint to prevent self-messaging
  await queryInterface.sequelize.query(`
    ALTER TABLE messages
    ADD CONSTRAINT messages_sender_not_recipient_check
    CHECK ("senderId" != "recipientId")
  `);
}

export async function down(queryInterface, Sequelize) {
  await queryInterface.dropTable('messages');
}
