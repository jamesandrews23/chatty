<template>
  <div class="auth-view">
    <div class="auth-container">
      <h1>Chat App</h1>
      
      <!-- Mode Toggle -->
      <div class="mode-toggle">
        <button 
          type="button"
          :class="['toggle-button', { active: !isRegisterMode }]"
          @click="isRegisterMode = false"
        >
          Login
        </button>
        <button 
          type="button"
          :class="['toggle-button', { active: isRegisterMode }]"
          @click="isRegisterMode = true"
        >
          Register
        </button>
      </div>

      <!-- Login Form -->
      <form v-if="!isRegisterMode" @submit.prevent="handleLogin" class="auth-form">
        <div class="form-group">
          <label for="email">Email</label>
          <input
            id="email"
            v-model="email"
            type="email"
            placeholder="Enter your email"
            required
            @blur="validateEmail"
          />
          <span v-if="emailError" class="error-message">{{ emailError }}</span>
        </div>

        <div class="form-group">
          <label for="password">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="Enter your password"
            required
            @blur="validatePassword"
          />
          <span v-if="passwordError" class="error-message">{{ passwordError }}</span>
        </div>

        <button type="submit" class="submit-button" :disabled="isLoading">
          {{ isLoading ? 'Logging in...' : 'Login' }}
        </button>

        <div v-if="authError" class="error-message error-box">
          {{ authError }}
        </div>

        <!-- Social Media Login Buttons -->
        <div class="social-login-divider">
          <span>or continue with</span>
        </div>

        <div class="social-login-buttons">
          <button 
            type="button" 
            class="social-button google-button"
            @click="handleGoogleLogin"
            :disabled="isLoading"
          >
            <svg class="social-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Google
          </button>

          <button 
            type="button" 
            class="social-button facebook-button"
            @click="handleFacebookLogin"
            :disabled="isLoading"
          >
            <svg class="social-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" fill="#1877F2"/>
            </svg>
            Facebook
          </button>
        </div>
      </form>

      <!-- Registration Form -->
      <form v-else @submit.prevent="handleRegister" class="auth-form">
        <div class="form-group">
          <label for="register-email">Email</label>
          <input
            id="register-email"
            v-model="registerEmail"
            type="email"
            placeholder="Enter your email"
            required
            @blur="validateRegisterEmail"
          />
          <span v-if="registerEmailError" class="error-message">{{ registerEmailError }}</span>
        </div>

        <div class="form-group">
          <label for="register-password">Password</label>
          <input
            id="register-password"
            v-model="registerPassword"
            type="password"
            placeholder="Enter your password (min 8 characters)"
            required
            @blur="validateRegisterPassword"
          />
          <span v-if="registerPasswordError" class="error-message">{{ registerPasswordError }}</span>
        </div>

        <div class="form-group">
          <label for="display-name">Display Name</label>
          <input
            id="display-name"
            v-model="displayName"
            type="text"
            placeholder="Enter your display name"
            required
            @blur="validateDisplayName"
          />
          <span v-if="displayNameError" class="error-message">{{ displayNameError }}</span>
        </div>

        <button type="submit" class="submit-button" :disabled="isLoading">
          {{ isLoading ? 'Registering...' : 'Register' }}
        </button>

        <div v-if="authError" class="error-message error-box">
          {{ authError }}
        </div>

        <!-- Social Media Login Buttons -->
        <div class="social-login-divider">
          <span>or continue with</span>
        </div>

        <div class="social-login-buttons">
          <button 
            type="button" 
            class="social-button google-button"
            @click="handleGoogleLogin"
            :disabled="isLoading"
          >
            <svg class="social-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Google
          </button>

          <button 
            type="button" 
            class="social-button facebook-button"
            @click="handleFacebookLogin"
            :disabled="isLoading"
          >
            <svg class="social-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" fill="#1877F2"/>
            </svg>
            Facebook
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { mapActions } from 'vuex';

