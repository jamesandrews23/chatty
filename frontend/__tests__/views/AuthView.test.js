import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import AuthView from '../../src/views/AuthView.vue';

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
          login: vi.fn(),
          register: vi.fn()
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
  return mount(AuthView, {
    global: {
      plugins: [store],
      mocks: {
        $router: mockRouter
      }
    },
    ...options
  });
};

describe('AuthView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = createMockStore();
  });

  describe('Component Rendering', () => {
    it('should render login form with email and password inputs', () => {
      wrapper = mountComponent();

      expect(wrapper.find('h1').text()).toBe('Chat App');
      expect(wrapper.find('#email').exists()).toBe(true);
      expect(wrapper.find('#password').exists()).toBe(true);
      expect(wrapper.find('button[type="submit"]').exists()).toBe(true);
    });

    it('should have proper input attributes', () => {
      wrapper = mountComponent();

      const emailInput = wrapper.find('#email');
      const passwordInput = wrapper.find('#password');

      expect(emailInput.attributes('type')).toBe('email');
      expect(emailInput.attributes('required')).toBeDefined();
      expect(passwordInput.attributes('type')).toBe('password');
      expect(passwordInput.attributes('required')).toBeDefined();
    });
  });

  describe('Email Validation - Requirement 1.3', () => {
    it('should show error for invalid email format', async () => {
      wrapper = mountComponent();

      const emailInput = wrapper.find('#email');
      await emailInput.setValue('invalid-email');
      await emailInput.trigger('blur');

      expect(wrapper.vm.emailError).toBe('Please enter a valid email address');
      expect(wrapper.find('.error-message').text()).toContain('Please enter a valid email address');
    });

    it('should show error for empty email', async () => {
      wrapper = mountComponent();

      const emailInput = wrapper.find('#email');
      await emailInput.setValue('');
      await emailInput.trigger('blur');

      expect(wrapper.vm.emailError).toBe('Email is required');
    });

    it('should accept valid email format', async () => {
      wrapper = mountComponent();

      const emailInput = wrapper.find('#email');
      await emailInput.setValue('test@example.com');
      await emailInput.trigger('blur');

      expect(wrapper.vm.emailError).toBe('');
    });

    it('should validate various email formats', async () => {
      wrapper = mountComponent();
      const emailInput = wrapper.find('#email');

      // Valid emails
      const validEmails = [
        'user@example.com',
        'user.name@example.com',
        'user+tag@example.co.uk',
        'user123@test-domain.com'
      ];

      for (const email of validEmails) {
        await emailInput.setValue(email);
        await emailInput.trigger('blur');
        expect(wrapper.vm.emailError).toBe('');
      }

      // Invalid emails
      const invalidEmails = [
        'notanemail',
        '@example.com',
        'user@',
        'user @example.com',
        'user@.com'
      ];

      for (const email of invalidEmails) {
        await emailInput.setValue(email);
        await emailInput.trigger('blur');
        expect(wrapper.vm.emailError).toBe('Please enter a valid email address');
      }
    });
  });

  describe('Password Validation - Requirement 1.4', () => {
    it('should show error for password shorter than 8 characters', async () => {
      wrapper = mountComponent();

      const passwordInput = wrapper.find('#password');
      await passwordInput.setValue('short');
      await passwordInput.trigger('blur');

      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters long');
      expect(wrapper.find('.error-message').text()).toContain('Password must be at least 8 characters long');
    });

    it('should show error for empty password', async () => {
      wrapper = mountComponent();

      const passwordInput = wrapper.find('#password');
      await passwordInput.setValue('');
      await passwordInput.trigger('blur');

      expect(wrapper.vm.passwordError).toBe('Password is required');
    });

    it('should accept password with 8 or more characters', async () => {
      wrapper = mountComponent();

      const passwordInput = wrapper.find('#password');
      await passwordInput.setValue('password123');
      await passwordInput.trigger('blur');

      expect(wrapper.vm.passwordError).toBe('');
    });

    it('should accept exactly 8 characters', async () => {
      wrapper = mountComponent();

      const passwordInput = wrapper.find('#password');
      await passwordInput.setValue('12345678');
      await passwordInput.trigger('blur');

      expect(wrapper.vm.passwordError).toBe('');
    });
  });

  describe('Form Submission - Requirement 1.2', () => {
    it('should dispatch login action with credentials on valid form submission', async () => {
      const loginAction = vi.fn().mockResolvedValue({ user: {}, accessToken: 'token' });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('password123');
      await wrapper.find('form').trigger('submit.prevent');

      expect(loginAction).toHaveBeenCalledWith(
        expect.anything(),
        { email: 'test@example.com', password: 'password123' }
      );
    });

    it('should redirect to chat view on successful login', async () => {
      const loginAction = vi.fn().mockResolvedValue({ user: {}, accessToken: 'token' });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('password123');
      await wrapper.find('form').trigger('submit.prevent');

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockRouter.push).toHaveBeenCalledWith('/chat');
    });

    it('should not submit form with invalid email', async () => {
      const loginAction = vi.fn();
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('invalid-email');
      await wrapper.find('#password').setValue('password123');
      await wrapper.find('form').trigger('submit.prevent');

      expect(loginAction).not.toHaveBeenCalled();
      expect(wrapper.vm.emailError).toBe('Please enter a valid email address');
    });

    it('should not submit form with short password', async () => {
      const loginAction = vi.fn();
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('short');
      await wrapper.find('form').trigger('submit.prevent');

      expect(loginAction).not.toHaveBeenCalled();
      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters long');
    });

    it('should show loading state during login', async () => {
      const loginAction = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('password123');
      
      const submitPromise = wrapper.find('form').trigger('submit.prevent');

      await wrapper.vm.$nextTick();
      expect(wrapper.vm.isLoading).toBe(true);
      expect(wrapper.find('button[type="submit"]').text()).toBe('Logging in...');
      expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined();

      await submitPromise;
      await wrapper.vm.$nextTick();
    });
  });

  describe('Error Display - Requirement 1.5', () => {
    it('should display error message for 401 unauthorized', async () => {
      const loginAction = vi.fn().mockRejectedValue({
        response: {
          status: 401,
          data: { message: 'Invalid email or password' }
        }
      });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('wrongpassword');
      await wrapper.find('form').trigger('submit.prevent');

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.authError).toBe('Invalid email or password');
      expect(wrapper.find('.error-box').text()).toContain('Invalid email or password');
    });

    it('should display error message for rate limiting (429)', async () => {
      const loginAction = vi.fn().mockRejectedValue({
        response: {
          status: 429,
          data: { message: 'Too many requests' }
        }
      });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('password123');
      await wrapper.find('form').trigger('submit.prevent');

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.authError).toBe('Too many login attempts. Please try again later.');
    });

    it('should display generic error for network issues', async () => {
      const loginAction = vi.fn().mockRejectedValue({
        request: {}
      });
      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('password123');
      await wrapper.find('form').trigger('submit.prevent');

      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.authError).toBe('Unable to connect to server. Please check your connection.');
    });

    it('should clear previous errors on new submission', async () => {
      const loginAction = vi.fn()
        .mockRejectedValueOnce({
          response: { status: 401, data: { message: 'Invalid credentials' } }
        })
        .mockResolvedValueOnce({ user: {}, accessToken: 'token' });

      store = createStore({
        modules: {
          auth: {
            namespaced: true,
            actions: {
              login: loginAction
            }
          }
        }
      });

      wrapper = mountComponent();

      // First submission - fails
      await wrapper.find('#email').setValue('test@example.com');
      await wrapper.find('#password').setValue('wrongpassword');
      await wrapper.find('form').trigger('submit.prevent');
      await wrapper.vm.$nextTick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(wrapper.vm.authError).toBe('Invalid credentials');

      // Second submission - succeeds
      await wrapper.find('#password').setValue('correctpassword');
      await wrapper.find('form').trigger('submit.prevent');
      await wrapper.vm.$nextTick();

      expect(wrapper.vm.authError).toBe('');
    });
  });
});

