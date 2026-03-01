export async function up(queryInterface, Sequelize) {
  await queryInterface.createTable('users', {
    id: {
      type: Sequelize.UUID,
      defaultValue: Sequelize.UUIDV4,
      primaryKey: true
    },
    email: {
      type: Sequelize.STRING,
      allowNull: true,
      unique: true
    },
    passwordHash: {
      type: Sequelize.STRING,
      allowNull: true
    },
    displayName: {
      type: Sequelize.STRING,
      allowNull: false
    },
    authProvider: {
      type: Sequelize.ENUM('local', 'google', 'facebook'),
      allowNull: false,
      defaultValue: 'local'
    },
    oauthId: {
      type: Sequelize.STRING,
      allowNull: true
    },
    createdAt: {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
    },
    updatedAt: {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
    }
  });

  // Create unique index on email (where not null)
  await queryInterface.addIndex('users', ['email'], {
    unique: true,
    where: {
      email: { [Sequelize.Op.ne]: null }
    },
    name: 'users_email_unique'
  });

  // Create composite unique index on authProvider and oauthId (where oauthId not null)
  await queryInterface.addIndex('users', ['authProvider', 'oauthId'], {
    unique: true,
    where: {
      oauthId: { [Sequelize.Op.ne]: null }
    },
    name: 'users_auth_provider_oauth_id_unique'
  });
}

export async function down(queryInterface, Sequelize) {
  await queryInterface.dropTable('users');
}
