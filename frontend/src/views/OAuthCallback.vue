<template>
  <div class="oauth-callback">
    <div class="callback-container">
      <div v-if="isProcessing" class="processing">
        <div class="spinner"></div>
        <p>Completing authentication...</p>
      </div>
      
      <div v-else-if="error" class="error-container">
        <div class="error-icon">⚠️</div>
        <h2>Authentication Failed</h2>
        <p class="error-message">{{ error }}</p>
        <button @click="redirectToLogin" class="retry-button">
          Return to Login
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { mapActions } from 'vuex';

export default {
  name: 'OAuthCallback',
  
  data() {
    return {
      isProcessing: true,
      error: null
    };
  },
  
  /**
   * Handle OAuth callback when component is mounted
   * Requirements 2.3: Create or retrieve user account and establish session
   * Requirements 2.4: Display error if OAuth provider returns error
   */
  async mounted() {
    await this.handleOAuthCallback();
  },
  
  methods: {
    ...mapActions('auth', ['setOAuthToken']),
    
    /**
     * Process OAuth callback and handle token storage
     * Requirements 2.3: Handle OAuth callback and token storage
     * Requirements 2.4: Display authentication error if OAuth fails
     */
    async handleOAuthCallback() {
      try {
        // Get URL parameters
        const urlParams = new URLSearchParams(window.location.search);
        const token = urlParams.get('token');
        const error = urlParams.get('error');
        
        // Check for OAuth error
        if (error) {
          this.handleOAuthError(error);
          return;
        }
        
        // Check if token is present
        if (!token) {
          this.error = 'No authentication token received. Please try again.';
          this.isProcessing = false;
          return;
        }
        
        // Store the token and fetch user data
        await this.setOAuthToken(token);
        
        // Redirect to chat view on success
        this.$router.push('/chat');
      } catch (error) {
        console.error('OAuth callback error:', error);
        this.error = error.message || 'An unexpected error occurred during authentication.';
        this.isProcessing = false;
      }
    },
    
    /**
     * Handle OAuth error from provider
     * Requirements 2.4: Display authentication error message
     */
    handleOAuthError(errorCode) {
      const errorMessages = {
        'oauth_failed': 'Authentication with the provider failed. Please try again.',
        'access_denied': 'You denied access to your account. Please try again if you want to login.',
        'server_error': 'The authentication server encountered an error. Please try again later.'
      };
      
      this.error = errorMessages[errorCode] || 'An error occurred during authentication. Please try again.';
      this.isProcessing = false;
    },
    
    /**
     * Redirect user back to login page
     */
    redirectToLogin() {
      this.$router.push('/login');
    }
  }
};
</script>

<style scoped>
.oauth-callback {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 1rem;
}

.callback-container {
  background: white;
  padding: 3rem 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
  text-align: center;
}

.processing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.spinner {
  width: 50px;
  height: 50px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.processing p {
  color: #666;
  font-size: 1rem;
  margin: 0;
}

.error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.error-icon {
  font-size: 3rem;
}

.error-container h2 {
  color: #333;
  margin: 0;
  font-size: 1.5rem;
}

.error-message {
  color: #666;
  margin: 0;
  line-height: 1.5;
}

.retry-button {
  margin-top: 1rem;
  padding: 0.75rem 1.5rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.3s;
}

.retry-button:hover {
  opacity: 0.9;
}
</style>
