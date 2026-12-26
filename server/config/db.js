import mongoose from 'mongoose';
import dns from 'dns';
import User from '../models/User.js';
import Contact from '../models/Contact.js';
import Campaign from '../models/Campaign.js';
import Template from '../models/Template.js';
import ActivityLog from '../models/ActivityLog.js';
import EmailLog from '../models/EmailLog.js';
import EmailTracking from '../models/EmailTracking.js';

try {
  dns.setDefaultResultOrder('ipv4first');
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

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

const seedDefaultUser = async () => {
  try {
    let adminUser = await User.findOne({ email: 'admin@example.com' });
    if (!adminUser) {
      adminUser = await User.create({
        username: 'Admin Demo',
        email: 'admin@example.com',
        password: 'password123'
      });
      console.log('✓ [Database] Default demo user initialized: admin@example.com / password123');
    }

    let sanketUser = await User.findOne({ email: 'service.sanket@gmail.com' });
    if (!sanketUser) {
      sanketUser = await User.create({
        username: 'Sanket Service',
        email: 'service.sanket@gmail.com',
        password: 'password123'
      });
      console.log('✓ [Database] Demo user initialized: service.sanket@gmail.com / password123');
    } else {
      const isValid = await sanketUser.comparePassword('password123');
      if (!isValid) {
        sanketUser.password = 'password123';
        await sanketUser.save();
        console.log('✓ [Database] Reset password for service.sanket@gmail.com to password123');
      }
    }

    // Reassign ALL existing contacts, campaigns, templates, logs in database to service.sanket@gmail.com
    if (sanketUser) {
      const contactRes = await Contact.updateMany({ userId: { $ne: sanketUser._id } }, { userId: sanketUser._id });
      await Campaign.updateMany({ userId: { $ne: sanketUser._id } }, { userId: sanketUser._id });
      await Template.updateMany({ userId: { $ne: sanketUser._id } }, { userId: sanketUser._id });
      await ActivityLog.updateMany({ userId: { $ne: sanketUser._id } }, { userId: sanketUser._id });
      await EmailLog.updateMany({ userId: { $ne: sanketUser._id } }, { userId: sanketUser._id });
      if (contactRes.modifiedCount > 0) {
        console.log(`✓ [Database] Successfully assigned ${contactRes.modifiedCount} contacts to service.sanket@gmail.com`);
      }
    }

    // Clean up any previously seeded dummy contacts
    const purged = await Contact.deleteMany({ email: { $in: DUMMY_EMAILS } });
    if (purged.deletedCount > 0) {
      console.log(`✓ [Database] Purged ${purged.deletedCount} dummy contacts.`);
    }
  } catch (err) {
    console.warn('Could not initialize default user:', err.message);
  }
};

const reviveValue = (key, val) => {
  if (!val) return val;
  if (typeof val === 'string') {
    if (/^[0-9a-fA-F]{24}$/.test(val) && (key === '_id' || key.endsWith('Id') || key.endsWith('ID') || key.endsWith('_id'))) {
      return new mongoose.Types.ObjectId(val);
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
      return new Date(val);
    }
  } else if (Array.isArray(val)) {
    return val.map(item => reviveValue(key, item));
  } else if (typeof val === 'object' && val !== null) {
    const newObj = {};
    for (const [k, v] of Object.entries(val)) {
      newObj[k] = reviveValue(k, v);
    }
    return newObj;
  }
  return val;
};

const loadClusterDump = async (connection) => {
  try {
    const fs = await import('fs');
    const path = await import('path');
    const dumpPath = path.resolve('cluster_dump.json');
    if (fs.existsSync(dumpPath)) {
      const dumpData = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
      let totalRestored = 0;
      let collectionCount = 0;

      for (const [colName, docs] of Object.entries(dumpData)) {
        if (Array.isArray(docs) && docs.length > 0) {
          const col = connection.db.collection(colName);
          const existingCount = await col.countDocuments();
          if (existingCount === 0) {
            for (let doc of docs) {
              const revivedDoc = reviveValue('', doc);
              await col.replaceOne({ _id: revivedDoc._id }, revivedDoc, { upsert: true });
            }
            totalRestored += docs.length;
            collectionCount++;
          }
        }
      }

      if (totalRestored > 0) {
        console.log(`✓ [Database] Restored ${totalRestored} documents across ${collectionCount} collections from cluster_dump.json`);
      }
    }
  } catch (err) {
    console.warn('Could not restore cluster dump:', err.message);
  }
};

export const syncContactStatuses = async () => {
  try {
    const sentLogs = await EmailLog.find({ status: 'Sent' }).sort({ sentAt: 1, createdAt: 1 });
    if (sentLogs.length > 0) {
      let updatedCount = 0;
      for (const log of sentLogs) {
        if (!log.contactId) continue;
        const sentTime = log.sentAt || log.createdAt || new Date();
        const contact = await Contact.findById(log.contactId);
        if (contact) {
          let updated = false;
          if (!contact.firstEmailSent) {
            contact.firstEmailSent = true;
            contact.firstEmailSentAt = sentTime;
            updated = true;
          }
          if (contact.status === 'Active') {
            contact.status = 'Contacted';
            updated = true;
          }
          if (contact.currentStatus === 'NOT_CONTACTED') {
            contact.currentStatus = 'FOLLOW_UP_1_DUE';
            updated = true;
          }
          if (!contact.nextFollowUpAt && contact.followUpEnabled && !contact.replyReceived) {
            const nextDate = new Date(sentTime);
            nextDate.setDate(nextDate.getDate() + 4);
            contact.nextFollowUpAt = nextDate;
            updated = true;
          }
          if (updated) {
            await contact.save();
            updatedCount++;
          }
        }
      }
      if (updatedCount > 0) {
        console.log(`✓ [Database] Synced ${updatedCount} contact(s) to 'Follow Up' status with next follow-up schedules.`);
      }
    }
  } catch (err) {
    console.warn('Could not sync contact statuses:', err.message);
  }
};

export const saveClusterDump = async () => {
  try {
    if (!mongoose.connection || !mongoose.connection.db) return;
    const collections = await mongoose.connection.db.listCollections().toArray();
    const dumpData = {};
    for (const colInfo of collections) {
      const colName = colInfo.name;
      const docs = await mongoose.connection.db.collection(colName).find({}).toArray();
      dumpData[colName] = docs;
    }
    const fs = await import('fs');
    const path = await import('path');
    const dumpPath = path.resolve('cluster_dump.json');
    fs.writeFileSync(dumpPath, JSON.stringify(dumpData, null, 2));
    console.log('✓ [Database] Saved current database state to cluster_dump.json');
  } catch (err) {
    console.warn('Could not save cluster dump:', err.message);
  }
};

let dumpSaveTimeout = null;
export const scheduleClusterDumpSave = () => {
  if (dumpSaveTimeout) clearTimeout(dumpSaveTimeout);
  dumpSaveTimeout = setTimeout(() => {
    saveClusterDump();
  }, 3000);
};

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/buyer-outreach';

  try {
    // 1. Try connecting to configured MongoDB (local or Atlas)
    const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    console.log(`[Database] Connected to primary MongoDB: ${conn.connection.host}`);
    await loadClusterDump(conn.connection);
    await seedDefaultUser();
    await syncContactStatuses();
    await saveClusterDump();
  } catch (error) {
    console.log(`[Database] Primary local MongoDB not running. Initializing In-Memory Local MongoDB...`);
    
    try {
      await mongoose.disconnect();
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const fallbackUri = mongod.getUri();
      const conn = await mongoose.connect(fallbackUri);
      console.log(`[Database] In-Memory MongoDB Running & Connected: ${conn.connection.host}`);
      await loadClusterDump(conn.connection);
      await seedDefaultUser();
      await syncContactStatuses();
      await saveClusterDump();
    } catch (memErr) {
      console.error(`[Database Error] Could not initialize fallback database: ${memErr.message}`);
    }
  }
};

export default connectDB;
