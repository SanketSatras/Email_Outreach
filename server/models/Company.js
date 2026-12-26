import mongoose from 'mongoose';

const CompanySchema = new mongoose.Schema({
  companyName: {
    type: String,
    required: true,
    trim: true
  },
  website: {
    type: String,
    default: ''
  },
  domain: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true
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
  city: {
    type: String,
    default: ''
  },
  state: {
    type: String,
    default: ''
  },
  country: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    default: 'General'
  },
  buyerScore: {
    type: Number,
    default: 0
  },
  buyerScoreBreakdown: {
    type: Object,
    default: {}
  },
  lastCrawled: {
    type: Date,
    default: Date.now
  },
  source: {
    type: String,
    default: 'Search Campaign'
  }
}, {
  timestamps: true
});

const Company = mongoose.model('Company', CompanySchema);
export default Company;
