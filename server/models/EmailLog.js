import mongoose from 'mongoose';

const EmailLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  contactId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Contact',
    required: true
  },
  templateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Template'
  },
  subject: {
    type: String,
    required: true
  },
  body: {
    type: String,
    required: true
  },
  attachments: [{
    filename: String,
    path: String,
    mimetype: String
  }],
  status: {
    type: String,
    enum: ['Sent', 'Failed', 'Pending', 'Scheduled', 'Draft', 'Processing', 'Permanently_Failed'],
    default: 'Pending'
  },
  retryCount: {
    type: Number,
    default: 0
  },
  error: {
    type: String,
    default: ''
  },
  sentAt: {
    type: Date
  },
  trackingToken: {
    type: String,
    default: ''
  },
  scheduledFor: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const EmailLog = mongoose.model('EmailLog', EmailLogSchema);
export default EmailLog;
