import authService from '../../services/authService';

export default {
  namespaced: true,
  
  state: {
    user: null,
    accessToken: null,
    isAuthenticated: false,
    loading: false,
    error: null
  },
  
  mutations: {
    SET_USER(state, user) {
      state.user = user;
      state.isAuthenticated = !!user;
    },
    SET_ACCESS_TOKEN(state, token) {
      state.accessToken = token;
      // Store token in localStorage for persistence across page refreshes
      // Access token in memory (Vuex) for runtime access
      if (token) {
        localStorage.setItem('accessToken', token);
      } else {
        localStorage.removeItem('accessToken');
      }
    },
    CLEAR_AUTH(state) {
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      // Clear access token from localStorage
      // Refresh token in httpOnly cookie is cleared by backend
      localStorage.removeItem('accessToken');
    },
    SET_LOADING(state, loading) {
      state.loading = loading;
    },
    SET_ERROR(state, error) {
      state.error = error;
    },
    CLEAR_ERROR(state) {
      state.error = null;
    }
  },
  
  actions: {
    /**
     * Login with email and password
     * @param {Object} context - Vuex action context
     * @param {Object} credentials - Login credentials
     * @param {string} credentials.email - User email
     * @param {string} credentials.password - User password
     */
    async login({ commit }, credentials) {
      commit('SET_LOADING', true);
      commit('CLEAR_ERROR');
      
      try {
        const { user, accessToken } = await authService.login(credentials);
        
        // Update state with user and token
        commit('SET_USER', user);
        commit('SET_ACCESS_TOKEN', accessToken);
        
        return { user, accessToken };
      } catch (error) {
        // Clear any existing auth state on login failure
        commit('CLEAR_AUTH');
        const errorMessage = error.response?.data?.error || error.message || 'Login failed';
        commit('SET_ERROR', errorMessage);
        // Throw the original error to preserve error.response for proper error handling
        throw error;
      } finally {
        commit('SET_LOADING', false);
      }
    },
    
    /**
     * Register a new user
     * @param {Object} context - Vuex action context
     * @param {Object} userData - User registration data
     * @param {string} userData.email - User email
     * @param {string} userData.password - User password
     * @param {string} userData.displayName - User display name
     */
    async register({ commit }, userData) {
      commit('SET_LOADING', true);
      commit('CLEAR_ERROR');
      
      try {
        const { user, accessToken } = await authService.register(userData);
        
        // Update state with user and token
        commit('SET_USER', user);
        commit('SET_ACCESS_TOKEN', accessToken);
        
        return { user, accessToken };
      } catch (error) {
        // Clear any existing auth state on registration failure
        commit('CLEAR_AUTH');
        const errorMessage = error.response?.data?.error || error.message || 'Registration failed';
        commit('SET_ERROR', errorMessage);
        // Throw the original error to preserve error.response for proper error handling
        throw error;
      } finally {
        commit('SET_LOADING', false);
      }
    },
    
    /**
     * Logout user and clear authentication state
     * @param {Object} context - Vuex action context
     */
    async logout({ commit }) {
      try {
        // Call backend to revoke refresh token
        await authService.logout();
      } catch (error) {
        // Log error but still clear local state
        console.error('Logout error:', error);
      } finally {
        // Always clear auth state on logout
        commit('CLEAR_AUTH');
      }
    },
    
    /**
     * Refresh access token using refresh token from cookie
     * @param {Object} context - Vuex action context
     */
    async refreshToken({ commit }) {
      try {
        const { accessToken } = await authService.refreshToken();
        
        // Update access token in state
        commit('SET_ACCESS_TOKEN', accessToken);
        
        return { accessToken };
      } catch (error) {
        // Clear auth state if refresh fails
        commit('CLEAR_AUTH');
        throw error;
      }
    },
    
    /**
     * Handle OAuth callback token
     * Requirements 2.3: Store OAuth token and fetch user data
     * @param {Object} context - Vuex action context
     * @param {string} token - Access token from OAuth callback
     */
    async setOAuthToken({ commit }, token) {
      try {
        // Set the access token
        commit('SET_ACCESS_TOKEN', token);
        
        // Fetch user data using the token
        const user = await authService.getCurrentUser();
        
        // Update state with user data
        commit('SET_USER', user);
        
        return { user, accessToken: token };
      } catch (error) {
        // Clear auth state if fetching user fails
        commit('CLEAR_AUTH');
        throw error;
      }
    }
  },
  
  getters: {
    isAuthenticated: state => state.isAuthenticated,
    currentUser: state => state.user,
    accessToken: state => state.accessToken,
    loading: state => state.loading,
    error: state => state.error
  }
};