describe('Registration Form - Mode Toggle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = createMockStore();
  });

  it('should render mode toggle buttons', () => {
    wrapper = mountComponent();

    const toggleButtons = wrapper.findAll('.toggle-button');
    expect(toggleButtons).toHaveLength(2);
    expect(toggleButtons[0].text()).toBe('Login');
    expect(toggleButtons[1].text()).toBe('Register');
  });

  it('should show login form by default', () => {
    wrapper = mountComponent();

    expect(wrapper.vm.isRegisterMode).toBe(false);
    expect(wrapper.find('#email').exists()).toBe(true);
    expect(wrapper.find('#register-email').exists()).toBe(false);
  });

  it('should switch to registration form when register button is clicked', async () => {
    wrapper = mountComponent();

    const registerButton = wrapper.findAll('.toggle-button')[1];
    await registerButton.trigger('click');

    expect(wrapper.vm.isRegisterMode).toBe(true);
    expect(wrapper.find('#register-email').exists()).toBe(true);
    expect(wrapper.find('#register-password').exists()).toBe(true);
    expect(wrapper.find('#display-name').exists()).toBe(true);
  });

  it('should switch back to login form when login button is clicked', async () => {
    wrapper = mountComponent();

    // Switch to register
    await wrapper.findAll('.toggle-button')[1].trigger('click');
    expect(wrapper.vm.isRegisterMode).toBe(true);

    // Switch back to login
    await wrapper.findAll('.toggle-button')[0].trigger('click');
    expect(wrapper.vm.isRegisterMode).toBe(false);
    expect(wrapper.find('#email').exists()).toBe(true);
  });

  it('should apply active class to current mode button', async () => {
    wrapper = mountComponent();

    const [loginButton, registerButton] = wrapper.findAll('.toggle-button');

    // Initially login is active
    expect(loginButton.classes()).toContain('active');
    expect(registerButton.classes()).not.toContain('active');

    // Switch to register
    await registerButton.trigger('click');
    expect(loginButton.classes()).not.toContain('active');
    expect(registerButton.classes()).toContain('active');
  });
});

