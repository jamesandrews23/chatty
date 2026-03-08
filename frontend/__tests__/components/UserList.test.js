import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import UserList from '../../src/components/UserList.vue';
import api from '../../src/services/api';

// Mock the API module
vi.mock('../../src/services/api', () => ({
  default: {
    get: vi.fn()
  }
}));

describe('UserList Component', () => {
  let store;
  let wrapper;
  
  const mockUsers = [
    { id: 'user1', displayName: 'Alice', email: 'alice@example.com' },
    { id: 'user2', displayName: 'Bob', email: 'bob@example.com' },
    { id: 'user3', displayName: 'Charlie', email: 'charlie@example.com' }
  ];
  
  beforeEach(() => {
    // Create a mock Vuex store
    store = createStore({
      modules: {
        chat: {
          namespaced: true,
          state: {
            activeConversation: null,
            onlineUsers: ['user1']
          },
          getters: {
            isUserOnline: (state) => (userId) => state.onlineUsers.includes(userId)
          }
        }
      }
    });
    
    // Reset mocks
    vi.clearAllMocks();
  });
  
  /**
   * Requirements 6.1: THE Chat_Interface SHALL display a list of available Users to chat with
   */
  describe('User List Display', () => {
    it('should display list of users from API', async () => {
      api.get.mockResolvedValue({ data: mockUsers });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      // Wait for API call to complete
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Verify API was called
      expect(api.get).toHaveBeenCalledWith('/api/users');
      
      // Verify users are displayed
      const userItems = wrapper.findAll('.user-item');
      expect(userItems).toHaveLength(3);
      expect(wrapper.text()).toContain('Alice');
      expect(wrapper.text()).toContain('Bob');
      expect(wrapper.text()).toContain('Charlie');
    });
    
    it('should show loading state while fetching users', async () => {
      let resolvePromise;
      api.get.mockImplementation(() => new Promise((resolve) => {
        resolvePromise = resolve;
      }));
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      // Wait for component to mount and start loading
      await wrapper.vm.$nextTick();
      
      expect(wrapper.text()).toContain('Loading users...');
      
      // Clean up by resolving the promise
      resolvePromise({ data: [] });
    });
    
    it('should show empty state when no users available', async () => {
      api.get.mockResolvedValue({ data: [] });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(wrapper.text()).toContain('No users available');
    });
    
    it('should show error state when API call fails', async () => {
      api.get.mockRejectedValue(new Error('Network error'));
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(wrapper.text()).toContain('Failed to load users');
      expect(wrapper.find('.retry-button').exists()).toBe(true);
    });
    
    it('should retry loading users when retry button is clicked', async () => {
      api.get.mockRejectedValueOnce(new Error('Network error'));
      api.get.mockResolvedValueOnce({ data: mockUsers });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Click retry button
      await wrapper.find('.retry-button').trigger('click');
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Verify users are now displayed
      expect(api.get).toHaveBeenCalledTimes(2);
      expect(wrapper.findAll('.user-item')).toHaveLength(3);
    });
  });
  
  /**
   * Requirements 6.5: THE Chat_Interface SHALL indicate when other Users are online
   */
  describe('Online Status Indicator', () => {
    it('should show online indicator for online users', async () => {
      api.get.mockResolvedValue({ data: mockUsers });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      const userItems = wrapper.findAll('.user-item');
      
      // First user (user1) is online
      expect(userItems[0].classes()).toContain('online');
      expect(userItems[0].find('.status-indicator').classes()).toContain('online');
      expect(userItems[0].text()).toContain('Online');
      
      // Other users are offline
      expect(userItems[1].classes()).not.toContain('online');
      expect(userItems[1].find('.status-indicator').classes()).not.toContain('online');
      expect(userItems[1].text()).toContain('Offline');
    });
    
    it('should update online status when store changes', async () => {
      api.get.mockResolvedValue({ data: mockUsers });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Initially user2 is offline
      let userItems = wrapper.findAll('.user-item');
      expect(userItems[1].text()).toContain('Offline');
      
      // Update store to mark user2 as online
      store.state.chat.onlineUsers.push('user2');
      await wrapper.vm.$nextTick();
      
      // Verify user2 is now shown as online
      userItems = wrapper.findAll('.user-item');
      expect(userItems[1].classes()).toContain('online');
      expect(userItems[1].text()).toContain('Online');
    });
  });
  
  /**
   * Requirements 6.5: Emit event when user is selected for conversation
   */
  describe('User Selection', () => {
    it('should emit user-selected event when user is clicked', async () => {
      api.get.mockResolvedValue({ data: mockUsers });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Click on first user
      const userItems = wrapper.findAll('.user-item');
      await userItems[0].trigger('click');
      
      // Verify event was emitted with correct user data
      expect(wrapper.emitted('user-selected')).toBeTruthy();
      expect(wrapper.emitted('user-selected')[0]).toEqual([mockUsers[0]]);
    });
    
    it('should highlight active conversation', async () => {
      api.get.mockResolvedValue({ data: mockUsers });
      
      // Set active conversation in store
      store.state.chat.activeConversation = 'user2';
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      const userItems = wrapper.findAll('.user-item');
      
      // Second user should be highlighted as active
      expect(userItems[1].classes()).toContain('active');
      
      // Other users should not be active
      expect(userItems[0].classes()).not.toContain('active');
      expect(userItems[2].classes()).not.toContain('active');
    });
  });
  
  describe('Refresh Functionality', () => {
    it('should reload users when refresh button is clicked', async () => {
      api.get.mockResolvedValue({ data: mockUsers });
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Clear mock calls
      api.get.mockClear();
      
      // Click refresh button
      await wrapper.find('.refresh-button').trigger('click');
      
      // Verify API was called again
      expect(api.get).toHaveBeenCalledWith('/api/users');
    });
    
    it('should disable refresh button while loading', async () => {
      let resolvePromise;
      api.get.mockImplementation(() => new Promise((resolve) => {
        resolvePromise = resolve;
      }));
      
      wrapper = mount(UserList, {
        global: {
          plugins: [store]
        }
      });
      
      // Wait for component to mount and start loading
      await wrapper.vm.$nextTick();
      
      const refreshButton = wrapper.find('.refresh-button');
      expect(refreshButton.element.disabled).toBe(true);
      
      // Clean up by resolving the promise
      resolvePromise({ data: [] });
    });
  });
});
