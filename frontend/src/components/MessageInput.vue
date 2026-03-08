<template>
  <div class="message-input">
    <div v-if="error" class="error-message">
      {{ error }}
    </div>
    
    <div class="input-container">
      <textarea
        ref="messageInput"
        v-model="messageText"
        @keydown.enter.exact.prevent="handleEnterKey"
        @input="handleInput"
        placeholder="Type a message..."
        rows="1"
        class="message-textarea"
        :disabled="!recipientId || sending"
      />
      
      <button
        @click="sendMessage"
        :disabled="!canSend"
        class="send-button"
        :class="{ 'sending': sending }"
      >
        <span v-if="sending">Sending...</span>
        <span v-else>Send</span>
      </button>
    </div>
  </div>
</template>

<script>
import { mapState } from 'vuex';

export default {
  name: 'MessageInput',
  
  props: {
    recipientId: {
      type: String,
      required: false,
      default: null
    }
  },
  
  data() {
    return {
      messageText: '',
      sending: false,
      error: null,
      typingTimeout: null,
      isTyping: false
    };
  },
  
  computed: {
    ...mapState('socket', ['connected']),
    
    /**
     * Check if message can be sent
     * Requirements 6.2, 6.3: Provide text input and send button
     */
    canSend() {
      return (
        this.messageText.trim().length > 0 &&
        this.recipientId &&
        this.connected &&
        !this.sending
      );
    }
  },
  
  watch: {
    /**
     * Clear input when recipient changes
     */
    recipientId() {
      this.messageText = '';
      this.error = null;
      this.stopTyping();
    }
  },
  
  methods: {
    /**
     * Handle Enter key press for message submission
     * Requirements 6.3: Handle Enter key for message submission
     */
    handleEnterKey() {
      if (this.canSend) {
        this.sendMessage();
      }
    },
    
    /**
     * Handle input changes and emit typing indicators
     * Requirements 6.3: Emit typing indicators while user is typing
     */
    handleInput() {
      if (!this.recipientId || !this.connected) return;
      
      // Start typing indicator if not already typing
      if (!this.isTyping) {
        this.startTyping();
      }
      
      // Reset typing timeout
      if (this.typingTimeout) {
        clearTimeout(this.typingTimeout);
      }
      
      // Stop typing indicator after 2 seconds of inactivity
      this.typingTimeout = setTimeout(() => {
        this.stopTyping();
      }, 2000);
    },
    
    /**
     * Start typing indicator
     */
    startTyping() {
      if (!this.isTyping && this.recipientId) {
        this.isTyping = true;
        this.$store.dispatch('socket/emit', {
          event: 'typing_start',
          data: { recipientId: this.recipientId }
        }).catch(error => {
          console.error('Failed to emit typing_start:', error);
        });
      }
    },
    
    /**
     * Stop typing indicator
     */
    stopTyping() {
      if (this.isTyping && this.recipientId) {
        this.isTyping = false;
        if (this.typingTimeout) {
          clearTimeout(this.typingTimeout);
          this.typingTimeout = null;
        }
        this.$store.dispatch('socket/emit', {
          event: 'typing_stop',
          data: { recipientId: this.recipientId }
        }).catch(error => {
          console.error('Failed to emit typing_stop:', error);
        });
      }
    },
    
    /**
     * Send message to recipient
     * Requirements 6.2, 6.3: Submit messages via send button
     */
    async sendMessage() {
      if (!this.canSend) return;
      
      const content = this.messageText.trim();
      
      // Validate message length
      if (content.length > 5000) {
        this.error = 'Message is too long (maximum 5000 characters)';
        return;
      }
      
      this.sending = true;
      this.error = null;
      
      // Stop typing indicator
      this.stopTyping();
      
      try {
        await this.$store.dispatch('chat/sendMessage', {
          recipientId: this.recipientId,
          content
        });
        
        // Clear input on success
        this.messageText = '';
        
        // Reset textarea height
        this.$nextTick(() => {
          if (this.$refs.messageInput) {
            this.$refs.messageInput.style.height = 'auto';
          }
        });
      } catch (error) {
        console.error('Failed to send message:', error);
        this.error = 'Failed to send message. Please try again.';
      } finally {
        this.sending = false;
      }
    }
  },
  
  beforeUnmount() {
    // Clean up typing indicator and timeout
    this.stopTyping();
  }
};
</script>

<style scoped>
.message-input {
  display: flex;
  flex-direction: column;
  background: white;
  border-top: 1px solid #e0e0e0;
  padding: 1rem;
}

.error-message {
  background: #ffebee;
  color: #d32f2f;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
}

.input-container {
  display: flex;
  gap: 0.75rem;
  align-items: flex-end;
}

.message-textarea {
  flex: 1;
  padding: 0.75rem 1rem;
  border: 1px solid #e0e0e0;
  border-radius: 24px;
  font-size: 1rem;
  font-family: inherit;
  resize: none;
  max-height: 120px;
  overflow-y: auto;
  transition: border-color 0.2s;
  line-height: 1.4;
}

.message-textarea:focus {
  outline: none;
  border-color: #667eea;
}

.message-textarea:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
  color: #999;
}

.message-textarea::placeholder {
  color: #999;
}

.send-button {
  padding: 0.75rem 1.5rem;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 24px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  min-width: 80px;
}

.send-button:hover:not(:disabled) {
  background: #5568d3;
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
}

.send-button:active:not(:disabled) {
  transform: translateY(0);
}

.send-button:disabled {
  background: #ccc;
  cursor: not-allowed;
  transform: none;
}

.send-button.sending {
  background: #999;
}

/* Scrollbar styling for textarea */
.message-textarea::-webkit-scrollbar {
  width: 6px;
}

.message-textarea::-webkit-scrollbar-track {
  background: transparent;
}

.message-textarea::-webkit-scrollbar-thumb {
  background: #ccc;
  border-radius: 3px;
}

.message-textarea::-webkit-scrollbar-thumb:hover {
  background: #999;
}
</style>
