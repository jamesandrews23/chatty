import { describe, it, expect, vi, beforeEach } from 'vitest';
import auth from '../../src/store/modules/auth';
import authService from '../../src/services/authService';

// Mock the authService
vi.mock('../../src/services/authService', () => ({
  default: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshToken: vi.fn(),
    getCurrentUser: vi.fn()
  }
}));

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn()
};
global.localStorage = localStorageMock;

describe('Auth Vuex Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  describe('State', () => {
    it('should have initial state with null user and token', () => {
      expect(auth.state.user).toBeNull();
      expect(auth.state.accessToken).toBeNull();
      expect(auth.state.isAuthenticated).toBe(false);
    });
  });

  describe('Mutations', () => {
    it('SET_USER should update user and isAuthenticated', () => {
      const state = { user: null, isAuthenticated: false };
      const user = { id: '1', email: 'test@example.com', displayName: 'Test User' };
      
      auth.mutations.SET_USER(state, user);
      
      expect(state.user).toEqual(user);
      expect(state.isAuthenticated).toBe(true);
    });

    it('SET_USER with null should set isAuthenticated to false', () => {
      const state = { user: { id: '1' }, isAuthenticated: true };
      
      auth.mutations.SET_USER(state, null);
      
      expect(state.user).toBeNull();
      expect(state.isAuthenticated).toBe(false);
    });

    it('SET_ACCESS_TOKEN should update token and localStorage', () => {
      const state = { accessToken: null };
      const token = 'test-token-123';
      
      auth.mutations.SET_ACCESS_TOKEN(state, token);
      
      expect(state.accessToken).toBe(token);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('accessToken', token);
    });

    it('SET_ACCESS_TOKEN with null should remove from localStorage', () => {
      const state = { accessToken: 'old-token' };
      
      auth.mutations.SET_ACCESS_TOKEN(state, null);
      
      expect(state.accessToken).toBeNull();
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('accessToken');
    });

    it('CLEAR_AUTH should reset all auth state', () => {
      const state = {
        user: { id: '1' },
        accessToken: 'token',
        isAuthenticated: true
      };
      
      auth.mutations.CLEAR_AUTH(state);
      
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.isAuthenticated).toBe(false);
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('accessToken');
    });
  });

  describe('Actions', () => {
    describe('login', () => {
      it('should login successfully and update state', async () => {
        const mockUser = { id: '1', email: 'test@example.com', displayName: 'Test' };
        const mockToken = 'access-token-123';
        authService.login.mockResolvedValue({ user: mockUser, accessToken: mockToken });

        const commit = vi.fn();
        const credentials = { email: 'test@example.com', password: 'password123' };

        const result = await auth.actions.login({ commit }, credentials);

        expect(authService.login).toHaveBeenCalledWith(credentials);
        expect(commit).toHaveBeenCalledWith('SET_USER', mockUser);
        expect(commit).toHaveBeenCalledWith('SET_ACCESS_TOKEN', mockToken);
        expect(result).toEqual({ user: mockUser, accessToken: mockToken });
      });

      it('should clear auth state on login failure', async () => {
        authService.login.mockRejectedValue(new Error('Invalid credentials'));

        const commit = vi.fn();
        const credentials = { email: 'test@example.com', password: 'wrong' };

        await expect(auth.actions.login({ commit }, credentials)).rejects.toThrow('Invalid credentials');
        expect(commit).toHaveBeenCalledWith('CLEAR_AUTH');
      });
    });

    describe('register', () => {
      it('should register successfully and update state', async () => {
        const mockUser = { id: '1', email: 'new@example.com', displayName: 'New User' };
        const mockToken = 'access-token-456';
        authService.register.mockResolvedValue({ user: mockUser, accessToken: mockToken });

        const commit = vi.fn();
        const userData = { email: 'new@example.com', password: 'password123', displayName: 'New User' };

        const result = await auth.actions.register({ commit }, userData);

        expect(authService.register).toHaveBeenCalledWith(userData);
        expect(commit).toHaveBeenCalledWith('SET_USER', mockUser);
        expect(commit).toHaveBeenCalledWith('SET_ACCESS_TOKEN', mockToken);
        expect(result).toEqual({ user: mockUser, accessToken: mockToken });
      });

      it('should clear auth state on registration failure', async () => {
        authService.register.mockRejectedValue(new Error('Email already exists'));

        const commit = vi.fn();
        const userData = { email: 'existing@example.com', password: 'password123', displayName: 'User' };

        await expect(auth.actions.register({ commit }, userData)).rejects.toThrow('Email already exists');
        expect(commit).toHaveBeenCalledWith('CLEAR_AUTH');
      });
    });

    describe('logout', () => {
      it('should logout successfully and clear state', async () => {
        authService.logout.mockResolvedValue({ message: 'Logged out' });

        const commit = vi.fn();

        await auth.actions.logout({ commit });

        expect(authService.logout).toHaveBeenCalled();
        expect(commit).toHaveBeenCalledWith('CLEAR_AUTH');
      });

      it('should clear state even if logout API fails', async () => {
        authService.logout.mockRejectedValue(new Error('Network error'));

        const commit = vi.fn();
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        await auth.actions.logout({ commit });

        expect(commit).toHaveBeenCalledWith('CLEAR_AUTH');
        expect(consoleSpy).toHaveBeenCalled();
        
        consoleSpy.mockRestore();
      });
    });

    describe('refreshToken', () => {
      it('should refresh token successfully', async () => {
        const mockToken = 'new-access-token';
        authService.refreshToken.mockResolvedValue({ accessToken: mockToken });

        const commit = vi.fn();

        const result = await auth.actions.refreshToken({ commit });

        expect(authService.refreshToken).toHaveBeenCalled();
        expect(commit).toHaveBeenCalledWith('SET_ACCESS_TOKEN', mockToken);
        expect(result).toEqual({ accessToken: mockToken });
      });

      it('should clear auth state on refresh failure', async () => {
        authService.refreshToken.mockRejectedValue(new Error('Invalid refresh token'));

        const commit = vi.fn();

        await expect(auth.actions.refreshToken({ commit })).rejects.toThrow('Invalid refresh token');
        expect(commit).toHaveBeenCalledWith('CLEAR_AUTH');
      });
    });

    describe('setOAuthToken - Requirement 2.3', () => {
      it('should set OAuth token and fetch user data successfully', async () => {
        const mockUser = { id: '1', email: 'oauth@example.com', displayName: 'OAuth User', authProvider: 'google' };
        const mockToken = 'oauth-access-token';
        authService.getCurrentUser.mockResolvedValue(mockUser);

        const commit = vi.fn();

        const result = await auth.actions.setOAuthToken({ commit }, mockToken);

        expect(commit).toHaveBeenCalledWith('SET_ACCESS_TOKEN', mockToken);
        expect(authService.getCurrentUser).toHaveBeenCalled();
        expect(commit).toHaveBeenCalledWith('SET_USER', mockUser);
        expect(result).toEqual({ user: mockUser, accessToken: mockToken });
      });

      it('should clear auth state if fetching user data fails', async () => {
        const mockToken = 'oauth-access-token';
        authService.getCurrentUser.mockRejectedValue(new Error('Failed to fetch user'));

        const commit = vi.fn();

        await expect(auth.actions.setOAuthToken({ commit }, mockToken)).rejects.toThrow('Failed to fetch user');
        expect(commit).toHaveBeenCalledWith('SET_ACCESS_TOKEN', mockToken);
        expect(commit).toHaveBeenCalledWith('CLEAR_AUTH');
      });

      it('should handle OAuth token for different providers', async () => {
        const providers = ['google', 'facebook'];
        
        for (const provider of providers) {
          vi.clearAllMocks();
          
          const mockUser = { 
            id: `${provider}-user-id`, 
            email: `${provider}@example.com`, 
            displayName: `${provider} User`,
            authProvider: provider
          };
          const mockToken = `${provider}-token`;
          authService.getCurrentUser.mockResolvedValue(mockUser);

          const commit = vi.fn();

          const result = await auth.actions.setOAuthToken({ commit }, mockToken);

          expect(commit).toHaveBeenCalledWith('SET_ACCESS_TOKEN', mockToken);
          expect(authService.getCurrentUser).toHaveBeenCalled();
          expect(commit).toHaveBeenCalledWith('SET_USER', mockUser);
          expect(result.user.authProvider).toBe(provider);
        }
      });
    });
  });

  describe('Getters', () => {
    it('isAuthenticated should return authentication status', () => {
      expect(auth.getters.isAuthenticated({ isAuthenticated: true })).toBe(true);
      expect(auth.getters.isAuthenticated({ isAuthenticated: false })).toBe(false);
    });

    it('currentUser should return user', () => {
      const user = { id: '1', email: 'test@example.com' };
      expect(auth.getters.currentUser({ user })).toEqual(user);
    });

    it('accessToken should return token', () => {
      const token = 'test-token';
      expect(auth.getters.accessToken({ accessToken: token })).toBe(token);
    });
  });
});
