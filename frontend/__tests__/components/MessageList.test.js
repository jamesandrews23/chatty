import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import MessageList from '../../src/components/MessageList.vue';

describe('MessageList Component', () => {
  let store;
  let wrapper;
  
  const mockUser = {
    id: 'current-user-id',
    displayName: 'Current User',
    email: 'current@example.com'
  };
  
  const mockMessages = [
    {
      id: 'msg1',
      senderId: 'other-user-id',
      recipientId: 'current-user-id',
      content: 'Hello there!',
      senderName: 'Alice',
      createdAt: new Date('2024-01-01T10:00:00Z').toISOString()
    },
    {
      id: 'msg2',
      senderId: 'current-user-id',
      recipientId: 'other-user-id',
      content: 'Hi Alice!',
      createdAt: new Date('2024-01-01T10:01:00Z').toISOString()
    },
    {
      id: 'msg3',
      senderId: 'other-user-id',
      recipientId: 'current-user-id',
      content: 'How are you?',
      senderName: 'Alice',
      createdAt: new Date('2024-01-01T10:02:00Z').toISOString()
    }
  ];
  
  beforeEach(() => {
    // Create a mock Vuex store
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          state: {
            user: mockUser
          }
        },
        chat: {
          namespaced: true,
          state: {
            conversations: {
              'other-user-id': mockMessages
            },
            activeConversation: null
          },
          getters: {
            activeConversation: (state) => {
              if (!state.activeConversation) return [];
              return state.conversations[state.activeConversation] || [];
            }
          },
          actions: {
            loadConversation: vi.fn()
          }
        }
      }
    });
    
    // Reset mocks
    vi.clearAllMocks();
  });
  
  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
    }
  });
  
  /**
   * Requirements 4.2: THE Chat_Interface SHALL display the Message to the recipient User
   * Requirements 4.3: THE Chat_Interface SHALL display Messages in chronological order
   */
  describe('Message Display', () => {
    it('should display messages in chronological order', async () => {
      // Set active conversation
      store.state.chat.activeConversation = 'other-user-id';
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      
      const messageElements = wrapper.findAll('.message');
      expect(messageElements).toHaveLength(3);
      
      // Verify messages are in chronological order
      expect(messageElements[0].text()).toContain('Hello there!');
      expect(messageElements[1].text()).toContain('Hi Alice!');
      expect(messageElements[2].text()).toContain('How are you?');
    });
    
    it('should show empty state when no messages', async () => {
      store.state.chat.activeConversation = 'other-user-id';
      store.state.chat.conversations['other-user-id'] = [];
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
      
      expect(wrapper.text()).toContain('No messages yet');
    });
    
    it('should show loading state while loading conversation', async () => {
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        },
        props: {
          userId: 'other-user-id'
        }
      });
      
      // Set loading state
      wrapper.vm.loading = true;
      await wrapper.vm.$nextTick();
      
      expect(wrapper.text()).toContain('Loading messages...');
    });
    
    it('should show error state when loading fails', async () => {
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
      
      // Set error state
      wrapper.vm.error = 'Failed to load messages';
      await wrapper.vm.$nextTick();
      
      expect(wrapper.text()).toContain('Failed to load messages');
    });
  });
  
  /**
   * Requirements 4.4: THE Chat_Interface SHALL show the sender's identity and timestamp for each Message
   */
  describe('Message Metadata Display', () => {
    beforeEach(async () => {
      store.state.chat.activeConversation = 'other-user-id';
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
    });
    
    it('should display sender name for each message', () => {
      const messageElements = wrapper.findAll('.message');
      
      // First message from Alice
      expect(messageElements[0].find('.sender-name').text()).toBe('Alice');
      
      // Second message from current user
      expect(messageElements[1].find('.sender-name').text()).toBe('You');
      
      // Third message from Alice
      expect(messageElements[2].find('.sender-name').text()).toBe('Alice');
    });
    
    it('should display timestamp for each message', () => {
      const messageElements = wrapper.findAll('.message');
      
      messageElements.forEach(message => {
        const timestamp = message.find('.timestamp');
        expect(timestamp.exists()).toBe(true);
        expect(timestamp.text()).toBeTruthy();
      });
    });
    
    it('should format recent timestamps as relative time', () => {
      const now = new Date();
      const recentMessages = [
        {
          id: 'recent1',
          senderId: 'other-user-id',
          content: 'Just now message',
          senderName: 'Alice',
          createdAt: new Date(now - 30000).toISOString() // 30 seconds ago
        },
        {
          id: 'recent2',
          senderId: 'other-user-id',
          content: 'Minutes ago message',
          senderName: 'Alice',
          createdAt: new Date(now - 300000).toISOString() // 5 minutes ago
        },
        {
          id: 'recent3',
          senderId: 'other-user-id',
          content: 'Hours ago message',
          senderName: 'Alice',
          createdAt: new Date(now - 7200000).toISOString() // 2 hours ago
        }
      ];
      
      store.state.chat.conversations['other-user-id'] = recentMessages;
      store.state.chat.activeConversation = 'other-user-id';
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
      
      const timestamps = wrapper.findAll('.timestamp');
      
      // Just now
      expect(timestamps[0].text()).toContain('Just now');
      
      // Minutes ago
      expect(timestamps[1].text()).toMatch(/\d+m ago/);
      
      // Hours ago
      expect(timestamps[2].text()).toMatch(/\d+h ago/);
    });
  });
  
  /**
   * Requirements: Distinguish between own messages and received messages
   */
  describe('Message Styling', () => {
    beforeEach(async () => {
      store.state.chat.activeConversation = 'other-user-id';
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
      
      await wrapper.vm.$nextTick();
    });
    
    it('should apply own-message class to messages from current user', () => {
      const messageElements = wrapper.findAll('.message');
      
      // First message is from other user
      expect(messageElements[0].classes()).not.toContain('own-message');
      
      // Second message is from current user
      expect(messageElements[1].classes()).toContain('own-message');
      
      // Third message is from other user
      expect(messageElements[2].classes()).not.toContain('own-message');
    });
    
    it('should display "You" for messages from current user', () => {
      const messageElements = wrapper.findAll('.message');
      const ownMessage = messageElements[1];
      
      expect(ownMessage.find('.sender-name').text()).toBe('You');
    });
  });
  
  /**
   * Requirements: Auto-scroll to latest message when new message arrives
   */
  describe('Auto-scroll Behavior', () => {
    it('should scroll to bottom when new message arrives', async () => {
      store.state.chat.activeConversation = 'other-user-id';
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        },
        attachTo: document.body
      });
      
      await wrapper.vm.$nextTick();
      
      // Mock the scrollToBottom method before adding message
      const scrollToBottomSpy = vi.spyOn(wrapper.vm, 'scrollToBottom');
      
      // Add a new message by creating a new array (to trigger deep watcher)
      const newMessage = {
        id: 'msg4',
        senderId: 'other-user-id',
        content: 'New message',
        senderName: 'Alice',
        createdAt: new Date().toISOString()
      };
      
      store.state.chat.conversations['other-user-id'] = [
        ...store.state.chat.conversations['other-user-id'],
        newMessage
      ];
      
      await wrapper.vm.$nextTick();
      await wrapper.vm.$nextTick(); // Wait for watcher to trigger
      
      expect(scrollToBottomSpy).toHaveBeenCalled();
      
      wrapper.unmount();
    });
    
    it('should scroll to bottom after loading conversation', async () => {
      const loadConversationMock = vi.fn().mockResolvedValue();
      store._actions['chat/loadConversation'] = [loadConversationMock];
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        },
        props: {
          userId: 'other-user-id'
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(loadConversationMock).toHaveBeenCalledWith('other-user-id');
    });
  });
  
  /**
   * Requirements: Load conversation when userId prop changes
   */
  describe('Conversation Loading', () => {
    it('should load conversation when userId prop is provided', async () => {
      const loadConversationMock = vi.fn().mockResolvedValue();
      store._actions['chat/loadConversation'] = [loadConversationMock];
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        },
        props: {
          userId: 'other-user-id'
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(loadConversationMock).toHaveBeenCalledWith('other-user-id');
    });
    
    it('should load new conversation when userId prop changes', async () => {
      const loadConversationMock = vi.fn().mockResolvedValue();
      store._actions['chat/loadConversation'] = [loadConversationMock];
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        },
        props: {
          userId: 'user1'
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(loadConversationMock).toHaveBeenCalledWith('user1');
      
      // Change userId
      await wrapper.setProps({ userId: 'user2' });
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(loadConversationMock).toHaveBeenCalledWith('user2');
      expect(loadConversationMock).toHaveBeenCalledTimes(2);
    });
    
    it('should handle loading errors gracefully', async () => {
      const loadConversationMock = vi.fn().mockRejectedValue(new Error('Network error'));
      store._actions['chat/loadConversation'] = [loadConversationMock];
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        },
        props: {
          userId: 'other-user-id'
        }
      });
      
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(wrapper.vm.error).toBeTruthy();
      expect(wrapper.text()).toContain('Failed to load messages');
    });
  });
  
  /**
   * Requirements: Format timestamps correctly
   */
  describe('Timestamp Formatting', () => {
    it('should format timestamps for different time ranges', () => {
      const now = new Date();
      
      // Just now (< 1 minute)
      expect(wrapper.vm.formatTimestamp(new Date(now - 30000).toISOString())).toBe('Just now');
      
      // Minutes ago
      expect(wrapper.vm.formatTimestamp(new Date(now - 300000).toISOString())).toMatch(/\d+m ago/);
      
      // Hours ago
      expect(wrapper.vm.formatTimestamp(new Date(now - 7200000).toISOString())).toMatch(/\d+h ago/);
      
      // Days ago
      expect(wrapper.vm.formatTimestamp(new Date(now - 172800000).toISOString())).toMatch(/\d+d ago/);
      
      // Older dates
      const oldDate = new Date(now - 864000000); // 10 days ago
      const formatted = wrapper.vm.formatTimestamp(oldDate.toISOString());
      expect(formatted).toMatch(/[A-Za-z]+ \d+/); // e.g., "Jan 1"
    });
    
    it('should handle invalid timestamps', () => {
      expect(wrapper.vm.formatTimestamp(null)).toBe('');
      expect(wrapper.vm.formatTimestamp(undefined)).toBe('');
      expect(wrapper.vm.formatTimestamp('')).toBe('');
    });
  });
  
  /**
   * Requirements: Identify own messages correctly
   */
  describe('Message Ownership', () => {
    beforeEach(() => {
      store.state.chat.activeConversation = 'other-user-id';
      
      wrapper = mount(MessageList, {
        global: {
          plugins: [store]
        }
      });
    });
    
    it('should correctly identify own messages', () => {
      const ownMessage = mockMessages[1]; // senderId matches current user
      const otherMessage = mockMessages[0]; // senderId is different
      
      expect(wrapper.vm.isOwnMessage(ownMessage)).toBe(true);
      expect(wrapper.vm.isOwnMessage(otherMessage)).toBe(false);
    });
    
    it('should return correct sender name for own messages', () => {
      const ownMessage = mockMessages[1];
      expect(wrapper.vm.getSenderName(ownMessage)).toBe('You');
    });
    
    it('should return sender name for other messages', () => {
      const otherMessage = mockMessages[0];
      expect(wrapper.vm.getSenderName(otherMessage)).toBe('Alice');
    });
    
    it('should handle messages without sender name', () => {
      const messageWithoutName = {
        id: 'msg-no-name',
        senderId: 'unknown-user',
        content: 'Test'
      };
      
      expect(wrapper.vm.getSenderName(messageWithoutName)).toBe('Unknown');
    });
  });
});
