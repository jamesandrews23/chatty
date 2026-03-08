import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import OAuthCallback from '../../src/views/OAuthCallback.vue';

// Create a mock router
const mockRouter = {
  push: vi.fn()
};

// Create a mock store
const createMockStore = () => {
  return createStore({
    modules: {
      auth: {
        namespaced: true,
        actions: {
          setOAuthToken: vi.fn()
        }
      }
    }
  });
};

// Shared wrapper and store
let wrapper;
let store;

// Shared mount function
const mountComponent = (options = {}) => {
  return mount(OAuthCallback, {
    global: {
      plugins: [store],
      mocks: {
        $router: mockRouter
      }
    },
    ...options
  });
};

describe('OAuthCallback Component', () => {
  let originalLocation;

  beforeEach(() => {
    vi.clearAllMocks();
    store = createMockStore();
    
    // Save original location
    originalLocation = window.location;
    
    // Mock window.location
    delete window.location;
    window.location = {
      search: '',
      href: ''
    };
  });

  afterEach(() => {
    // Restore original location
    window.location = originalLocation;
  });

  describe('Component Rendering', () => {
    it('should render processing state initially', () => {
      window.location.search = '?token=test-token';
      wrapper = mountComponent();

      expect(wrapper.find('.processing').exists()).toBe(true);
      expect(wrapper.find('.spinner').exists()).toBe(true);
      expect(wrapper.text()).toContain('Completing authentication...');
    });

    it('should render error state when error occurs', async () => {
      window.location.search = '?error=oauth_failed';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.find('.error-container').exists()).toBe(true);
      expect(wrapper.find('.error-icon').exists()).toBe(true);
      expect(wrapper.text()).toContain('Authentication Failed');
    });
  });

  describe('OAuth Token Handling - Requirement 2.3', () => {
    it('should call setOAuthToken action with token from URL', async () => {
      const setOAuthTokenAction = vi.fn().mockResolvedValue({ user: {}, accessToken: 'test-token' });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              setOAuthToken: setOAuthTokenAction
            }
          }
        }
      });

      window.location.search = '?token=test-token';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(setOAuthTokenAction).toHaveBeenCalledWith(
        expect.anything(),
        'test-token'
      );
    });

    it('should redirect to chat view on successful token storage', async () => {
      const setOAuthTokenAction = vi.fn().mockResolvedValue({ user: {}, accessToken: 'test-token' });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              setOAuthToken: setOAuthTokenAction
            }
          }
        }
      });

      window.location.search = '?token=test-token';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(mockRouter.push).toHaveBeenCalledWith('/chat');
    });

    it('should display error when no token is present in URL', async () => {
      window.location.search = '';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.error).toBe('No authentication token received. Please try again.');
      expect(wrapper.vm.isProcessing).toBe(false);
      expect(wrapper.find('.error-container').exists()).toBe(true);
    });

    it('should display error when setOAuthToken fails', async () => {
      const setOAuthTokenAction = vi.fn().mockRejectedValue(new Error('Failed to fetch user data'));
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              setOAuthToken: setOAuthTokenAction
            }
          }
        }
      });

      window.location.search = '?token=test-token';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(wrapper.vm.error).toBe('Failed to fetch user data');
      expect(wrapper.vm.isProcessing).toBe(false);
      expect(wrapper.find('.error-container').exists()).toBe(true);
    });
  });

  describe('OAuth Error Handling - Requirement 2.4', () => {
    it('should display error message for oauth_failed error', async () => {
      window.location.search = '?error=oauth_failed';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.error).toBe('Authentication with the provider failed. Please try again.');
      expect(wrapper.vm.isProcessing).toBe(false);
      expect(wrapper.find('.error-message').text()).toContain('Authentication with the provider failed');
    });

    it('should display error message for access_denied error', async () => {
      window.location.search = '?error=access_denied';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.error).toBe('You denied access to your account. Please try again if you want to login.');
      expect(wrapper.find('.error-message').text()).toContain('You denied access to your account');
    });

    it('should display error message for server_error', async () => {
      window.location.search = '?error=server_error';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.error).toBe('The authentication server encountered an error. Please try again later.');
    });

    it('should display generic error message for unknown error codes', async () => {
      window.location.search = '?error=unknown_error';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.error).toBe('An error occurred during authentication. Please try again.');
    });

    it('should render retry button in error state', async () => {
      window.location.search = '?error=oauth_failed';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      const retryButton = wrapper.find('.retry-button');
      expect(retryButton.exists()).toBe(true);
      expect(retryButton.text()).toBe('Return to Login');
    });

    it('should redirect to login page when retry button is clicked', async () => {
      window.location.search = '?error=oauth_failed';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      const retryButton = wrapper.find('.retry-button');
      await retryButton.trigger('click');

      expect(mockRouter.push).toHaveBeenCalledWith('/login');
    });
  });

  describe('Component Lifecycle', () => {
    it('should call handleOAuthCallback on mount', async () => {
      const handleOAuthCallbackSpy = vi.spyOn(OAuthCallback.methods, 'handleOAuthCallback');
      
      window.location.search = '?token=test-token';
      wrapper = mountComponent();

      await wrapper.vm.$nextTick();

      expect(handleOAuthCallbackSpy).toHaveBeenCalled();
      
      handleOAuthCallbackSpy.mockRestore();
    });

    it('should not redirect if still processing', () => {
      window.location.search = '?token=test-token';
      wrapper = mountComponent();

      // Should not redirect immediately
      expect(mockRouter.push).not.toHaveBeenCalled();
    });
  });
});
