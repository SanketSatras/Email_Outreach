import mongoose from 'mongoose';

const EmailTrackingSchema = new mongoose.Schema({
  leadId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Contact',
    required: true,
    index: true
  },
  campaignId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Campaign',
    default: null
  },
  emailLogId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EmailLog',
    default: null
  },
  trackingToken: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  recipientEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  company: {
    type: String,
    trim: true,
    default: ''
  },
  opened: {
    type: Boolean,
    default: false,
    index: true
  },
  firstOpenedAt: {
    type: Date,
    default: null
  },
  lastOpenedAt: {
    type: Date,
    default: null
  },
  openCount: {
    type: Number,
    default: 0
  },
  ipAddress: {
    type: String,
    default: ''
  },
  country: {
    type: String,
    default: 'Unknown'
  },
  city: {
    type: String,
    default: 'Unknown'
  },
  region: {
    type: String,
    default: 'Unknown'
  },
  browser: {
    type: String,
    default: 'Unknown'
  },
  operatingSystem: {
    type: String,
    default: 'Unknown'
  },
  deviceType: {
    type: String,
    default: 'Desktop'
  },
  userAgent: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

const EmailTracking = mongoose.model('EmailTracking', EmailTrackingSchema);
export default EmailTracking;
