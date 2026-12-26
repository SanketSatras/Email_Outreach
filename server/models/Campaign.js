import mongoose from 'mongoose';

const CampaignSchema = new mongoose.Schema({
  campaignId: {
    type: String,
    required: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  keyword: {
    type: String,
    required: true
  },
  country: {
    type: String,
    required: true
  },
  generatedQueries: [{
    type: String
  }],
  completedQueries: [{
    type: String
  }],
  discoveredDomains: [{
    type: String
  }],
  returnedCompanies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company'
  }],
  nextQueryIndex: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['Active', 'Completed'],
    default: 'Active'
  }
}, {
  timestamps: true
});

CampaignSchema.index({ userId: 1, campaignId: 1 }, { unique: true });

const Campaign = mongoose.model('Campaign', CampaignSchema);
export default Campaign;