describe('Registration Form Rendering - Requirement 1.1', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');
  });

  it('should render registration form with all required inputs', () => {
    expect(wrapper.find('#register-email').exists()).toBe(true);
    expect(wrapper.find('#register-password').exists()).toBe(true);
    expect(wrapper.find('#display-name').exists()).toBe(true);
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true);
  });

  it('should have proper input attributes for registration form', () => {
    const emailInput = wrapper.find('#register-email');
    const passwordInput = wrapper.find('#register-password');
    const displayNameInput = wrapper.find('#display-name');

    expect(emailInput.attributes('type')).toBe('email');
    expect(emailInput.attributes('required')).toBeDefined();
    expect(passwordInput.attributes('type')).toBe('password');
    expect(passwordInput.attributes('required')).toBeDefined();
    expect(displayNameInput.attributes('type')).toBe('text');
    expect(displayNameInput.attributes('required')).toBeDefined();
  });

  it('should have appropriate placeholders', () => {
    expect(wrapper.find('#register-email').attributes('placeholder')).toBe('Enter your email');
    expect(wrapper.find('#register-password').attributes('placeholder')).toBe('Enter your password (min 8 characters)');
    expect(wrapper.find('#display-name').attributes('placeholder')).toBe('Enter your display name');
  });
});

describe('Registration Email Validation - Requirement 1.3', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');
  });

  it('should show error for invalid email format', async () => {
    const emailInput = wrapper.find('#register-email');
    await emailInput.setValue('invalid-email');
    await emailInput.trigger('blur');

    expect(wrapper.vm.registerEmailError).toBe('Please enter a valid email address');
  });

  it('should show error for empty email', async () => {
    const emailInput = wrapper.find('#register-email');
    await emailInput.setValue('');
    await emailInput.trigger('blur');

    expect(wrapper.vm.registerEmailError).toBe('Email is required');
  });

  it('should accept valid email format', async () => {
    const emailInput = wrapper.find('#register-email');
    await emailInput.setValue('newuser@example.com');
    await emailInput.trigger('blur');

    expect(wrapper.vm.registerEmailError).toBe('');
  });
});

describe('Registration Password Validation - Requirement 1.4', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');
  });

  it('should show error for password shorter than 8 characters', async () => {
    const passwordInput = wrapper.find('#register-password');
    await passwordInput.setValue('short');
    await passwordInput.trigger('blur');

    expect(wrapper.vm.registerPasswordError).toBe('Password must be at least 8 characters long');
  });

  it('should show error for empty password', async () => {
    const passwordInput = wrapper.find('#register-password');
    await passwordInput.setValue('');
    await passwordInput.trigger('blur');

    expect(wrapper.vm.registerPasswordError).toBe('Password is required');
  });

  it('should accept password with 8 or more characters', async () => {
    const passwordInput = wrapper.find('#register-password');
    await passwordInput.setValue('password123');
    await passwordInput.trigger('blur');

    expect(wrapper.vm.registerPasswordError).toBe('');
  });

  it('should accept exactly 8 characters', async () => {
    const passwordInput = wrapper.find('#register-password');
    await passwordInput.setValue('12345678');
    await passwordInput.trigger('blur');

    expect(wrapper.vm.registerPasswordError).toBe('');
  });
});

