import { io as ioClient } from 'socket.io-client';
import { io, httpServer } from '../../src/server.js';
import { onlineUsers } from '../../src/routes/users.js';
import AuthService from '../../src/services/AuthService.js';
import User from '../../src/models/User.js';
import sequelize from '../../src/config/database.js';

describe('User Presence Tracking Integration Tests', () => {
  let serverPort;
  let client1, client2, client3;
  let user1, user2;
  let token1, token2;

  beforeAll(async () => {
    // Sync database
    await sequelize.sync({ force: true });

    // Start server on random port
    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        serverPort = httpServer.address().port;
        resolve();
      });
    });

    // Create test users
    user1 = await User.create({
      email: 'user1@test.com',
      passwordHash: 'hash1',
      displayName: 'User One'
    });

    user2 = await User.create({
      email: 'user2@test.com',
      passwordHash: 'hash2',
      displayName: 'User Two'
    });

    // Generate tokens
    const tokens1 = AuthService.generateTokens(user1.id);
    const tokens2 = AuthService.generateTokens(user2.id);
    token1 = tokens1.accessToken;
    token2 = tokens2.accessToken;
  });

  afterAll(async () => {
    // Close all connections
    if (client1?.connected) client1.disconnect();
    if (client2?.connected) client2.disconnect();
    if (client3?.connected) client3.disconnect();

    // Close server
    await new Promise((resolve) => {
      httpServer.close(resolve);
    });

    // Close database
    await sequelize.close();
  });

  beforeEach(() => {
    // Clear online users before each test
    onlineUsers.clear();
  });

  afterEach(async () => {
    // Disconnect all clients after each test and wait for cleanup
    const disconnectPromises = [];
    
    if (client1?.connected) {
      disconnectPromises.push(new Promise(resolve => {
        client1.on('disconnect', resolve);
        client1.disconnect();
      }));
    }
    
    if (client2?.connected) {
      disconnectPromises.push(new Promise(resolve => {
        client2.on('disconnect', resolve);
        client2.disconnect();
      }));
    }
    
    if (client3?.connected) {
      disconnectPromises.push(new Promise(resolve => {
        client3.on('disconnect', resolve);
        client3.disconnect();
      }));
    }
    
    await Promise.all(disconnectPromises);
    
    // Give server time to process disconnections
    await new Promise(resolve => setTimeout(resolve, 100));
  });

  describe('Requirement 6.5: Online Status Indication', () => {
    it('should emit user_online event when user connects', (done) => {
      // Create first client (observer)
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        // Now connect second client and observe user_online event
        client2 = ioClient(`http://localhost:${serverPort}`, {
          auth: { token: token2 }
        });
      });

      // Client1 should receive user_online event when client2 connects
      client1.on('user_online', (data) => {
        expect(data.userId).toBe(user2.id);
        done();
      });
    });

    it('should maintain list of online users', (done) => {
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        // Check that user is tracked in onlineUsers
        const onlineUserIds = Array.from(onlineUsers.values());
        expect(onlineUserIds).toContain(user1.id);
        expect(onlineUsers.size).toBe(1);
        done();
      });
    });

    it('should track multiple connections from same user', (done) => {
      let connectCount = 0;

      const checkBothConnected = () => {
        connectCount++;
        if (connectCount === 2) {
          // Both connections should be tracked
          expect(onlineUsers.size).toBe(2);
          
          // Both should map to same userId
          const userIds = Array.from(onlineUsers.values());
          expect(userIds.filter(id => id === user1.id).length).toBe(2);
          done();
        }
      };

      // Connect same user twice (e.g., two browser tabs)
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client2 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', checkBothConnected);
      client2.on('authenticated', checkBothConnected);
    });
  });

  describe('Requirement 7.2: Disconnect Terminates Session', () => {
    it('should emit user_offline event when user disconnects', (done) => {
      // Create observer client
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      // Set up user_offline listener before connecting client2
      client1.on('user_offline', (data) => {
        expect(data.userId).toBe(user2.id);
        done();
      });

      client1.on('authenticated', () => {
        // Connect second client
        client2 = ioClient(`http://localhost:${serverPort}`, {
          auth: { token: token2 }
        });

        client2.on('authenticated', () => {
          // Disconnect client2
          client2.disconnect();
        });
      });
    });

    it('should remove user from online users list on disconnect', (done) => {
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        expect(onlineUsers.size).toBe(1);
        
        // Disconnect
        client1.disconnect();
        
        // Give it a moment to process disconnect
        setTimeout(() => {
          expect(onlineUsers.size).toBe(0);
          done();
        }, 100);
      });
    });

    it('should NOT emit user_offline if user has other active connections', (done) => {
      let offlineEmitted = false;

      // Connect same user twice
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        client2 = ioClient(`http://localhost:${serverPort}`, {
          auth: { token: token1 }
        });

        client2.on('authenticated', () => {
          // Create observer with different user
          client3 = ioClient(`http://localhost:${serverPort}`, {
            auth: { token: token2 }
          });

          client3.on('user_offline', (data) => {
            if (data.userId === user1.id) {
              offlineEmitted = true;
            }
          });

          client3.on('authenticated', () => {
            // Disconnect one of user1's connections
            client1.disconnect();
            
            // Wait to see if user_offline is emitted
            setTimeout(() => {
              expect(offlineEmitted).toBe(false);
              expect(onlineUsers.size).toBe(2); // client2 and client3 still connected
              done();
            }, 200);
          });
        });
      });
    });

    it('should emit user_offline only when last connection closes', (done) => {
      // Connect same user twice
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        client2 = ioClient(`http://localhost:${serverPort}`, {
          auth: { token: token1 }
        });

        client2.on('authenticated', () => {
          // Create observer with different user
          client3 = ioClient(`http://localhost:${serverPort}`, {
            auth: { token: token2 }
          });

          client3.on('user_offline', (data) => {
            if (data.userId === user1.id) {
              // This should only happen after client2 disconnects
              expect(client1.connected).toBe(false);
              expect(client2.connected).toBe(false);
              done();
            }
          });

          client3.on('authenticated', () => {
            // Disconnect first connection - should NOT emit offline
            client1.disconnect();
            
            // Wait a bit, then disconnect second connection
            setTimeout(() => {
              client2.disconnect();
            }, 100);
          });
        });
      });
    });
  });

  describe('Integration: Complete Presence Flow', () => {
    it('should handle complete connect-disconnect cycle', (done) => {
      const events = [];

      // Create observer
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        events.push('client1_authenticated');
        
        // Connect second user
        client2 = ioClient(`http://localhost:${serverPort}`, {
          auth: { token: token2 }
        });
      });

      client1.on('user_online', (data) => {
        if (data.userId === user2.id) {
          events.push('user2_online');
          
          // Verify online users list
          expect(onlineUsers.size).toBe(2);
          
          // Disconnect user2
          client2.disconnect();
        }
      });

      client1.on('user_offline', (data) => {
        if (data.userId === user2.id) {
          events.push('user2_offline');
          
          // Verify online users list
          expect(onlineUsers.size).toBe(1);
          
          // Verify event sequence
          expect(events).toEqual([
            'client1_authenticated',
            'user2_online',
            'user2_offline'
          ]);
          
          done();
        }
      });
    });

    it('should handle multiple users connecting and disconnecting', (done) => {
      const onlineEvents = [];
      const offlineEvents = [];

      // Create observer
      client1 = ioClient(`http://localhost:${serverPort}`, {
        auth: { token: token1 }
      });

      client1.on('authenticated', () => {
        // Connect user2
        client2 = ioClient(`http://localhost:${serverPort}`, {
          auth: { token: token2 }
        });
      });

      client1.on('user_online', (data) => {
        onlineEvents.push(data.userId);
        
        if (data.userId === user2.id) {
          // Disconnect user2
          setTimeout(() => client2.disconnect(), 50);
        }
      });

      client1.on('user_offline', (data) => {
        offlineEvents.push(data.userId);
        
        if (data.userId === user2.id) {
          expect(onlineEvents).toContain(user2.id);
          expect(offlineEvents).toContain(user2.id);
          expect(onlineUsers.size).toBe(1); // Only client1 remains
          done();
        }
      });
    });
  });
});
