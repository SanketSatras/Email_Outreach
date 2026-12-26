import mongoose from 'mongoose';

const WebsiteCacheSchema = new mongoose.Schema({
  domain: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true
  },
  url: {
    type: String,
    default: ''
  },
  emails: [{
    type: String,
    lowercase: true,
    trim: true
  }],
  phones: [{
    type: String,
    trim: true
  }],
  companyName: {
    type: String,
    default: ''
  },
  buyerScore: {
    type: Number,
    default: 0
  },
  buyerScoreBreakdown: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  lastCrawled: {
    type: Date,
    default: Date.now,
    expires: 14 * 86400 // Automatically expire & delete cache documents after 14 days
  }
}, {
  timestamps: true
});

const WebsiteCache = mongoose.model('WebsiteCache', WebsiteCacheSchema);
export default WebsiteCache;

