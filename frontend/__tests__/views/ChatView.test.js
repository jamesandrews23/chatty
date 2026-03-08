import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import ChatView from '../../src/views/ChatView.vue';
import UserList from '../../src/components/UserList.vue';
import MessageList from '../../src/components/MessageList.vue';
import MessageInput from '../../src/components/MessageInput.vue';

describe('ChatView', () => {
  let store;
  let mockRouter;
  let logoutAction;
  let loadConversationAction;

  beforeEach(() => {
    // Create mock logout action
    logoutAction = vi.fn().mockResolvedValue();
    
    // Create mock loadConversation action
    loadConversationAction = vi.fn().mockResolvedValue([]);

    // Create mock store
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          state: {
            user: { id: '1', email: 'test@example.com', displayName: 'Test User' },
            accessToken: 'test-token',
            isAuthenticated: true
          },
          actions: {
            logout: logoutAction
          }
        },
        chat: {
          namespaced: true,
          state: {
            conversations: {},
            activeConversation: null,
            onlineUsers: []
          },
          actions: {
            loadConversation: loadConversationAction
          }
        },
        socket: {
          namespaced: true,
          state: {
            connected: false,
            socket: null
          },
          actions: {
            connect: vi.fn(),
            disconnect: vi.fn()
          }
        }
      }
    });

    // Create mock router
    mockRouter = {
      push: vi.fn()
    };
  });

  describe('Logout Functionality', () => {
    it('should render logout button', () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const logoutButton = wrapper.find('.logout-button');
      expect(logoutButton.exists()).toBe(true);
      expect(logoutButton.text()).toBe('Logout');
    });

    it('should dispatch logout action when logout button is clicked', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const logoutButton = wrapper.find('.logout-button');
      await logoutButton.trigger('click');

      // Wait for async operations
      await wrapper.vm.$nextTick();

      // Verify logout action was called
      // Requirements 8.1: Terminate session
      // Requirements 8.2: Clear authentication credentials
      expect(logoutAction).toHaveBeenCalled();
    });

    it('should redirect to login page after logout', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const logoutButton = wrapper.find('.logout-button');
      await logoutButton.trigger('click');

      // Wait for async operations
      await wrapper.vm.$nextTick();

      // Verify redirect to login page
      // Requirements 8.3: Redirect to login page after logout
      expect(mockRouter.push).toHaveBeenCalledWith('/login');
    });

    it('should show loading state while logging out', async () => {
      // Create a logout action that takes time to resolve
      const slowLogoutAction = vi.fn(() => new Promise(resolve => setTimeout(resolve, 100)));

      const slowStore = createStore({
        modules: {
          auth: {
            namespaced: true,
            state: {
              user: { id: '1', email: 'test@example.com', displayName: 'Test User' },
              accessToken: 'test-token',
              isAuthenticated: true
            },
            actions: {
              logout: slowLogoutAction
            }
          },
          chat: {
            namespaced: true,
            state: {
              conversations: {},
              activeConversation: null,
              onlineUsers: []
            },
            actions: {
              loadConversation: loadConversationAction
            }
          }
        }
      });

      const wrapper = mount(ChatView, {
        global: {
          plugins: [slowStore],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const logoutButton = wrapper.find('.logout-button');
      
      // Click logout button
      await logoutButton.trigger('click');

      // Check loading state immediately after click
      expect(wrapper.vm.isLoggingOut).toBe(true);
      expect(logoutButton.text()).toBe('Logging out...');
      expect(logoutButton.attributes('disabled')).toBeDefined();
    });

    it('should redirect to login even if logout fails', async () => {
      // Create a logout action that rejects
      const failingLogoutAction = vi.fn().mockRejectedValue(new Error('Logout failed'));

      const failingStore = createStore({
        modules: {
          auth: {
            namespaced: true,
            state: {
              user: { id: '1', email: 'test@example.com', displayName: 'Test User' },
              accessToken: 'test-token',
              isAuthenticated: true
            },
            actions: {
              logout: failingLogoutAction
            }
          },
          chat: {
            namespaced: true,
            state: {
              conversations: {},
              activeConversation: null,
              onlineUsers: []
            },
            actions: {
              loadConversation: loadConversationAction
            }
          }
        }
      });

      const wrapper = mount(ChatView, {
        global: {
          plugins: [failingStore],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const logoutButton = wrapper.find('.logout-button');
      await logoutButton.trigger('click');

      // Wait for async operations
      await wrapper.vm.$nextTick();

      // Verify redirect still happens even on error
      // This ensures user is logged out on client side
      expect(mockRouter.push).toHaveBeenCalledWith('/login');
    });

    it('should clear loading state after logout completes', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const logoutButton = wrapper.find('.logout-button');
      
      // Click logout button
      await logoutButton.trigger('click');

      // Wait for async operations to complete
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      // Check loading state is cleared
      expect(wrapper.vm.isLoggingOut).toBe(false);
    });
  });

  describe('UI Structure', () => {
    it('should render chat header with title and logout button', () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const header = wrapper.find('.chat-header');
      expect(header.exists()).toBe(true);

      const title = header.find('h1');
      expect(title.exists()).toBe(true);
      expect(title.text()).toBe('Chat Interface');

      const logoutButton = header.find('.logout-button');
      expect(logoutButton.exists()).toBe(true);
    });

    it('should render chat content area', () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const content = wrapper.find('.chat-content');
      expect(content.exists()).toBe(true);
    });
    
    it('should render UserList component', () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      expect(userList.exists()).toBe(true);
    });
    
    it('should show welcome message when no user is selected', () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const noConversation = wrapper.find('.no-conversation');
      expect(noConversation.exists()).toBe(true);
      expect(noConversation.text()).toContain('Welcome to Chat');
      expect(noConversation.text()).toContain('Select a user from the list to start chatting');
    });
  });
  
  describe('User Selection and Conversation Loading', () => {
    it('should handle user selection from UserList', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify selectedUser is set
      expect(wrapper.vm.selectedUser).toEqual(testUser);
    });
    
    it('should load conversation when user is selected', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      // Requirements 6.4: Load conversation history when user is selected
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify loadConversation action was called with correct userId
      expect(loadConversationAction).toHaveBeenCalledWith(expect.anything(), '2');
    });
    
    it('should display MessageList and MessageInput when user is selected', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify conversation area is displayed
      const conversationArea = wrapper.find('.conversation-area');
      expect(conversationArea.exists()).toBe(true);
      
      // Verify MessageList and MessageInput components are rendered
      const messageList = wrapper.findComponent({ name: 'MessageList' });
      const messageInput = wrapper.findComponent({ name: 'MessageInput' });
      
      expect(messageList.exists()).toBe(true);
      expect(messageInput.exists()).toBe(true);
    });
    
    it('should pass userId prop to MessageList', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify MessageList receives correct userId prop
      const messageList = wrapper.findComponent({ name: 'MessageList' });
      expect(messageList.props('userId')).toBe('2');
    });
    
    it('should pass recipientId prop to MessageInput', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify MessageInput receives correct recipientId prop
      const messageInput = wrapper.findComponent({ name: 'MessageInput' });
      expect(messageInput.props('recipientId')).toBe('2');
    });
    
    it('should update header title with selected user name', async () => {
      const wrapper = mount(ChatView, {
        global: {
          plugins: [store],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify header shows selected user's name
      const title = wrapper.find('.chat-header h1');
      expect(title.text()).toBe('Jane Doe');
    });
    
    it('should handle conversation loading errors gracefully', async () => {
      // Create a store with failing loadConversation action
      const failingLoadAction = vi.fn().mockRejectedValue(new Error('Failed to load'));
      
      const failingStore = createStore({
        modules: {
          auth: {
            namespaced: true,
            state: {
              user: { id: '1', email: 'test@example.com', displayName: 'Test User' },
              accessToken: 'test-token',
              isAuthenticated: true
            },
            actions: {
              logout: logoutAction
            }
          },
          chat: {
            namespaced: true,
            state: {
              conversations: {},
              activeConversation: null,
              onlineUsers: []
            },
            actions: {
              loadConversation: failingLoadAction
            }
          }
        }
      });
      
      const wrapper = mount(ChatView, {
        global: {
          plugins: [failingStore],
          mocks: {
            $router: mockRouter
          },
          stubs: {
            UserList: true,
            MessageList: true,
            MessageInput: true
          }
        }
      });

      const userList = wrapper.findComponent({ name: 'UserList' });
      const testUser = { id: '2', displayName: 'Jane Doe' };
      
      // Emit user-selected event
      await userList.vm.$emit('user-selected', testUser);
      await wrapper.vm.$nextTick();

      // Verify the component doesn't crash and user is still selected
      expect(wrapper.vm.selectedUser).toEqual(testUser);
    });
  });
});
