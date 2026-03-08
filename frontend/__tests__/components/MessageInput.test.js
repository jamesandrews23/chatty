import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import MessageInput from '../../src/components/MessageInput.vue';

describe('MessageInput', () => {
  let store;
  let mockSendMessage;
  let mockEmit;
  
  beforeEach(() => {
    mockSendMessage = vi.fn().mockResolvedValue();
    mockEmit = vi.fn().mockResolvedValue();
    
    store = createStore({
      modules: {
        socket: {
          namespaced: true,
          state: {
            connected: true
          },
          actions: {
            emit: mockEmit
          }
        },
        chat: {
          namespaced: true,
          actions: {
            sendMessage: mockSendMessage
          }
        }
      }
    });
  });
  
  /**
   * Requirements 6.2: Provide text input field for composing messages
   */
  it('should render text input field', () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    expect(textarea.exists()).toBe(true);
    expect(textarea.attributes('placeholder')).toBe('Type a message...');
  });
  
  /**
   * Requirements 6.3: Provide send button to submit messages
   */
  it('should render send button', () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const button = wrapper.find('button');
    expect(button.exists()).toBe(true);
    expect(button.text()).toBe('Send');
  });
  
  /**
   * Requirements 6.3: Handle Enter key for message submission
   */
  it('should send message when Enter key is pressed', async () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Hello world');
    
    // Simulate Enter key press
    await textarea.trigger('keydown.enter', { key: 'Enter' });
    
    expect(mockSendMessage).toHaveBeenCalledWith(expect.anything(), {
      recipientId: 'user-123',
      content: 'Hello world'
    });
  });
  
  /**
   * Requirements 6.3: Submit messages via send button
   */
  it('should send message when send button is clicked', async () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Test message');
    
    const button = wrapper.find('button');
    await button.trigger('click');
    
    expect(mockSendMessage).toHaveBeenCalledWith(expect.anything(), {
      recipientId: 'user-123',
      content: 'Test message'
    });
  });
  
  /**
   * Requirements 6.3: Emit typing indicators while user is typing
   */
  it('should emit typing_start when user starts typing', async () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('T');
    await textarea.trigger('input');
    
    expect(mockEmit).toHaveBeenCalledWith(expect.anything(), {
      event: 'typing_start',
      data: { recipientId: 'user-123' }
    });
  });
  
  /**
   * Requirements 6.3: Stop typing indicator after inactivity
   */
  it('should emit typing_stop after user stops typing', async () => {
    vi.useFakeTimers();
    
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Test');
    await textarea.trigger('input');
    
    // Fast-forward time by 2 seconds
    vi.advanceTimersByTime(2000);
    await wrapper.vm.$nextTick();
    
    expect(mockEmit).toHaveBeenCalledWith(expect.anything(), {
      event: 'typing_stop',
      data: { recipientId: 'user-123' }
    });
    
    vi.useRealTimers();
  });
  
  /**
   * Requirements 6.2: Disable input when no recipient is selected
   */
  it('should disable input when no recipient is selected', () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: null
      }
    });
    
    const textarea = wrapper.find('textarea');
    expect(textarea.attributes('disabled')).toBeDefined();
  });
  
  /**
   * Requirements 6.3: Disable send button when message is empty
   */
  it('should disable send button when message is empty', () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const button = wrapper.find('button');
    expect(button.attributes('disabled')).toBeDefined();
  });
  
  /**
   * Requirements 6.3: Enable send button when message has content
   */
  it('should enable send button when message has content', async () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Hello');
    
    const button = wrapper.find('button');
    expect(button.attributes('disabled')).toBeUndefined();
  });
  
  /**
   * Requirements 6.2: Clear input after successful message send
   */
  it('should clear input after sending message', async () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Test message');
    
    const button = wrapper.find('button');
    await button.trigger('click');
    
    // Wait for async operations
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    
    expect(wrapper.vm.messageText).toBe('');
  });
  
  /**
   * Requirements 6.3: Validate message length
   */
  it('should show error for messages exceeding 5000 characters', async () => {
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const longMessage = 'a'.repeat(5001);
    const textarea = wrapper.find('textarea');
    await textarea.setValue(longMessage);
    
    const button = wrapper.find('button');
    await button.trigger('click');
    
    await wrapper.vm.$nextTick();
    
    expect(wrapper.text()).toContain('Message is too long');
    expect(mockSendMessage).not.toHaveBeenCalled();
  });
  
  /**
   * Requirements 6.3: Handle send failures gracefully
   */
  it('should display error message when send fails', async () => {
    mockSendMessage.mockRejectedValue(new Error('Network error'));
    
    const wrapper = mount(MessageInput, {
      global: {
        plugins: [store]
      },
      props: {
        recipientId: 'user-123'
      }
    });
    
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Test message');
    
    const button = wrapper.find('button');
    await button.trigger('click');
    
    // Wait for async operations
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    
    expect(wrapper.text()).toContain('Failed to send message');
  });
});