describe('Display Name Validation - Requirement 1.1', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');
  });

  it('should show error for empty display name', async () => {
    const displayNameInput = wrapper.find('#display-name');
    await displayNameInput.setValue('');
    await displayNameInput.trigger('blur');

    expect(wrapper.vm.displayNameError).toBe('Display name is required');
  });

  it('should show error for whitespace-only display name', async () => {
    const displayNameInput = wrapper.find('#display-name');
    await displayNameInput.setValue('   ');
    await displayNameInput.trigger('blur');

    expect(wrapper.vm.displayNameError).toBe('Display name is required');
  });

  it('should accept valid display name', async () => {
    const displayNameInput = wrapper.find('#display-name');
    await displayNameInput.setValue('John Doe');
    await displayNameInput.trigger('blur');

    expect(wrapper.vm.displayNameError).toBe('');
  });
});

describe('Registration Form Submission - Requirement 1.1', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');
  });

  it('should dispatch register action with user data on valid form submission', async () => {
    const registerAction = vi.fn().mockResolvedValue({ user: {}, accessToken: 'token' });
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('newuser@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('New User');
    await wrapper.find('form').trigger('submit.prevent');

    expect(registerAction).toHaveBeenCalledWith(
      expect.anything(),
      { 
        email: 'newuser@example.com', 
        password: 'password123',
        displayName: 'New User'
      }
    );
  });

  it('should redirect to chat view on successful registration', async () => {
    const registerAction = vi.fn().mockResolvedValue({ user: {}, accessToken: 'token' });
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('newuser@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('New User');
    await wrapper.find('form').trigger('submit.prevent');

    await wrapper.vm.$nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(mockRouter.push).toHaveBeenCalledWith('/chat');
  });

  it('should not submit form with invalid email', async () => {
    const registerAction = vi.fn();
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('invalid-email');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('New User');
    await wrapper.find('form').trigger('submit.prevent');

    expect(registerAction).not.toHaveBeenCalled();
    expect(wrapper.vm.registerEmailError).toBe('Please enter a valid email address');
  });

  it('should not submit form with short password', async () => {
    const registerAction = vi.fn();
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('newuser@example.com');
    await wrapper.find('#register-password').setValue('short');
    await wrapper.find('#display-name').setValue('New User');
    await wrapper.find('form').trigger('submit.prevent');

    expect(registerAction).not.toHaveBeenCalled();
    expect(wrapper.vm.registerPasswordError).toBe('Password must be at least 8 characters long');
  });

  it('should not submit form with empty display name', async () => {
    const registerAction = vi.fn();
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('newuser@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('');
    await wrapper.find('form').trigger('submit.prevent');

    expect(registerAction).not.toHaveBeenCalled();
    expect(wrapper.vm.displayNameError).toBe('Display name is required');
  });

  it('should show loading state during registration', async () => {
    const registerAction = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('newuser@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('New User');
    
    const submitPromise = wrapper.find('form').trigger('submit.prevent');

    await wrapper.vm.$nextTick();
    expect(wrapper.vm.isLoading).toBe(true);
    expect(wrapper.find('button[type="submit"]').text()).toBe('Registering...');
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined();

    await submitPromise;
    await wrapper.vm.$nextTick();
  });
});

describe('Registration Error Handling - Duplicate Email', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');
  });

  it('should display error message for duplicate email (409)', async () => {
    const registerAction = vi.fn().mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'An account with this email already exists' }
      }
    });
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('existing@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('New User');
    await wrapper.find('form').trigger('submit.prevent');

    await wrapper.vm.$nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(wrapper.vm.authError).toBe('An account with this email already exists');
    expect(wrapper.find('.error-box').text()).toContain('An account with this email already exists');
  });

  it('should display error message for validation errors (400)', async () => {
    const registerAction = vi.fn().mockRejectedValue({
      response: {
        status: 400,
        data: { message: 'Invalid registration data' }
      }
    });
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('test@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('Test User');
    await wrapper.find('form').trigger('submit.prevent');

    await wrapper.vm.$nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(wrapper.vm.authError).toBe('Invalid registration data');
  });

  it('should display generic error for network issues', async () => {
    const registerAction = vi.fn().mockRejectedValue({
      request: {}
    });
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    await wrapper.find('#register-email').setValue('test@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('Test User');
    await wrapper.find('form').trigger('submit.prevent');

    await wrapper.vm.$nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(wrapper.vm.authError).toBe('Unable to connect to server. Please check your connection.');
  });

  it('should clear previous errors on new submission', async () => {
    const registerAction = vi.fn()
      .mockRejectedValueOnce({
        response: { status: 409, data: { message: 'Email already exists' } }
      })
      .mockResolvedValueOnce({ user: {}, accessToken: 'token' });

    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          actions: {
            login: vi.fn(),
            register: registerAction
          }
        }
      }
    });

    wrapper = mountComponent();
    await wrapper.findAll('.toggle-button')[1].trigger('click');

    // First submission - fails
    await wrapper.find('#register-email').setValue('existing@example.com');
    await wrapper.find('#register-password').setValue('password123');
    await wrapper.find('#display-name').setValue('Test User');
    await wrapper.find('form').trigger('submit.prevent');
    await wrapper.vm.$nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(wrapper.vm.authError).toBe('Email already exists');

    // Second submission - succeeds
    await wrapper.find('#register-email').setValue('new@example.com');
    await wrapper.find('form').trigger('submit.prevent');
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.authError).toBe('');
  });
});