export default {
  name: 'AuthView',
  
  data() {
    return {
      // Mode toggle
      isRegisterMode: false,
      
      // Login form fields
      email: '',
      password: '',
      emailError: '',
      passwordError: '',
      
      // Registration form fields
      registerEmail: '',
      registerPassword: '',
      displayName: '',
      registerEmailError: '',
      registerPasswordError: '',
      displayNameError: '',
      
      // Common fields
      authError: '',
      isLoading: false
    };
  },
  
  methods: {
    ...mapActions('auth', ['login', 'register']),
    
    /**
     * Handle Google OAuth login
     * Requirements 2.2: Redirect to OAuth provider when user initiates social media login
     */
    handleGoogleLogin() {
      // Redirect to backend OAuth initiation endpoint
      const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      window.location.href = `${backendUrl}/api/auth/google`;
    },
    
    /**
     * Handle Facebook OAuth login
     * Requirements 2.2: Redirect to OAuth provider when user initiates social media login
     */
    handleFacebookLogin() {
      // Redirect to backend OAuth initiation endpoint
      const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      window.location.href = `${backendUrl}/api/auth/facebook`;
    },
    
    /**
     * Validate email format
     * Requirements 1.3: Email must follow standard email format
     */
    validateEmail() {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      
      if (!this.email) {
        this.emailError = 'Email is required';
        return false;
      }
      
      if (!emailRegex.test(this.email)) {
        this.emailError = 'Please enter a valid email address';
        return false;
      }
      
      this.emailError = '';
      return true;
    },
    
    /**
     * Validate password length
     * Requirements 1.4: Password must be at least 8 characters long
     */
    validatePassword() {
      if (!this.password) {
        this.passwordError = 'Password is required';
        return false;
      }
      
      if (this.password.length < 8) {
        this.passwordError = 'Password must be at least 8 characters long';
        return false;
      }
      
      this.passwordError = '';
      return true;
    },
    
    /**
     * Validate registration email format
     * Requirements 1.3: Email must follow standard email format
     */
    validateRegisterEmail() {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      
      if (!this.registerEmail) {
        this.registerEmailError = 'Email is required';
        return false;
      }
      
      if (!emailRegex.test(this.registerEmail)) {
        this.registerEmailError = 'Please enter a valid email address';
        return false;
      }
      
      this.registerEmailError = '';
      return true;
    },
    
    /**
     * Validate registration password length
     * Requirements 1.4: Password must be at least 8 characters long
     */
    validateRegisterPassword() {
      if (!this.registerPassword) {
        this.registerPasswordError = 'Password is required';
        return false;
      }
      
      if (this.registerPassword.length < 8) {
        this.registerPasswordError = 'Password must be at least 8 characters long';
        return false;
      }
      
      this.registerPasswordError = '';
      return true;
    },
    
    /**
     * Validate display name
     * Requirements 1.1: Display name is required for registration
     */
    validateDisplayName() {
      if (!this.displayName || this.displayName.trim() === '') {
        this.displayNameError = 'Display name is required';
        return false;
      }
      
      this.displayNameError = '';
      return true;
    },
    
    /**
     * Handle login form submission
     * Requirements 1.2: Authenticate user and create session
     * Requirements 1.5: Display error for invalid credentials
     */
    async handleLogin() {
      // Clear previous errors
      this.authError = '';
      
      // Validate form fields
      const isEmailValid = this.validateEmail();
      const isPasswordValid = this.validatePassword();
      
      if (!isEmailValid || !isPasswordValid) {
        return;
      }
      
      this.isLoading = true;
      
      try {
        // Dispatch login action
        await this.login({
          email: this.email,
          password: this.password
        });
        
        // Redirect to chat view on successful login
        this.$router.push('/chat');
      } catch (error) {
        // Display error message for invalid credentials
        // Requirements 1.5: Return authentication error for invalid credentials
        if (error.response) {
          const status = error.response.status;
          const message = error.response.data?.message || error.response.data?.error;
          
          if (status === 401) {
            this.authError = message || 'Invalid email or password';
          } else if (status === 429) {
            this.authError = 'Too many login attempts. Please try again later.';
          } else {
            this.authError = message || 'An error occurred during login. Please try again.';
          }
        } else if (error.request) {
          this.authError = 'Unable to connect to server. Please check your connection.';
        } else {
          this.authError = 'An unexpected error occurred. Please try again.';
        }
      } finally {
        this.isLoading = false;
      }
    },
    
    /**
     * Handle registration form submission
     * Requirements 1.1: Create new user account with valid email and password
     * Requirements 1.3: Validate email format
     * Requirements 1.4: Validate password length (min 8 characters)
     */
    async handleRegister() {
      // Clear previous errors
      this.authError = '';
      
      // Validate form fields
      const isEmailValid = this.validateRegisterEmail();
      const isPasswordValid = this.validateRegisterPassword();
      const isDisplayNameValid = this.validateDisplayName();
      
      if (!isEmailValid || !isPasswordValid || !isDisplayNameValid) {
        return;
      }
      
      this.isLoading = true;
      
      try {
        // Dispatch register action
        await this.register({
          email: this.registerEmail,
          password: this.registerPassword,
          displayName: this.displayName
        });
        
        // Redirect to chat view on successful registration
        this.$router.push('/chat');
      } catch (error) {
        // Handle registration errors
        if (error.response) {
          const status = error.response.status;
          const message = error.response.data?.message || error.response.data?.error;
          
          if (status === 409) {
            // Handle duplicate email error
            this.authError = message || 'An account with this email already exists';
          } else if (status === 400) {
            // Handle validation errors
            this.authError = message || 'Invalid registration data. Please check your inputs.';
          } else {
            this.authError = message || 'An error occurred during registration. Please try again.';
          }
        } else if (error.request) {
          this.authError = 'Unable to connect to server. Please check your connection.';
        } else {
          this.authError = 'An unexpected error occurred. Please try again.';
        }
      } finally {
        this.isLoading = false;
      }
    }
  }
};
</script>

