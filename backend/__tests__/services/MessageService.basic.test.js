import { describe, it, expect } from '@jest/globals';
import MessageService from '../../src/services/MessageService.js';

describe('MessageService - Basic Functionality', () => {

  describe('validateMessageContent', () => {
    it('should validate correct message content', () => {
      const result = MessageService.validateMessageContent('Hello, world!');
      expect(result.valid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should reject empty message', () => {
      const result = MessageService.validateMessageContent('');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('required');
    });

    it('should reject whitespace-only message', () => {
      const result = MessageService.validateMessageContent('   ');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('empty');
    });

    it('should reject message exceeding 5000 characters', () => {
      const longMessage = 'a'.repeat(5001);
      const result = MessageService.validateMessageContent(longMessage);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('5000');
    });

    it('should accept message with exactly 5000 characters', () => {
      const maxMessage = 'a'.repeat(5000);
      const result = MessageService.validateMessageContent(maxMessage);
      expect(result.valid).toBe(true);
    });

    it('should reject null or undefined content', () => {
      const result1 = MessageService.validateMessageContent(null);
      expect(result1.valid).toBe(false);

      const result2 = MessageService.validateMessageContent(undefined);
      expect(result2.valid).toBe(false);
    });
  });

  describe('sanitizeContent', () => {
    it('should sanitize HTML special characters', () => {
      const input = '<script>alert("XSS")</script>';
      const output = MessageService.sanitizeContent(input);
      expect(output).not.toContain('<script>');
      expect(output).toContain('&lt;');
      expect(output).toContain('&gt;');
    });

    it('should sanitize quotes', () => {
      const input = 'He said "Hello" and \'Goodbye\'';
      const output = MessageService.sanitizeContent(input);
      expect(output).toContain('&quot;');
      expect(output).toContain('&#x27;');
    });

    it('should trim whitespace', () => {
      const input = '  Hello World  ';
      const output = MessageService.sanitizeContent(input);
      expect(output).toBe('Hello World');
    });
  });
});
