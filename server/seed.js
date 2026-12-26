import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Contact from './models/Contact.js';
import Campaign from './models/Campaign.js';
import Template from './models/Template.js';
import ActivityLog from './models/ActivityLog.js';
import EmailLog from './models/EmailLog.js';

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/buyer-outreach';

const DUMMY_EMAILS = [
  'contact@zenyogastudio.de',
  'info@pranaflow.co.uk',
  'hello@himalayanmind.org',
  'inquire@purepeacemeditation.com',
  'export-desk@soundsanctuary.ch',
  'orders@holisticsoundspa.fr',
  'contact@chakrawellness.ca',
  'sales@goldenbowls.com',
  'therapy@soundwaves.org',
  'info@munichmeditation.de',
  'contact@tokyowellness.jp',
  'info@sydneysoundhealing.com.au',
  'contact@alpensound.at',
  'hello@londonyogalounge.co.uk',
  'info@soundbathmeditationny.com'
];

const seed = async () => {
  try {
    console.log(`Connecting to MongoDB at: ${mongoUri}...`);
    await mongoose.connect(mongoUri);
    console.log('Connected!');

    let adminUser = await User.findOne({ email: 'admin@example.com' });
    if (!adminUser) {
      adminUser = await User.create({
        username: 'Admin Demo',
        email: 'admin@example.com',
        password: 'password123'
      });
      console.log('✓ Created default user admin@example.com / password123');
    }

    let sanketUser = await User.findOne({ email: 'service.sanket@gmail.com' });
    if (!sanketUser) {
      sanketUser = await User.create({
        username: 'Sanket Service',
        email: 'service.sanket@gmail.com',
        password: 'password123'
      });
      console.log('✓ Created service.sanket@gmail.com / password123');
    } else {
      sanketUser.password = 'password123';
      await sanketUser.save();
      console.log('✓ Reset password for service.sanket@gmail.com to password123');
    }

    if (adminUser && sanketUser) {
      await Contact.updateMany({ userId: adminUser._id }, { userId: sanketUser._id });
      await Campaign.updateMany({ userId: adminUser._id }, { userId: sanketUser._id });
      await Template.updateMany({ userId: adminUser._id }, { userId: sanketUser._id });
      await ActivityLog.updateMany({ userId: adminUser._id }, { userId: sanketUser._id });
      await EmailLog.updateMany({ userId: adminUser._id }, { userId: sanketUser._id });
      console.log('✓ Transferred all demo account data to service.sanket@gmail.com');
    }

    // Delete dummy contacts
    const deleteRes = await Contact.deleteMany({ email: { $in: DUMMY_EMAILS } });
    console.log(`Cleared ${deleteRes.deletedCount} dummy contacts.`);

  } catch (error) {
    console.error('Seeding cleanup failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
};

seed();
