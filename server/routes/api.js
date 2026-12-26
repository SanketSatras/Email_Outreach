import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { protect } from '../middleware/auth.js';
import upload from '../middleware/upload.js';

// Controllers
import * as authCtrl from '../controllers/authController.js';
import * as contactCtrl from '../controllers/contactController.js';
import * as emailCtrl from '../controllers/emailController.js';
import * as templateCtrl from '../controllers/templateController.js';
import * as analyticsCtrl from '../controllers/analyticsController.js';
import * as trackingCtrl from '../controllers/trackingController.js';

const router = Router();

// Validation helper
const runValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

// ----------------------------------------------------
// AUTHENTICATION
// ----------------------------------------------------
router.post('/auth/register', [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('email').isEmail().withMessage('Please supply a valid email address'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
  runValidation
], authCtrl.register);

router.post('/auth/login', [
  body('email').isEmail().withMessage('Please supply a valid email address'),
  body('password').notEmpty().withMessage('Password is required'),
  runValidation
], authCtrl.login);

router.get('/auth/profile', protect, authCtrl.getProfile);
router.put('/auth/profile', protect, authCtrl.updateProfile);

// Google OAuth
router.get('/auth/google', protect, authCtrl.getGoogleAuthUrl);
router.get('/auth/google/callback', authCtrl.googleCallback);
router.post('/auth/google/disconnect', protect, authCtrl.disconnectGoogle);

// Password resets
router.post('/auth/forgot-password', [
  body('email').isEmail().withMessage('Valid email is required'),
  runValidation
], authCtrl.forgotPassword);
router.post('/auth/reset-password', [
  body('token').notEmpty().withMessage('Token is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters long'),
  runValidation
], authCtrl.resetPassword);


// ----------------------------------------------------
// CONTACTS
// ----------------------------------------------------
router.get('/contacts', protect, contactCtrl.getContacts);
router.post('/contacts', [
  protect,
  body('companyName').trim().notEmpty().withMessage('Company name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  runValidation
], contactCtrl.createContact);

router.put('/contacts/:id', protect, contactCtrl.updateContact);
router.delete('/contacts/:id', protect, contactCtrl.deleteContact);

// Scraper & Sheets
router.post('/contacts/scrape', protect, contactCtrl.scrapeWebsite);
router.post('/contacts/search-keywords', protect, contactCtrl.searchKeywordContacts);
router.post('/contacts/bulk-save', protect, contactCtrl.bulkSaveDiscoveredContacts);
router.post('/contacts/import', [protect, upload.single('file')], contactCtrl.importContacts);
router.get('/contacts/export', protect, contactCtrl.exportContacts);


// ----------------------------------------------------
// EMAILS
// ----------------------------------------------------
router.get('/emails/logs', protect, emailCtrl.getEmailLogs);
router.delete('/emails/logs/:id', protect, emailCtrl.deleteLog);

router.post('/emails/test', protect, emailCtrl.sendTestEmail);
router.post('/emails/send', [protect, upload.array('files')], emailCtrl.sendIndividualEmail);
router.post('/emails/bulk', [protect, upload.array('files')], emailCtrl.sendBulkEmail);
router.post('/emails/retry/:id', protect, emailCtrl.retryFailedEmail);
router.post('/emails/reset-stuck', protect, emailCtrl.clearStuckLogs);

// Public Tracking Pixel Endpoint
router.get('/tracking/open/:token.png', trackingCtrl.trackEmailOpen);


// ----------------------------------------------------
// TEMPLATES
// ----------------------------------------------------
router.get('/templates', protect, templateCtrl.getTemplates);
router.post('/templates', [
  protect,
  body('name').trim().notEmpty().withMessage('Template name is required'),
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('body').notEmpty().withMessage('Body is required'),
  runValidation
], templateCtrl.createTemplate);

router.put('/templates/:id', protect, templateCtrl.updateTemplate);
router.delete('/templates/:id', protect, templateCtrl.deleteTemplate);
router.post('/templates/:id/duplicate', protect, templateCtrl.duplicateTemplate);


// ----------------------------------------------------
// ANALYTICS
// ----------------------------------------------------
router.get('/analytics/dashboard', protect, analyticsCtrl.getDashboardStats);

export default router;