<style scoped>
.auth-view {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 1rem;
}

.auth-container {
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
}

.auth-container h1 {
  text-align: center;
  margin-bottom: 1.5rem;
  color: #333;
}

.mode-toggle {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
  background: #f5f5f5;
  padding: 0.25rem;
  border-radius: 6px;
}

.toggle-button {
  flex: 1;
  padding: 0.5rem;
  background: transparent;
  border: none;
  border-radius: 4px;
  font-size: 0.95rem;
  font-weight: 500;
  color: #666;
  cursor: pointer;
  transition: all 0.3s;
}

.toggle-button.active {
  background: white;
  color: #667eea;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.toggle-button:hover:not(.active) {
  color: #333;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group label {
  font-weight: 500;
  color: #555;
  font-size: 0.9rem;
}

.form-group input {
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  transition: border-color 0.3s;
}

.form-group input:focus {
  outline: none;
  border-color: #667eea;
}

.form-group input:invalid {
  border-color: #e74c3c;
}

.error-message {
  color: #e74c3c;
  font-size: 0.85rem;
  margin-top: 0.25rem;
}

.error-box {
  padding: 0.75rem;
  background-color: #fee;
  border: 1px solid #e74c3c;
  border-radius: 4px;
  text-align: center;
  margin-top: 0.5rem;
}

.submit-button {
  padding: 0.75rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.3s;
}

.submit-button:hover:not(:disabled) {
  opacity: 0.9;
}

.submit-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.social-login-divider {
  position: relative;
  text-align: center;
  margin: 1rem 0;
}

.social-login-divider::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 1px;
  background: #ddd;
}

.social-login-divider span {
  position: relative;
  background: white;
  padding: 0 1rem;
  color: #999;
  font-size: 0.85rem;
}

.social-login-buttons {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.social-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s;
}

.social-button:hover:not(:disabled) {
  background: #f9f9f9;
  border-color: #ccc;
}

.social-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.social-icon {
  width: 20px;
  height: 20px;
}

.google-button {
  color: #333;
}

.facebook-button {
  color: #1877F2;
}
</style>
