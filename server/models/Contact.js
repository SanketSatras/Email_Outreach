import mongoose from 'mongoose';

const ContactSchema = new mongoose.Schema({
  companyName: {
    type: String,
    required: true,
    trim: true
  },
  contactPerson: {
    type: String,
    trim: true,
    default: ''
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  website: {
    type: String,
    trim: true,
    default: ''
  },
  country: {
    type: String,
    trim: true,
    default: ''
  },
  category: {
    type: String,
    trim: true,
    default: 'General'
  },
  status: {
    type: String,
    enum: ['Active', 'Lead', 'Contacted', 'Follow Up', 'Follow Up Sent', 'Failed', 'Unsubscribed'],
    default: 'Active'
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  leadScore: {
    type: Number,
    default: 0
  },
  leadStatus: {
    type: String,
    enum: ['Cold', 'Warm', 'Hot'],
    default: 'Cold'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index to ensure uniqueness of email per user
ContactSchema.index({ email: 1, userId: 1 }, { unique: true });

const Contact = mongoose.model('Contact', ContactSchema);
export default Contact;
