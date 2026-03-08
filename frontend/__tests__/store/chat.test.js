import { describe, it, expect, vi, beforeEach } from 'vitest';
import chat from '../../src/store/modules/chat';
import api from '../../src/services/api';

// Mock the API service
vi.mock('../../src/services/api', () => ({
  default: {
    get: vi.fn()
  }
}));

describe('Chat Vuex Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('State', () => {
    it('should have initial state with empty conversations and no active conversation', () => {
      expect(chat.state.conversations).toEqual({});
      expect(chat.state.activeConversation).toBeNull();
      expect(chat.state.onlineUsers).toEqual([]);
    });
  });

  describe('Mutations', () => {
    it('SET_CONVERSATION should store conversation messages', () => {
      const state = { conversations: {} };
      const userId = 'user-123';
      const messages = [
        { id: '1', content: 'Hello', senderId: 'user-456', recipientId: userId },
        { id: '2', content: 'Hi there', senderId: userId, recipientId: 'user-456' }
      ];
      
      chat.mutations.SET_CONVERSATION(state, { userId, messages });
      
      expect(state.conversations[userId]).toEqual(messages);
    });

    it('ADD_MESSAGE should add message to existing conversation', () => {
      const userId = 'user-123';
      const existingMessage = { id: '1', content: 'Hello' };
      const state = { conversations: { [userId]: [existingMessage] } };
      const newMessage = { id: '2', content: 'Hi' };
      
      chat.mutations.ADD_MESSAGE(state, { userId, message: newMessage });
      
      expect(state.conversations[userId]).toHaveLength(2);
      expect(state.conversations[userId][1]).toEqual(newMessage);
    });

    it('ADD_MESSAGE should create new conversation if not exists', () => {
      const state = { conversations: {} };
      const userId = 'user-123';
      const message = { id: '1', content: 'Hello' };
      
      chat.mutations.ADD_MESSAGE(state, { userId, message });
      
      expect(state.conversations[userId]).toEqual([message]);
    });

    it('SET_ACTIVE_CONVERSATION should set active conversation', () => {
      const state = { activeConversation: null };
      const userId = 'user-123';
      
      chat.mutations.SET_ACTIVE_CONVERSATION(state, userId);
      
      expect(state.activeConversation).toBe(userId);
    });

    it('SET_ONLINE_USERS should update online users list', () => {
      const state = { onlineUsers: [] };
      const users = ['user-1', 'user-2', 'user-3'];
      
      chat.mutations.SET_ONLINE_USERS(state, users);
      
      expect(state.onlineUsers).toEqual(users);
    });

    it('UPDATE_USER_STATUS should add user when coming online', () => {
      const state = { onlineUsers: ['user-1'] };
      
      chat.mutations.UPDATE_USER_STATUS(state, { userId: 'user-2', online: true });
      
      expect(state.onlineUsers).toContain('user-2');
      expect(state.onlineUsers).toHaveLength(2);
    });

    it('UPDATE_USER_STATUS should remove user when going offline', () => {
      const state = { onlineUsers: ['user-1', 'user-2'] };
      
      chat.mutations.UPDATE_USER_STATUS(state, { userId: 'user-2', online: false });
      
      expect(state.onlineUsers).not.toContain('user-2');
      expect(state.onlineUsers).toHaveLength(1);
    });

    it('UPDATE_USER_STATUS should not add duplicate when already online', () => {
      const state = { onlineUsers: ['user-1'] };
      
      chat.mutations.UPDATE_USER_STATUS(state, { userId: 'user-1', online: true });
      
      expect(state.onlineUsers).toHaveLength(1);
    });
  });

  describe('Actions', () => {
    describe('loadConversation - Requirement 5.2', () => {
      it('should load conversation successfully and set as active', async () => {
        const userId = 'user-123';
        const messages = [
          { id: '1', content: 'Hello', senderId: 'user-456', recipientId: userId, createdAt: '2024-01-01T10:00:00Z' },
          { id: '2', content: 'Hi', senderId: userId, recipientId: 'user-456', createdAt: '2024-01-01T10:01:00Z' }
        ];
        api.get.mockResolvedValue({ data: messages });

        const commit = vi.fn();
        const rootState = {};

        const result = await chat.actions.loadConversation({ commit, rootState }, userId);

        expect(api.get).toHaveBeenCalledWith(`/api/messages/${userId}`);
        expect(commit).toHaveBeenCalledWith('SET_CONVERSATION', { userId, messages });
        expect(commit).toHaveBeenCalledWith('SET_ACTIVE_CONVERSATION', userId);
        expect(result).toEqual(messages);
      });

      it('should handle API error when loading conversation', async () => {
        const userId = 'user-123';
        api.get.mockRejectedValue(new Error('Network error'));

        const commit = vi.fn();
        const rootState = {};
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        await expect(chat.actions.loadConversation({ commit, rootState }, userId))
          .rejects.toThrow('Network error');
        
        expect(consoleSpy).toHaveBeenCalled();
        consoleSpy.mockRestore();
      });
    });

    describe('sendMessage - Requirement 3.1', () => {
      it('should send message successfully via socket', async () => {
        const mockSocket = {
          connected: true,
          emit: vi.fn((event, data, callback) => {
            // Simulate successful acknowledgment
            if (callback) {
              callback({ success: true, ...data });
            }
          })
        };
        const recipientId = 'user-123';
        const content = 'Hello there!';
        const currentUser = { id: 'user-456', email: 'sender@example.com' };

        const commit = vi.fn();
        const rootState = {
          socket: { socket: mockSocket },
          auth: { user: currentUser }
        };

        const result = await chat.actions.sendMessage(
          { commit, rootState },
          { recipientId, content }
        );

        expect(mockSocket.emit).toHaveBeenCalledWith('send_message', expect.objectContaining({
          recipientId,
          content,
          senderId: currentUser.id
        }), expect.any(Function));
        expect(commit).toHaveBeenCalledWith('ADD_MESSAGE', {
          userId: recipientId,
          message: expect.objectContaining({
            recipientId,
            content,
            senderId: currentUser.id
          })
        });
        expect(result.content).toBe(content);
      });

      it('should throw error when socket is not connected', async () => {
        const mockSocket = {
          connected: false,
          emit: vi.fn()
        };
        const recipientId = 'user-123';
        const content = 'Hello';

        const commit = vi.fn();
        const rootState = {
          socket: { socket: mockSocket },
          auth: { user: { id: 'user-456' } }
        };
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        await expect(chat.actions.sendMessage(
          { commit, rootState },
          { recipientId, content }
        )).rejects.toThrow('Not connected to chat server');

        expect(mockSocket.emit).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
      });

      it('should throw error when socket is null', async () => {
        const recipientId = 'user-123';
        const content = 'Hello';

        const commit = vi.fn();
        const rootState = {
          socket: { socket: null },
          auth: { user: { id: 'user-456' } }
        };
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        await expect(chat.actions.sendMessage(
          { commit, rootState },
          { recipientId, content }
        )).rejects.toThrow('Not connected to chat server');

        consoleSpy.mockRestore();
      });
    });

    describe('receiveMessage - Requirements 4.1, 4.2', () => {
      it('should add received message to conversation', () => {
        const message = {
          id: '1',
          content: 'Hello',
          senderId: 'user-123',
          recipientId: 'user-456',
          createdAt: '2024-01-01T10:00:00Z'
        };

        const commit = vi.fn();

        chat.actions.receiveMessage({ commit }, message);

        expect(commit).toHaveBeenCalledWith('ADD_MESSAGE', {
          userId: message.senderId,
          message
        });
      });
    });

    describe('updateOnlineUsers - Requirement 6.5', () => {
      it('should update online users list', () => {
        const users = ['user-1', 'user-2', 'user-3'];

        const commit = vi.fn();

        chat.actions.updateOnlineUsers({ commit }, users);

        expect(commit).toHaveBeenCalledWith('SET_ONLINE_USERS', users);
      });
    });
  });

  describe('Getters', () => {
    it('activeConversation should return messages for active conversation', () => {
      const messages = [
        { id: '1', content: 'Hello' },
        { id: '2', content: 'Hi' }
      ];
      const state = {
        activeConversation: 'user-123',
        conversations: { 'user-123': messages }
      };

      const result = chat.getters.activeConversation(state);

      expect(result).toEqual(messages);
    });

    it('activeConversation should return empty array when no active conversation', () => {
      const state = {
        activeConversation: null,
        conversations: {}
      };

      const result = chat.getters.activeConversation(state);

      expect(result).toEqual([]);
    });

    it('activeConversation should return empty array when conversation not loaded', () => {
      const state = {
        activeConversation: 'user-123',
        conversations: {}
      };

      const result = chat.getters.activeConversation(state);

      expect(result).toEqual([]);
    });

    it('onlineUsers should return online users list', () => {
      const users = ['user-1', 'user-2'];
      const state = { onlineUsers: users };

      const result = chat.getters.onlineUsers(state);

      expect(result).toEqual(users);
    });

    it('isUserOnline should return true for online user', () => {
      const state = { onlineUsers: ['user-1', 'user-2'] };

      const result = chat.getters.isUserOnline(state)('user-1');

      expect(result).toBe(true);
    });

    it('isUserOnline should return false for offline user', () => {
      const state = { onlineUsers: ['user-1', 'user-2'] };

      const result = chat.getters.isUserOnline(state)('user-3');

      expect(result).toBe(false);
    });
  });
});
