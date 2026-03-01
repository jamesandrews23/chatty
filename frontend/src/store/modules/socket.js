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
    connect({ commit }, token) {
      // TODO: Implement socket connection
      throw new Error('Not implemented');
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
      }
    }
  },
  
  getters: {
    isConnected: state => state.connected
  }
};
