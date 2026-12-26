import mongoose from 'mongoose';

const LeadHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true,
    index: true
  },
  campaignId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Campaign'
  },
  discoveredAt: {
    type: Date,
    default: Date.now
  },
  emailed: {
    type: Boolean,
    default: false
  },
  viewed: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

LeadHistorySchema.index({ userId: 1, companyId: 1 }, { unique: true });

const LeadHistory = mongoose.model('LeadHistory', LeadHistorySchema);
export default LeadHistory;
