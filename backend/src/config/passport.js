import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as JwtStrategy, ExtractJwt } from 'passport-jwt';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import dotenv from 'dotenv';
import AuthService from '../services/AuthService.js';
import db from '../models/index.js';

const { User } = db;

dotenv.config();

export const configurePassport = () => {
  // Local strategy configuration
  passport.use(new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password'
  }, async (email, password, done) => {
    try {
      const result = await AuthService.login(email, password);
      return done(null, result);
    } catch (error) {
      return done(null, false, { message: error.message });
    }
  }));

  // JWT strategy configuration
  passport.use(new JwtStrategy({
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: process.env.JWT_SECRET
  }, async (payload, done) => {
    try {
      const user = await User.findByPk(payload.userId);
      if (!user) {
        return done(null, false);
      }
      return done(null, {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider
      });
    } catch (error) {
      return done(error, false);
    }
  }));

  // Google OAuth strategy
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/auth/google/callback'
    }, async (accessToken, refreshToken, profile, done) => {
      try {
        const result = await AuthService.validateOAuth('google', profile);
        return done(null, result);
      } catch (error) {
        return done(error, false);
      }
    }));
  }

  // Facebook OAuth strategy
  if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
    passport.use(new FacebookStrategy({
      clientID: process.env.FACEBOOK_APP_ID,
      clientSecret: process.env.FACEBOOK_APP_SECRET,
      callbackURL: process.env.FACEBOOK_CALLBACK_URL || 'http://localhost:3000/api/auth/facebook/callback',
      profileFields: ['id', 'emails', 'name', 'displayName']
    }, async (accessToken, refreshToken, profile, done) => {
      try {
        const result = await AuthService.validateOAuth('facebook', profile);
        return done(null, result);
      } catch (error) {
        return done(error, false);
      }
    }));
  }
};

export default passport;
