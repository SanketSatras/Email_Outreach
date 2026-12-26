import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AppError, BadRequestError, NotFoundError, UnauthorizedError } from '../middleware/errorHandler.js';
import { google } from 'googleapis';
import ActivityLog from '../models/ActivityLog.js';

// Generate Token
const generateToken = (id, rememberMe) => {
  const secret = process.env.JWT_SECRET || 'secret-jwt-key';
  return jwt.sign({ id }, secret, {
    expiresIn: rememberMe ? '30d' : '1d'
  });
};

/**
 * Register User
 */
export const register = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return next(new BadRequestError('All fields are required.'));
    }

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return next(new BadRequestError('Username or email already registered.'));
    }

    const user = await User.create({ username, email, password });
    const token = generateToken(user._id, false);

    await ActivityLog.create({
      userId: user._id,
      action: 'USER_REGISTERED',
      details: `User account created successfully for ${email}`
    });

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        themePreference: user.themePreference
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Login User
 */
export const login = async (req, res, next) => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!email || !password) {
      return next(new BadRequestError('Email and password are required.'));
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return next(new BadRequestError('Invalid email or password.'));
    }

    const token = generateToken(user._id, rememberMe);

    await ActivityLog.create({
      userId: user._id,
      action: 'USER_LOGGED_IN',
      details: `User logged in from browser`
    });

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        themePreference: user.themePreference,
        notificationsEnabled: user.notificationsEnabled,
        smtpSettings: user.smtpSettings,
        hasGoogleAccount: !!(user.googleTokens && user.googleTokens.refreshToken)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Profile
 */
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return next(new NotFoundError('User not found.'));
    }
    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        themePreference: user.themePreference,
        notificationsEnabled: user.notificationsEnabled,
        smtpSettings: user.smtpSettings,
        hasGoogleAccount: !!(user.googleTokens && user.googleTokens.refreshToken)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update Profile & Settings
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { username, email, themePreference, notificationsEnabled, smtpSettings } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return next(new NotFoundError('User not found.'));
    }

    if (username) user.username = username;
    if (email) user.email = email;
    if (themePreference) user.themePreference = themePreference;
    if (notificationsEnabled !== undefined) user.notificationsEnabled = notificationsEnabled;
    
    if (smtpSettings) {
      user.smtpSettings = {
        host: smtpSettings.host || '',
        port: smtpSettings.port || 587,
        secure: smtpSettings.secure || false,
        user: smtpSettings.user || '',
        pass: smtpSettings.pass || user.smtpSettings.pass // keep old password if not provided
      };
    }

    await user.save();
    
    await ActivityLog.create({
      userId: user._id,
      action: 'PROFILE_UPDATED',
      details: 'Settings and profile info updated'
    });

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        themePreference: user.themePreference,
        notificationsEnabled: user.notificationsEnabled,
        smtpSettings: user.smtpSettings,
        hasGoogleAccount: !!(user.googleTokens && user.googleTokens.refreshToken)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Generate Google OAuth URL
 */
export const getGoogleAuthUrl = (req, res, next) => {
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback'
    );

    // Scopes needed for sending email and managing offline refresh tokens
    const scopes = [
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/userinfo.email'
    ];

    // State encodes user id to relate callback
    const state = req.user.id.toString();

    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline', // crucial to get refresh token
      scope: scopes,
      state,
      prompt: 'consent' // force consent screen to always get a refresh token
    });

    res.status(200).json({ success: true, url });
  } catch (error) {
    next(error);
  }
};

/**
 * Google OAuth Callback
 */
export const googleCallback = async (req, res, next) => {
  try {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/settings?oauth=failed`);
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback'
    );

    const { tokens } = await oauth2Client.getToken(code);
    
    // Find user using State (which is the user ID)
    const user = await User.findById(state);
    if (!user) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login`);
    }

    // Save tokens
    user.googleTokens = {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || user.googleTokens?.refreshToken, // refresh_token is only sent on first consent
      expiryDate: tokens.expiry_date
    };

    await user.save();

    await ActivityLog.create({
      userId: user._id,
      action: 'GOOGLE_CONNECTED',
      details: 'Google Account linked for OAuth2 email sending'
    });

    // Redirect to frontend settings with success flag
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/settings?oauth=success`);
  } catch (error) {
    console.error('Google OAuth Exchange Error:', error);
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/settings?oauth=error`);
  }
};

/**
 * Disconnect Google Account
 */
export const disconnectGoogle = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return next(new NotFoundError('User not found'));

    user.googleTokens = undefined;
    await user.save();

    await ActivityLog.create({
      userId: user._id,
      action: 'GOOGLE_DISCONNECTED',
      details: 'Google Account unlinked'
    });

    res.status(200).json({ success: true, message: 'Google Account disconnected.' });
  } catch (error) {
    next(error);
  }
};

/**
 * Forgot Password (mock endpoint for password resets)
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return next(new NotFoundError('User with this email does not exist.'));
    }

    const secret = process.env.JWT_SECRET || 'secret-jwt-key';
    const resetToken = jwt.sign({ id: user._id }, secret, { expiresIn: '15m' });

    res.status(200).json({
      success: true,
      message: 'Password reset link simulated successfully. Use the provided link.',
      resetToken,
      resetUrl: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reset Password
 */
export const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return next(new BadRequestError('Token and new password are required.'));
    }

    const secret = process.env.JWT_SECRET || 'secret-jwt-key';
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new NotFoundError('User not found.'));
    }

    user.password = newPassword;
    await user.save();

    await ActivityLog.create({
      userId: user._id,
      action: 'PASSWORD_RESET',
      details: 'Password was updated via reset link'
    });

    res.status(200).json({ success: true, message: 'Password reset successfully.' });
  } catch (error) {
    next(new BadRequestError('Invalid or expired reset token.'));
  }
};