describe('Social Media Login Buttons - Requirements 2.1, 2.2', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = createMockStore();
    wrapper = mountComponent();
  });

  it('should render Google and Facebook login buttons', () => {
    const socialButtons = wrapper.findAll('.social-button');
    expect(socialButtons).toHaveLength(2);
    
    const googleButton = wrapper.find('.google-button');
    const facebookButton = wrapper.find('.facebook-button');
    
    expect(googleButton.exists()).toBe(true);
    expect(facebookButton.exists()).toBe(true);
    expect(googleButton.text()).toContain('Google');
    expect(facebookButton.text()).toContain('Facebook');
  });

  it('should render social login divider', () => {
    const divider = wrapper.find('.social-login-divider');
    expect(divider.exists()).toBe(true);
    expect(divider.text()).toContain('or continue with');
  });

  it('should redirect to Google OAuth endpoint when Google button is clicked', async () => {
    // Mock window.location.href
    delete window.location;
    window.location = { href: '' };
    
    const googleButton = wrapper.find('.google-button');
    await googleButton.trigger('click');
    
    expect(window.location.href).toBe('http://localhost:3000/api/auth/google');
  });

  it('should redirect to Facebook OAuth endpoint when Facebook button is clicked', async () => {
    // Mock window.location.href
    delete window.location;
    window.location = { href: '' };
    
    const facebookButton = wrapper.find('.facebook-button');
    await facebookButton.trigger('click');
    
    expect(window.location.href).toBe('http://localhost:3000/api/auth/facebook');
  });

  it('should disable social login buttons when loading', async () => {
    wrapper.vm.isLoading = true;
    await wrapper.vm.$nextTick();
    
    const googleButton = wrapper.find('.google-button');
    const facebookButton = wrapper.find('.facebook-button');
    
    expect(googleButton.attributes('disabled')).toBeDefined();
    expect(facebookButton.attributes('disabled')).toBeDefined();
  });

  it('should render social login buttons in registration mode', async () => {
    await wrapper.findAll('.toggle-button')[1].trigger('click');
    
    const socialButtons = wrapper.findAll('.social-button');
    expect(socialButtons).toHaveLength(2);
    
    const googleButton = wrapper.find('.google-button');
    const facebookButton = wrapper.find('.facebook-button');
    
    expect(googleButton.exists()).toBe(true);
    expect(facebookButton.exists()).toBe(true);
  });

  it('should have proper button types for social login buttons', () => {
    const googleButton = wrapper.find('.google-button');
    const facebookButton = wrapper.find('.facebook-button');
    
    expect(googleButton.attributes('type')).toBe('button');
    expect(facebookButton.attributes('type')).toBe('button');
  });

  it('should render social login icons', () => {
    const googleIcon = wrapper.find('.google-button .social-icon');
    const facebookIcon = wrapper.find('.facebook-button .social-icon');
    
    expect(googleIcon.exists()).toBe(true);
    expect(facebookIcon.exists()).toBe(true);
  });
});
