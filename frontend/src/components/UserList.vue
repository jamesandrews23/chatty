<template>
  <div class="user-list">
    <div class="user-list-header">
      <h2>Users</h2>
      <button 
        class="refresh-button" 
        @click="loadUsers"
        :disabled="loading"
        title="Refresh user list"
      >
        ↻
      </button>
    </div>
    
    <div v-if="loading && users.length === 0" class="loading">
      Loading users...
    </div>
    
    <div v-else-if="error" class="error">
      {{ error }}
      <button @click="loadUsers" class="retry-button">Retry</button>
    </div>
    
    <div v-else-if="users.length === 0" class="empty">
      No users available
    </div>
    
    <ul v-else class="users">
      <li 
        v-for="user in users" 
        :key="user.id"
        class="user-item"
        :class="{ 
          active: activeConversation === user.id,
          online: isUserOnline(user.id)
        }"
        @click="selectUser(user)"
      >
        <div class="user-info">
          <div class="status-indicator" :class="{ online: isUserOnline(user.id) }"></div>
          <div class="user-details">
            <div class="user-name">{{ user.displayName }}</div>
            <div class="user-status">
              {{ isUserOnline(user.id) ? 'Online' : 'Offline' }}
            </div>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>

<script>
import { mapState, mapGetters } from 'vuex';
import api from '../services/api';

export default {
  name: 'UserList',
  
  data() {
    return {
      users: [],
      loading: false,
      error: null,
      refreshInterval: null
    };
  },
  
  computed: {
    ...mapState('chat', ['activeConversation']),
    ...mapGetters('chat', ['isUserOnline'])
  },
  
  mounted() {
    this.loadUsers();
    // Auto-refresh user list every 10 seconds
    this.refreshInterval = setInterval(() => {
      this.loadUsers();
    }, 10000);
  },
  
  beforeUnmount() {
    // Clear refresh interval
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  },
  
  methods: {
    /**
     * Load list of available users from API
     * Requirements 6.1: Display a list of available Users to chat with
     */
    async loadUsers() {
      this.loading = true;
      this.error = null;
      
      try {
        const response = await api.get('/api/users');
        this.users = response.data.users || response.data;
      } catch (error) {
        console.error('Failed to load users:', error);
        this.error = 'Failed to load users. Please try again.';
      } finally {
        this.loading = false;
      }
    },
    
    /**
     * Handle user selection for conversation
     * Requirements 6.5: Emit event when user is selected
     * @param {Object} user - Selected user object
     */
    selectUser(user) {
      // Emit event to parent component
      this.$emit('user-selected', user);
    }
  }
};
</script>

<style scoped>
.user-list {
  width: 300px;
  background: white;
  border-right: 1px solid #e0e0e0;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.user-list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e0e0e0;
}

.user-list-header h2 {
  margin: 0;
  font-size: 1.25rem;
  color: #333;
}

.refresh-button {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #667eea;
  padding: 0.25rem;
  transition: transform 0.3s;
}

.refresh-button:hover:not(:disabled) {
  transform: rotate(180deg);
}

.refresh-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.loading,
.error,
.empty {
  padding: 2rem 1.5rem;
  text-align: center;
  color: #666;
}

.error {
  color: #d32f2f;
}

.retry-button {
  margin-top: 1rem;
  padding: 0.5rem 1rem;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
}

.retry-button:hover {
  background: #5568d3;
}

.users {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  flex: 1;
}

.user-item {
  padding: 1rem 1.5rem;
  cursor: pointer;
  border-bottom: 1px solid #f0f0f0;
  transition: background-color 0.2s;
}

.user-item:hover {
  background-color: #f5f5f5;
}

.user-item.active {
  background-color: #e8eaf6;
}

.user-item.online {
  font-weight: 500;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.status-indicator {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #bdbdbd;
  flex-shrink: 0;
}

.status-indicator.online {
  background-color: #4caf50;
  box-shadow: 0 0 4px rgba(76, 175, 80, 0.5);
}

.user-details {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 1rem;
  color: #333;
  margin-bottom: 0.25rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-status {
  font-size: 0.85rem;
  color: #666;
}

.user-item.online .user-status {
  color: #4caf50;
}
</style>
