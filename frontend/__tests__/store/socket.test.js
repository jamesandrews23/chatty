import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import socket from '../../src/store/modules/socket';
import { io } from 'socket.io-client';

// Mock socket.io-client
vi.mock('socket.io-client', () => ({
  io: vi.fn()
}));

describe('Socket Vuex Module', () => {
  let mockSocket;

  beforeEach(() => {
    // Create a mock socket instance
    mockSocket = {
      on: vi.fn(),
      emit: vi.fn(),
      disconnect: vi.fn(),
      connected: false
    };

    // Mock io to return our mock socket
    io.mockReturnValue(mockSocket);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('State', () => {
    it('should have initial state with disconnected status', () => {
      expect(socket.state.connected).toBe(false);
      expect(socket.state.socket).toBeNull();
    });
  });

  describe('Mutations', () => {
    it('SET_CONNECTED should update connection status', () => {
      const state = { connected: false };
      
      socket.mutations.SET_CONNECTED(state, true);
      
      expect(state.connected).toBe(true);
    });

    it('SET_SOCKET should update socket instance', () => {
      const state = { socket: null };
      
      socket.mutations.SET_SOCKET(state, mockSocket);
      
      expect(state.socket).toBe(mockSocket);
    });
  });

  describe('Actions', () => {
    describe('connect - Requirements 4.1, 7.1', () => {
      it('should create socket connection with JWT token', () => {
        const commit = vi.fn();
        const token = 'test-jwt-token';

        socket.actions.connect({ commit }, token);

        expect(io).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({
            auth: { token }
          })
        );
        expect(commit).toHaveBeenCalledWith('SET_SOCKET', mockSocket);
      });

      it('should set connected to true on successful connection', () => {
        const commit = vi.fn();
        const dispatch = vi.fn();
        const token = 'test-jwt-token';

        socket.actions.connect({ commit, dispatch }, token);

        // Find the 'connect' event handler and call it
        const connectHandler = mockSocket.on.mock.calls.find(
          call => call[0] === 'connect'
        )[1];
        connectHandler();

        expect(commit).toHaveBeenCalledWith('SET_CONNECTED', true);
        expect(dispatch).toHaveBeenCalledWith('chat/retryFailedMessages', null, { root: true });
      });

      it('should set connected to false on disconnection', () => {
        const commit = vi.fn();
        const token = 'test-jwt-token';

        socket.actions.connect({ commit }, token);

        // Find the 'disconnect' event handler and call it
        const disconnectHandler = mockSocket.on.mock.calls.find(
          call => call[0] === 'disconnect'
        )[1];
        disconnectHandler();

        expect(commit).toHaveBeenCalledWith('SET_CONNECTED', false);
      });

      it('should handle connection errors', () => {
        const commit = vi.fn();
        const token = 'test-jwt-token';
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        socket.actions.connect({ commit }, token);

        // Find the 'connect_error' event handler and call it
        const errorHandler = mockSocket.on.mock.calls.find(
          call => call[0] === 'connect_error'
        )[1];
        const error = new Error('Connection failed');
        errorHandler(error);

        expect(consoleSpy).toHaveBeenCalledWith('Socket connection error:', error);
        expect(commit).toHaveBeenCalledWith('SET_CONNECTED', false);

        consoleSpy.mockRestore();
      });

      it('should return socket instance', () => {
        const commit = vi.fn();
        const token = 'test-jwt-token';

        const result = socket.actions.connect({ commit }, token);

        expect(result).toBe(mockSocket);
      });

      it('should use environment variable for API URL if available', () => {
        const commit = vi.fn();
        const token = 'test-jwt-token';
        const originalEnv = import.meta.env.VITE_API_URL;
        
        // Set environment variable
        import.meta.env.VITE_API_URL = 'https://api.example.com';

        socket.actions.connect({ commit }, token);

        expect(io).toHaveBeenCalledWith(
          'https://api.example.com',
          expect.any(Object)
        );

        // Restore original value
        import.meta.env.VITE_API_URL = originalEnv;
      });

      it('should use default localhost URL if no environment variable', () => {
        const commit = vi.fn();
        const token = 'test-jwt-token';
        const originalEnv = import.meta.env.VITE_API_URL;
        
        // Clear environment variable
        delete import.meta.env.VITE_API_URL;

        socket.actions.connect({ commit }, token);

        expect(io).toHaveBeenCalledWith(
          'http://localhost:3000',
          expect.any(Object)
        );

        // Restore original value
        import.meta.env.VITE_API_URL = originalEnv;
      });
    });

    describe('disconnect - Requirements 7.2', () => {
      it('should disconnect socket and clear state', () => {
        const commit = vi.fn();
        const state = { socket: mockSocket };

        socket.actions.disconnect({ commit, state });

        expect(mockSocket.disconnect).toHaveBeenCalled();
        expect(commit).toHaveBeenCalledWith('SET_SOCKET', null);
        expect(commit).toHaveBeenCalledWith('SET_CONNECTED', false);
      });

      it('should handle disconnect when socket is null', () => {
        const commit = vi.fn();
        const state = { socket: null };

        // Should not throw error
        expect(() => {
          socket.actions.disconnect({ commit, state });
        }).not.toThrow();

        expect(commit).not.toHaveBeenCalled();
      });
    });

    describe('emit - Requirements 4.1', () => {
      it('should emit event when socket is connected', () => {
        const state = { socket: mockSocket, connected: true };
        const event = 'send_message';
        const data = { content: 'Hello', recipientId: '123' };

        socket.actions.emit({ state }, { event, data });

        expect(mockSocket.emit).toHaveBeenCalledWith(event, data);
      });

      it('should throw error when socket is not connected', () => {
        const state = { socket: mockSocket, connected: false };
        const event = 'send_message';
        const data = { content: 'Hello' };

        expect(() => {
          socket.actions.emit({ state }, { event, data });
        }).toThrow('Socket not connected');
      });

      it('should throw error when socket is null', () => {
        const state = { socket: null, connected: false };
        const event = 'send_message';
        const data = { content: 'Hello' };

        expect(() => {
          socket.actions.emit({ state }, { event, data });
        }).toThrow('Socket not connected');
      });

      it('should emit different event types', () => {
        const state = { socket: mockSocket, connected: true };
        const events = [
          { event: 'send_message', data: { content: 'Hello' } },
          { event: 'typing_start', data: { recipientId: '123' } },
          { event: 'typing_stop', data: { recipientId: '123' } }
        ];

        events.forEach(({ event, data }) => {
          socket.actions.emit({ state }, { event, data });
          expect(mockSocket.emit).toHaveBeenCalledWith(event, data);
        });

        expect(mockSocket.emit).toHaveBeenCalledTimes(events.length);
      });
    });
  });

  describe('Getters', () => {
    it('isConnected should return connection status', () => {
      expect(socket.getters.isConnected({ connected: true })).toBe(true);
      expect(socket.getters.isConnected({ connected: false })).toBe(false);
    });
  });
});
