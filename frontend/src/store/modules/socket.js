import { io } from 'socket.io-client';

export default {
  namespaced: true,
  
  state: {
    connected: false,
    socket: null
  },
  
  mutations: {
    SET_CONNECTED(state, connected) {
      state.connected = connected;
    },
    SET_SOCKET(state, socket) {
      state.socket = socket;
    }
  },
  
  actions: {
    connect({ commit, dispatch, state }, token) {
      // Disconnect existing socket if any
      if (state.socket) {
        state.socket.disconnect();
        commit('SET_SOCKET', null);
        commit('SET_CONNECTED', false);
      }
      
      // Create socket connection with JWT token in auth
      const socket = io(import.meta.env.VITE_API_URL || 'http://localhost:3000', {
        auth: {
          token
        }
      });

      // Handle connection success
      socket.on('connect', () => {
        commit('SET_CONNECTED', true);
        
        // Retry failed messages when connection is restored
        dispatch('chat/retryFailedMessages', null, { root: true });
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        commit('SET_CONNECTED', false);
      });

      // Handle connection errors
      socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error);
        commit('SET_CONNECTED', false);
      });

      // Listen for initial online users list
      socket.on('online_users', (data) => {
        dispatch('chat/updateOnlineUsers', data.users, { root: true });
      });

      // Listen for incoming messages
      // Requirements 4.1, 4.2: Receive messages in real-time
      socket.on('new_message', (message) => {
        dispatch('chat/receiveMessage', message, { root: true });
      });

      // Listen for user presence events
      // Requirements 6.5: Track online/offline status
      socket.on('user_online', (data) => {
        dispatch('chat/updateUserStatus', { userId: data.userId, online: true }, { root: true });
      });

      socket.on('user_offline', (data) => {
        dispatch('chat/updateUserStatus', { userId: data.userId, online: false }, { root: true });
      });

      // Listen for typing indicators
      socket.on('typing_indicator', (data) => {
        // Dispatch to chat module to handle typing indicator
        dispatch('chat/handleTypingIndicator', data, { root: true });
      });

      // Listen for session expiration
      // Requirements 7.4: Handle session termination notification
      socket.on('session_expired', () => {
        // Notify user and redirect to login
        dispatch('handleSessionExpired', null, { root: true });
      });

      // Listen for error events
      socket.on('error', (error) => {
        console.error('Socket error:', error);
      });

      // Store socket instance
      commit('SET_SOCKET', socket);

      return socket;
    },
    
    disconnect({ commit, state }) {
      if (state.socket) {
        state.socket.disconnect();
        commit('SET_SOCKET', null);
        commit('SET_CONNECTED', false);
      }
    },
    
    emit({ state }, { event, data }) {
      if (state.socket && state.connected) {
        state.socket.emit(event, data);
      } else {
        throw new Error('Socket not connected');
      }
    }
  },
  
  getters: {
    isConnected: state => state.connected
  }
};
