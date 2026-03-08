<template>
  <div class="chat-view">
    <!-- User list sidebar -->
    <UserList @user-selected="handleUserSelected" />
    
    <div class="chat-container">
      <!-- Header with logout button -->
      <div class="chat-header">
        <div class="header-info">
          <h1 v-if="!selectedUser">Chat Interface</h1>
          <h1 v-else>{{ selectedUser.displayName }}</h1>
        </div>
        <button 
          class="logout-button" 
          @click="handleLogout"
          :disabled="isLoggingOut"
        >
          {{ isLoggingOut ? 'Logging out...' : 'Logout' }}
        </button>
      </div>
      
      <!-- Chat content area -->
      <div class="chat-content">
        <div v-if="!selectedUser" class="no-conversation">
          <div class="no-conversation-message">
            <h2>Welcome to Chat</h2>
            <p>Select a user from the list to start chatting</p>
          </div>
        </div>
        
        <div v-else class="conversation-area">
          <!-- Message list displays conversation history -->
          <MessageList :userId="selectedUser.id" />
          
          <!-- Message input for composing and sending messages -->
          <MessageInput :recipientId="selectedUser.id" />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapActions, mapState } from 'vuex';
import UserList from '../components/UserList.vue';
import MessageList from '../components/MessageList.vue';
import MessageInput from '../components/MessageInput.vue';

export default {
  name: 'ChatView',
  
  components: {
    UserList,
    MessageList,
    MessageInput
  },
  
  data() {
    return {
      isLoggingOut: false,
      selectedUser: null
    };
  },
  
  computed: {
    ...mapState('chat', ['activeConversation']),
    ...mapState('auth', ['accessToken'])
  },
  
  mounted() {
    // Connect Socket.IO client on component mount (after login)
    // Requirements 4.1, 7.1: Establish WebSocket connection with JWT
    if (this.accessToken) {
      this.connectSocket();
    }
    
    // Set up session expiration handler
    // Requirements 7.4: Handle session termination notification
    this.$store.watch(
      (state) => state.socket?.socket,
      (socket) => {
        if (socket) {
          socket.on('session_expired', this.handleSessionExpired);
        }
      },
      { immediate: true }
    );
  },
  
  beforeUnmount() {
    // Disconnect socket when component is destroyed
    this.disconnectSocket();
  },
  
  methods: {
    ...mapActions('auth', ['logout']),
    ...mapActions('chat', ['loadConversation']),
    ...mapActions('socket', ['connect', 'disconnect']),
    
    /**
     * Connect Socket.IO client with JWT token
     * Requirements 4.1, 7.1: Establish WebSocket connection
     */
    async connectSocket() {
      try {
        await this.connect(this.accessToken);
      } catch (error) {
        console.error('Failed to connect socket:', error);
      }
    },
    
    /**
     * Disconnect Socket.IO client
     * Requirements 7.2, 8.1: Terminate WebSocket connection
     */
    disconnectSocket() {
      this.disconnect();
    },
    
    /**
     * Handle session expiration
     * Requirements 7.4: Display notification and redirect to login
     */
    handleSessionExpired() {
      // Show alert to user
      alert('Your session has expired. Please login again.');
      
      // Clear auth state
      this.logout();
      
      // Redirect to login page
      this.$router.push('/login');
    },
    
    /**
     * Handle user selection from UserList component
     * Requirements 6.4: Display conversation history when user is selected
     * @param {Object} user - Selected user object
     */
    async handleUserSelected(user) {
      this.selectedUser = user;
      
      try {
        // Load conversation history with the selected user
        // Requirements 6.4: Load conversation history when user is selected
        await this.loadConversation(user.id);
      } catch (error) {
        console.error('Failed to load conversation:', error);
        // Error handling is done in the MessageList component
      }
    },
    
    /**
     * Handle logout button click
     * Requirements 8.1: Terminate chat session
     * Requirements 8.2: Clear authentication credentials from client
     * Requirements 8.3: Redirect to login page after logout
     * Requirements 7.2: Disconnect socket on logout
     */
    async handleLogout() {
      this.isLoggingOut = true;
      
      try {
        // Disconnect socket before logout
        // Requirements 7.2: Terminate WebSocket connection
        this.disconnectSocket();
        
        // Dispatch logout action to clear tokens and state
        // Requirements 8.1: Terminate session
        // Requirements 8.2: Clear authentication credentials
        await this.logout();
        
        // Redirect to login page after logout
        // Requirements 8.3: Redirect to login page
        this.$router.push('/login');
      } catch (error) {
        console.error('Logout error:', error);
        // Even if logout fails on backend, still redirect to login
        // This ensures user is logged out on the client side
        this.$router.push('/login');
      } finally {
        this.isLoggingOut = false;
      }
    }
  }
};
</script>

<style scoped>
.chat-view {
  display: flex;
  height: 100vh;
  background: #f5f5f5;
}

.chat-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  background: white;
  border-bottom: 1px solid #e0e0e0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  flex-shrink: 0;
}

.header-info h1 {
  margin: 0;
  font-size: 1.5rem;
  color: #333;
}

.logout-button {
  padding: 0.5rem 1.5rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.3s;
}

.logout-button:hover:not(:disabled) {
  opacity: 0.9;
}

.logout-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.chat-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.no-conversation {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: white;
}

.no-conversation-message {
  text-align: center;
  color: #666;
}

.no-conversation-message h2 {
  margin: 0 0 0.5rem 0;
  font-size: 1.5rem;
  color: #333;
}

.no-conversation-message p {
  margin: 0;
  font-size: 1rem;
}

.conversation-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>
