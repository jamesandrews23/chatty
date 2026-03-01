import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import AuthService from '../../src/services/AuthService.js';

describe('AuthService - Basic Validation', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
    process.env.JWT_ACCESS_EXPIRY = '15m';
    process.env.JWT_REFRESH_EXPIRY = '7d';
  });

  describe('validateEmail', () => {
    it('should return true for valid email addresses', () => {
      expect(AuthService.validateEmail('test@example.com')).toBe(true);
      expect(AuthService.validateEmail('user.name+tag@example.co.uk')).toBe(true);
      expect(AuthService.validateEmail('user123@test-domain.com')).toBe(true);
    });

    it('should return false for invalid email addresses', () => {
      expect(AuthService.validateEmail('invalid')).toBe(false);
      expect(AuthService.validateEmail('invalid@')).toBe(false);
      expect(AuthService.validateEmail('@example.com')).toBe(false);
      expect(AuthService.validateEmail('test@')).toBe(false);
      expect(AuthService.validateEmail('')).toBe(false);
      expect(AuthService.validateEmail(null)).toBe(false);
      expect(AuthService.validateEmail(undefined)).toBe(false);
    });

    it('should handle email with whitespace', () => {
      expect(AuthService.validateEmail(' test@example.com ')).toBe(true);
    });
  });

  describe('validatePassword', () => {
    it('should return valid for password with 8 or more characters', () => {
      const result1 = AuthService.validatePassword('password123');
      expect(result1.valid).toBe(true);

      const result2 = AuthService.validatePassword('12345678');
      expect(result2.valid).toBe(true);

      const result3 = AuthService.validatePassword('a'.repeat(100));
      expect(result3.valid).toBe(true);
    });

    it('should return invalid for password with less than 8 characters', () => {
      const result = AuthService.validatePassword('pass');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('at least 8 characters');
    });

    it('should return invalid for empty password', () => {
      const result = AuthService.validatePassword('');
      expect(result.valid).toBe(false);
      expect(result.error).toBeTruthy();
    });

    it('should return invalid for null or undefined password', () => {
      const result1 = AuthService.validatePassword(null);
      expect(result1.valid).toBe(false);

      const result2 = AuthService.validatePassword(undefined);
      expect(result2.valid).toBe(false);
    });

    it('should return invalid for exactly 7 characters', () => {
      const result = AuthService.validatePassword('1234567');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('at least 8 characters');
    });
  });

  describe('generateTokens', () => {
    it('should generate tokens with userId', () => {
      const userId = 'test-user-123';
      const tokens = AuthService.generateTokens(userId);

      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');
      expect(typeof tokens.accessToken).toBe('string');
      expect(typeof tokens.refreshToken).toBe('string');
      expect(tokens.accessToken).not.toBe(tokens.refreshToken);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify valid access token', () => {
      const userId = 'test-user-123';
      const tokens = AuthService.generateTokens(userId);

      const decoded = AuthService.verifyAccessToken(tokens.accessToken);

      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('access');
    });

    it('should throw error for invalid token', () => {
      expect(() => {
        AuthService.verifyAccessToken('invalid-token');
      }).toThrow('Invalid or expired access token');
    });

    it('should throw error for refresh token used as access token', () => {
      const userId = 'test-user-123';
      const tokens = AuthService.generateTokens(userId);

      expect(() => {
        AuthService.verifyAccessToken(tokens.refreshToken);
      }).toThrow('Invalid or expired access token');
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify valid refresh token', () => {
      const userId = 'test-user-123';
      const tokens = AuthService.generateTokens(userId);

      const decoded = AuthService.verifyRefreshToken(tokens.refreshToken);

      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('refresh');
    });

    it('should throw error for invalid token', () => {
      expect(() => {
        AuthService.verifyRefreshToken('invalid-token');
      }).toThrow('Invalid or expired refresh token');
    });

    it('should throw error for access token used as refresh token', () => {
      const userId = 'test-user-123';
      const tokens = AuthService.generateTokens(userId);

      expect(() => {
        AuthService.verifyRefreshToken(tokens.accessToken);
      }).toThrow('Invalid or expired refresh token');
    });
  });
});
