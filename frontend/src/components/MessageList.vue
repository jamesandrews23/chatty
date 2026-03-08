<template>
  <div class="message-list" ref="messageListContainer">
    <div v-if="loading" class="loading">
      Loading messages...
    </div>
    
    <div v-else-if="error" class="error">
      {{ error }}
    </div>
    
    <div v-else-if="messages.length === 0" class="empty">
      No messages yet. Start the conversation!
    </div>
    
    <div v-else class="messages-container" ref="messagesContainer">
      <div 
        v-for="message in messages" 
        :key="message.id || message.createdAt"
        class="message"
        :class="{ 'own-message': isOwnMessage(message) }"
      >
        <div class="message-header">
          <span class="sender-name">{{ getSenderName(message) }}</span>
          <span class="timestamp">{{ formatTimestamp(message.createdAt) }}</span>
        </div>
        <div class="message-content">{{ message.content }}</div>
      </div>
      
      <!-- Typing indicator -->
      <div v-if="isOtherUserTyping" class="typing-indicator">
        <div class="typing-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapState, mapGetters } from 'vuex';

export default {
  name: 'MessageList',
  
  props: {
    userId: {
      type: String,
      required: false,
      default: null
    }
  },
  
  data() {
    return {
      loading: false,
      error: null,
      shouldAutoScroll: true
    };
  },
  
  computed: {
    ...mapState('auth', ['user']),
    ...mapGetters('chat', ['activeConversation']),
    ...mapState('chat', { typingUsers: state => state.typingUsers || {} }),
    
    /**
     * Get messages for the active conversation
     * Requirements 4.3: Display messages in chronological order
     */
    messages() {
      return this.activeConversation || [];
    },
    
    /**
     * Check if the other user is typing
     */
    isOtherUserTyping() {
      if (!this.userId) return false;
      return this.typingUsers[this.userId] === true;
    }
  },
  
  watch: {
    /**
     * Watch for new messages and auto-scroll
     * Requirements: Auto-scroll to latest message when new message arrives
     */
    messages: {
      handler(newMessages, oldMessages) {
        if (newMessages.length > (oldMessages?.length || 0)) {
          this.$nextTick(() => {
            this.scrollToBottom();
          });
        }
      },
      deep: true
    },
    
    /**
     * Watch for conversation changes
     */
    userId: {
      immediate: true,
      handler(newUserId) {
        if (newUserId) {
          this.loadConversation(newUserId);
        }
      }
    }
  },
  
  mounted() {
    // Set up scroll listener to detect manual scrolling
    const container = this.$refs.messagesContainer;
    if (container) {
      container.addEventListener('scroll', this.handleScroll);
    }
  },
  
  beforeUnmount() {
    // Clean up scroll listener
    const container = this.$refs.messagesContainer;
    if (container) {
      container.removeEventListener('scroll', this.handleScroll);
    }
  },
  
  methods: {
    /**
     * Load conversation history for a user
     * Requirements 5.2: Retrieve message history
     */
    async loadConversation(userId) {
      if (!userId) return;
      
      this.loading = true;
      this.error = null;
      
      try {
        await this.$store.dispatch('chat/loadConversation', userId);
        
        // Scroll to bottom after loading
        this.$nextTick(() => {
          this.scrollToBottom(true);
        });
      } catch (error) {
        console.error('Failed to load conversation:', error);
        this.error = 'Failed to load messages. Please try again.';
      } finally {
        this.loading = false;
      }
    },
    
    /**
     * Check if message is from current user
     */
    isOwnMessage(message) {
      return this.user && message.senderId === this.user.id;
    },
    
    /**
     * Get sender display name
     * Requirements 4.4: Show sender's identity for each message
     */
    getSenderName(message) {
      if (this.isOwnMessage(message)) {
        return 'You';
      }
      // Check multiple possible locations for the sender name
      return message.senderName || 
             message.sender?.displayName || 
             message.displayName || 
             'Unknown';
    },
    
    /**
     * Format timestamp for display
     * Requirements 4.4: Show timestamp for each message
     */
    formatTimestamp(timestamp) {
      if (!timestamp) return '';
      
      const date = new Date(timestamp);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      
      // Less than 1 minute ago
      if (diffMins < 1) {
        return 'Just now';
      }
      
      // Less than 1 hour ago
      if (diffMins < 60) {
        return `${diffMins}m ago`;
      }
      
      // Less than 24 hours ago
      if (diffHours < 24) {
        return `${diffHours}h ago`;
      }
      
      // Less than 7 days ago
      if (diffDays < 7) {
        return `${diffDays}d ago`;
      }
      
      // Format as date
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    },
    
    /**
     * Scroll to bottom of message list
     * Requirements: Auto-scroll to latest message
     */
    scrollToBottom(force = false) {
      if (!this.shouldAutoScroll && !force) return;
      
      const container = this.$refs.messagesContainer;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    },
    
    /**
     * Handle manual scrolling to disable auto-scroll
     */
    handleScroll() {
      const container = this.$refs.messagesContainer;
      if (!container) return;
      
      // Check if user has scrolled away from bottom
      const isAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 50;
      this.shouldAutoScroll = isAtBottom;
    }
  }
};
</script>

<style scoped>
.message-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #f5f5f5;
  overflow: hidden;
}

.loading,
.error,
.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #666;
  font-size: 1rem;
}

.error {
  color: #d32f2f;
}

.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.message {
  display: flex;
  flex-direction: column;
  max-width: 70%;
  animation: fadeIn 0.2s ease-in;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message.own-message {
  align-self: flex-end;
}

.message-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.25rem;
  gap: 0.5rem;
}

.sender-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: #667eea;
}

.own-message .sender-name {
  color: #4caf50;
}

.timestamp {
  font-size: 0.75rem;
  color: #999;
  white-space: nowrap;
}

.message-content {
  background: white;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  word-wrap: break-word;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
  color: #333;
  line-height: 1.4;
}

.own-message .message-content {
  background: #667eea;
  color: white;
}

/* Scrollbar styling */
.messages-container::-webkit-scrollbar {
  width: 8px;
}

.messages-container::-webkit-scrollbar-track {
  background: #f0f0f0;
}

.messages-container::-webkit-scrollbar-thumb {
  background: #ccc;
  border-radius: 4px;
}

.messages-container::-webkit-scrollbar-thumb:hover {
  background: #999;
}

/* Typing indicator */
.typing-indicator {
  display: flex;
  align-items: center;
  max-width: 70%;
  padding: 0.75rem 1rem;
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
  animation: fadeIn 0.2s ease-in;
}

.typing-dots {
  display: flex;
  gap: 4px;
  align-items: center;
}

.typing-dots span {
  width: 8px;
  height: 8px;
  background: #999;
  border-radius: 50%;
  animation: typingDot 1.4s infinite;
}

.typing-dots span:nth-child(1) {
  animation-delay: 0s;
}

.typing-dots span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-dots span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typingDot {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.7;
  }
  30% {
    transform: translateY(-10px);
    opacity: 1;
  }
}
</style>
