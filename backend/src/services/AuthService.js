import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';

const BCRYPT_COST_FACTOR = 12;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class AuthService {
  /**
   * Validate email format
   * @param {string} email - Email address to validate
   * @returns {boolean} - True if valid, false otherwise
   */
  validateEmail(email) {
    if (!email || typeof email !== 'string') {
      return false;
    }
    return EMAIL_REGEX.test(email.trim());
  }

  /**
   * Validate password requirements
   * @param {string} password - Password to validate
   * @returns {object} - { valid: boolean, error: string }
   */
  validatePassword(password) {
    if (!password || typeof password !== 'string') {
      return { valid: false, error: 'Password is required' };
    }
    
    if (password.length < MIN_PASSWORD_LENGTH) {
      return { 
        valid: false, 
        error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long` 
      };
    }
    
    return { valid: true };
  }

  /**
   * Hash password using bcrypt
   * @param {string} password - Plain text password
   * @returns {Promise<string>} - Hashed password
   */
  async hashPassword(password) {
    return await bcrypt.hash(password, BCRYPT_COST_FACTOR);
  }

  /**
   * Compare password with hash
   * @param {string} password - Plain text password
   * @param {string} hash - Hashed password
   * @returns {Promise<boolean>} - True if match, false otherwise
   */
  async comparePassword(password, hash) {
    return await bcrypt.compare(password, hash);
  }

  /**
   * Generate JWT access and refresh tokens
   * @param {string} userId - User ID
   * @returns {object} - { accessToken, refreshToken }
   */
  generateTokens(userId) {
    const accessToken = jwt.sign(
      { userId, type: 'access' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' }
    );

    const refreshToken = jwt.sign(
      { userId, type: 'refresh' },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
    );

    return { accessToken, refreshToken };
  }

  /**
   * Verify and decode access token
   * @param {string} token - JWT access token
   * @returns {object} - Decoded token payload
   * @throws {Error} - If token is invalid or expired
   */
  verifyAccessToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.type !== 'access') {
        throw new Error('Invalid token type');
      }
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired access token');
    }
  }

  /**
   * Verify and decode refresh token
   * @param {string} token - JWT refresh token
   * @returns {object} - Decoded token payload
   * @throws {Error} - If token is invalid or expired
   */
  verifyRefreshToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired refresh token');
    }
  }

  /**
   * Register a new user with email and password
   * @param {string} email - User email
   * @param {string} password - User password
   * @param {string} displayName - User display name
   * @returns {Promise<object>} - Created user and tokens
   * @throws {Error} - If validation fails or user exists
   */
  async register(email, password, displayName) {
    // Validate email
    if (!this.validateEmail(email)) {
      throw new Error('Invalid email format');
    }

    // Validate password
    const passwordValidation = this.validatePassword(password);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.error);
    }

    // Validate display name
    if (!displayName || displayName.trim().length === 0) {
      throw new Error('Display name is required');
    }

    // Check if user already exists
    const existingUser = await User.findOne({ 
      where: { email: email.trim().toLowerCase() } 
    });
    
    if (existingUser) {
      throw new Error('An account with this email already exists');
    }

    // Hash password
    const passwordHash = await this.hashPassword(password);

    // Create user
    const user = await User.create({
      email: email.trim().toLowerCase(),
      passwordHash,
      displayName: displayName.trim(),
      authProvider: 'local'
    });

    // Generate tokens
    const tokens = this.generateTokens(user.id);

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider
      },
      ...tokens
    };
  }

  /**
   * Login user with email and password
   * @param {string} email - User email
   * @param {string} password - User password
   * @returns {Promise<object>} - User and tokens
   * @throws {Error} - If credentials are invalid
   */
  async login(email, password) {
    // Validate inputs
    if (!email || !password) {
      throw new Error('Invalid email or password');
    }

    // Find user
    const user = await User.findOne({ 
      where: { 
        email: email.trim().toLowerCase(),
        authProvider: 'local'
      } 
    });

    if (!user || !user.passwordHash) {
      throw new Error('Invalid email or password');
    }

    // Verify password
    const isValid = await this.comparePassword(password, user.passwordHash);
    if (!isValid) {
      throw new Error('Invalid email or password');
    }

    // Generate tokens
    const tokens = this.generateTokens(user.id);

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider
      },
      ...tokens
    };
  }

  /**
   * Store refresh token in database
   * @param {string} userId - User ID
   * @param {string} token - Refresh token
   * @returns {Promise<void>}
   */
  async storeRefreshToken(userId, token) {
    const decoded = this.verifyRefreshToken(token);
    const expiresAt = new Date(decoded.exp * 1000);

    await RefreshToken.create({
      userId,
      token,
      expiresAt
    });
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refreshToken - Refresh token
   * @returns {Promise<object>} - New access token
   * @throws {Error} - If refresh token is invalid
   */
  async refreshAccessToken(refreshToken) {
    // Verify token
    const decoded = this.verifyRefreshToken(refreshToken);

    // Check if token exists in database
    const storedToken = await RefreshToken.findOne({
      where: {
        token: refreshToken,
        userId: decoded.userId,
        expiresAt: { [Op.gt]: new Date() }
      }
    });

    if (!storedToken) {
      throw new Error('Invalid or expired refresh token');
    }

    // Generate new access token
    const accessToken = jwt.sign(
      { userId: decoded.userId, type: 'access' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' }
    );

    return { accessToken };
  }

  /**
   * Revoke refresh token (logout)
   * @param {string} refreshToken - Refresh token to revoke
   * @returns {Promise<void>}
   */
  async revokeRefreshToken(refreshToken) {
    await RefreshToken.destroy({
      where: { token: refreshToken }
    });
  }

  /**
   * Validate OAuth profile and create/retrieve user
   * @param {string} provider - OAuth provider (google, facebook)
   * @param {object} profile - OAuth profile data
   * @returns {Promise<object>} - User and tokens
   */
  async validateOAuth(provider, profile) {
    if (!profile || !profile.id) {
      throw new Error('Invalid OAuth profile');
    }

    // Check if user exists with this OAuth ID
    let user = await User.findOne({
      where: {
        authProvider: provider,
        oauthId: profile.id
      }
    });

    // If user doesn't exist, create new user
    if (!user) {
      const displayName = profile.displayName || 
                         `${profile.name?.givenName || ''} ${profile.name?.familyName || ''}`.trim() ||
                         profile.emails?.[0]?.value?.split('@')[0] ||
                         'User';

      user = await User.create({
        email: profile.emails?.[0]?.value || null,
        displayName,
        authProvider: provider,
        oauthId: profile.id
      });
    }

    // Generate tokens
    const tokens = this.generateTokens(user.id);

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider
      },
      ...tokens
    };
  }
}

export default new AuthService();
