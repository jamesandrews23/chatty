export async function up(queryInterface, Sequelize) {
  await queryInterface.createTable('refresh_tokens', {
    id: {
      type: Sequelize.UUID,
      defaultValue: Sequelize.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: Sequelize.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE'
    },
    token: {
      type: Sequelize.STRING,
      allowNull: false,
      unique: true
    },
    expiresAt: {
      type: Sequelize.DATE,
      allowNull: false
    },
    createdAt: {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
    }
  });

  // Create unique index on token
  await queryInterface.addIndex('refresh_tokens', ['token'], {
    unique: true,
    name: 'refresh_tokens_token_unique'
  });

  // Create index on userId for user token lookup
  await queryInterface.addIndex('refresh_tokens', ['userId'], {
    name: 'refresh_tokens_user_id'
  });

  // Create index on expiresAt for cleanup queries
  await queryInterface.addIndex('refresh_tokens', ['expiresAt'], {
    name: 'refresh_tokens_expires_at'
  });
}

export async function down(queryInterface, Sequelize) {
  await queryInterface.dropTable('refresh_tokens');
}
