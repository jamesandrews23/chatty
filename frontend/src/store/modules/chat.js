export default {
  namespaced: true,
  
  state: {
    conversations: {},
    activeConversation: null,
    onlineUsers: []
  },
  
  mutations: {
    SET_CONVERSATION(state, { userId, messages }) {
      state.conversations[userId] = messages;
    },
    ADD_MESSAGE(state, { userId, message }) {
      if (!state.conversations[userId]) {
        state.conversations[userId] = [];
      }
      state.conversations[userId].push(message);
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
    }
  },
  
  actions: {
    async loadConversation({ commit }, userId) {
      // TODO: Implement conversation loading
      throw new Error('Not implemented');
    },
    
    async sendMessage({ commit }, message) {
      // TODO: Implement message sending
      throw new Error('Not implemented');
    },
    
    receiveMessage({ commit }, message) {
      const userId = message.senderId;
      commit('ADD_MESSAGE', { userId, message });
    },
    
    updateOnlineUsers({ commit }, users) {
      commit('SET_ONLINE_USERS', users);
    }
  },
  
  getters: {
    activeConversation: state => {
      if (!state.activeConversation) return [];
      return state.conversations[state.activeConversation] || [];
    },
    onlineUsers: state => state.onlineUsers,
    isUserOnline: state => userId => state.onlineUsers.includes(userId)
  }
};
