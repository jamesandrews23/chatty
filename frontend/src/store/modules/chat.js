import api from '../../services/api';

export default {
  namespaced: true,
  
  state: {
    conversations: {},
    activeConversation: null,
    onlineUsers: [],
    loading: false,
    error: null,
    failedMessages: [], // Queue for failed messages
    retrying: false
  },
  
  mutations: {
    SET_CONVERSATION(state, { userId, messages }) {
      state.conversations = {
        ...state.conversations,
        [userId]: messages
      };
    },
    ADD_MESSAGE(state, { userId, message }) {
      const currentMessages = state.conversations[userId] || [];
      state.conversations = {
        ...state.conversations,
        [userId]: [...currentMessages, message]
      };
    },
    SET_ACTIVE_CONVERSATION(state, userId) {
      state.activeConversation = userId;
    },
    SET_ONLINE_USERS(state, users) {
      state.onlineUsers = users;
    },
    UPDATE_USER_STATUS(state, { userId, online }) {
      const index = state.onlineUsers.indexOf(userId);
      if (online && index === -1) {
        state.onlineUsers.push(userId);
      } else if (!online && index !== -1) {
        state.onlineUsers.splice(index, 1);
      }
    },
    SET_TYPING_STATUS(state, { userId, isTyping }) {
      if (!state.typingUsers) {
        state.typingUsers = {};
      }
      if (isTyping) {
        state.typingUsers[userId] = true;
      } else {
        delete state.typingUsers[userId];
      }
    },
    SET_LOADING(state, loading) {
      state.loading = loading;
    },
    SET_ERROR(state, error) {
      state.error = error;
    },
    CLEAR_ERROR(state) {
      state.error = null;
    },
    ADD_FAILED_MESSAGE(state, message) {
      state.failedMessages.push(message);
    },
    REMOVE_FAILED_MESSAGE(state, messageId) {
      state.failedMessages = state.failedMessages.filter(m => m.id !== messageId);
    },
    CLEAR_FAILED_MESSAGES(state) {
      state.failedMessages = [];
    },
    SET_RETRYING(state, retrying) {
      state.retrying = retrying;
    }
  },
  
  actions: {
    /**
     * Load conversation history with a specific user
     * Requirements 5.2: Retrieve message history from the server
     * @param {Object} context - Vuex action context
     * @param {string} userId - ID of the user to load conversation with
     */
    async loadConversation({ commit, rootState }, userId) {
      commit('SET_LOADING', true);
      commit('CLEAR_ERROR');
      
      try {
        // Fetch conversation history from API
        const response = await api.get(`/api/messages/${userId}`);
        // Extract messages array from response (API returns { messages, pagination })
        const messages = response.data.messages || response.data;
        
        // Store conversation in state
        commit('SET_CONVERSATION', { userId, messages });
        
        // Set as active conversation
        commit('SET_ACTIVE_CONVERSATION', userId);
        
        return messages;
      } catch (error) {
        const errorMessage = error.response?.data?.error || error.message || 'Failed to load conversation';
        console.error('Failed to load conversation:', errorMessage);
        commit('SET_ERROR', errorMessage);
        throw new Error(errorMessage);
      } finally {
        commit('SET_LOADING', false);
      }
    },
    
    /**
     * Send a message to another user via Socket.IO
     * Requirements 3.1: Send messages through the chat system
     * Requirements 3.5: Notify user of delivery failure
     * @param {Object} context - Vuex action context
     * @param {Object} messageData - Message data
     * @param {string} messageData.recipientId - ID of the recipient user
     * @param {string} messageData.content - Message content
     */
    async sendMessage({ commit, rootState, dispatch }, { recipientId, content }) {
      commit('CLEAR_ERROR');
      
      console.log('[sendMessage] Starting to send message to:', recipientId);
      
      return new Promise((resolve, reject) => {
        try {
          // Get socket from socket module
          const socket = rootState.socket.socket;
          
          if (!socket || !socket.connected) {
            const error = new Error('Not connected to chat server. Please check your connection.');
            commit('SET_ERROR', error.message);
            console.error('[sendMessage] Socket not connected');
            
            // Queue message for retry
            const failedMessage = {
              id: Date.now().toString(),
              recipientId,
              content,
              senderId: rootState.auth.user.id,
              createdAt: new Date().toISOString(),
              attempts: 0
            };
            commit('ADD_FAILED_MESSAGE', failedMessage);
            
            reject(error);
            return;
          }
          
          // Create message object
          const message = {
            recipientId,
            content,
            senderId: rootState.auth.user.id,
            createdAt: new Date().toISOString()
          };
          
          console.log('[sendMessage] Emitting send_message event with:', message);
          
          let timeoutId;
          let callbackReceived = false;
          
          // Set a timeout for the acknowledgment
          timeoutId = setTimeout(() => {
            if (!callbackReceived) {
              console.error('[sendMessage] Timeout waiting for callback');
              const error = new Error('Message send timeout. Please try again.');
              commit('SET_ERROR', error.message);
              
              // Queue message for retry
              const failedMessage = {
                id: Date.now().toString(),
                ...message,
                attempts: 0
              };
              commit('ADD_FAILED_MESSAGE', failedMessage);
              
              reject(error);
            }
          }, 5000);
          
          // Emit message through socket with acknowledgment
          // Requirements 3.5: Handle send failure errors
          socket.emit('send_message', message, (response) => {
            callbackReceived = true;
            clearTimeout(timeoutId);
            
            console.log('[sendMessage] Received callback response:', response);
            
            if (response && response.error) {
              // Server returned an error
              const errorMessage = response.error;
              commit('SET_ERROR', errorMessage);
              console.error('[sendMessage] Server error:', errorMessage);
              
              // Queue message for retry if it's a temporary error
              if (errorMessage.includes('timeout') || errorMessage.includes('connection')) {
                const failedMessage = {
                  id: Date.now().toString(),
                  ...message,
                  attempts: 0
                };
                commit('ADD_FAILED_MESSAGE', failedMessage);
              }
              
              reject(new Error(errorMessage));
            } else if (response && response.success) {
              // Message sent successfully
              console.log('[sendMessage] Message sent successfully');
              // Optimistically add message to local state
              commit('ADD_MESSAGE', { userId: recipientId, message: response.message || message });
              resolve(response.message || message);
            } else {
              // Unexpected response format
              console.error('[sendMessage] Unexpected response format:', response);
              const error = new Error('Unexpected server response');
              commit('SET_ERROR', error.message);
              reject(error);
            }
          });
          
        } catch (error) {
          const errorMessage = error.message || 'Failed to send message';
          console.error('Failed to send message:', errorMessage);
          commit('SET_ERROR', errorMessage);
          reject(new Error(errorMessage));
        }
      });
    },
    
    /**
     * Retry sending failed messages
     * Requirements 3.5: Queue failed messages and retry when connection is restored
     * @param {Object} context - Vuex action context
     */
    async retryFailedMessages({ state, commit, dispatch, rootState }) {
      if (state.retrying || state.failedMessages.length === 0) {
        return;
      }
      
      commit('SET_RETRYING', true);
      commit('CLEAR_ERROR');
      
      const socket = rootState.socket.socket;
      
      if (!socket || !socket.connected) {
        commit('SET_ERROR', 'Cannot retry messages: not connected to server');
        commit('SET_RETRYING', false);
        return;
      }
      
      const messagesToRetry = [...state.failedMessages];
      let successCount = 0;
      let failCount = 0;
      
      for (const message of messagesToRetry) {
        // Skip messages that have been retried too many times
        if (message.attempts >= 3) {
          commit('REMOVE_FAILED_MESSAGE', message.id);
          failCount++;
          continue;
        }
        
        try {
          await dispatch('sendMessage', {
            recipientId: message.recipientId,
            content: message.content
          });
          
          // Remove from failed queue on success
          commit('REMOVE_FAILED_MESSAGE', message.id);
          successCount++;
        } catch (error) {
          // Increment attempt count
          message.attempts++;
          failCount++;
        }
      }
      
      commit('SET_RETRYING', false);
      
      if (successCount > 0) {
        console.log(`Successfully sent ${successCount} queued messages`);
      }
      
      if (failCount > 0 && state.failedMessages.length > 0) {
        commit('SET_ERROR', `${state.failedMessages.length} messages still pending. Will retry when connection is stable.`);
      }
    },
    
    /**
     * Handle incoming message from Socket.IO
     * Requirements 4.1, 4.2: Receive and display messages in real-time
     * @param {Object} context - Vuex action context
     * @param {Object} message - Received message object
     */
    receiveMessage({ commit }, message) {
      const userId = message.senderId;
      commit('ADD_MESSAGE', { userId, message });
    },
    
    /**
     * Update the list of online users
     * Requirements 6.5: Track and display online user status
     * @param {Object} context - Vuex action context
     * @param {Array} users - Array of online user IDs
     */
    updateOnlineUsers({ commit }, users) {
      commit('SET_ONLINE_USERS', users);
    },
    
    /**
     * Update individual user online/offline status
     * Requirements 6.5: Track online/offline status changes
     * @param {Object} context - Vuex action context
     * @param {Object} data - User status data
     * @param {string} data.userId - User ID
     * @param {boolean} data.online - Online status
     */
    updateUserStatus({ commit }, { userId, online }) {
      commit('UPDATE_USER_STATUS', { userId, online });
    },
    
    /**
     * Handle typing indicator events
     * @param {Object} context - Vuex action context
     * @param {Object} data - Typing indicator data
     * @param {string} data.userId - User ID who is typing
     * @param {boolean} data.isTyping - Whether user is typing
     */
    handleTypingIndicator({ commit }, { userId, isTyping }) {
      commit('SET_TYPING_STATUS', { userId, isTyping });
    }
  },
  
  getters: {
    activeConversation: state => {
      if (!state.activeConversation) return [];
      return state.conversations[state.activeConversation] || [];
    },
    onlineUsers: state => state.onlineUsers,
    isUserOnline: state => userId => state.onlineUsers.includes(userId),
    loading: state => state.loading,
    error: state => state.error,
    failedMessages: state => state.failedMessages,
    hasFailedMessages: state => state.failedMessages.length > 0,
    retrying: state => state.retrying
  }
};
