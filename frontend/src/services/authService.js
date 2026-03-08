import api from './api';

const authService = {
  /**
   * Register a new user
   * @param {Object} userData - User registration data
   * @param {string} userData.email - User email
   * @param {string} userData.password - User password
   * @param {string} userData.displayName - User display name
   * @returns {Promise<Object>} User and access token
   */
  async register(userData) {
    const response = await api.post('/api/auth/register', userData);
    return response.data;
  },

  /**
   * Login with email and password
   * @param {Object} credentials - Login credentials
   * @param {string} credentials.email - User email
   * @param {string} credentials.password - User password
   * @returns {Promise<Object>} User and access token
   */
  async login(credentials) {
    const response = await api.post('/api/auth/login', credentials);
    return response.data;
  },

  /**
   * Refresh access token using refresh token from cookie
   * @returns {Promise<Object>} New access token
   */
  async refreshToken() {
    const response = await api.post('/api/auth/refresh');
    return response.data;
  },

  /**
   * Logout user and revoke refresh token
   * @returns {Promise<Object>} Logout confirmation
   */
  async logout() {
    const response = await api.post('/api/auth/logout');
    return response.data;
  },

  /**
   * Get current user information
   * @returns {Promise<Object>} Current user data
   */
  async getCurrentUser() {
    const response = await api.get('/api/users/me');
    return response.data.user;
  }
};

export default authService;
