import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'fs';
import path from 'path';

dotenv.config();
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const REMOTE_URI = process.env.REMOTE_MONGODB_URI || 'mongodb+srv://sanketsatras5055_db_user:Admin5055@cluster0.937e8sl.mongodb.net/buyer-outreach?retryWrites=true&w=majority';

async function fetchFromCluster() {
  console.log('--- Fetching all data from MongoDB Atlas Cluster ---');
  let remoteConn;
  try {
    console.log('Connecting to Atlas Cluster...');
    remoteConn = await mongoose.createConnection(REMOTE_URI).asPromise();
    console.log('✓ Connected to Remote Atlas Cluster!');

    const collections = await remoteConn.db.listCollections().toArray();
    console.log(`Found ${collections.length} collection(s).`);

    const dumpData = {};

    for (const colInfo of collections) {
      const colName = colInfo.name;
      console.log(`Fetching documents from '${colName}'...`);
      const docs = await remoteConn.db.collection(colName).find({}).toArray();
      dumpData[colName] = docs;
      console.log(`✓ Fetched ${docs.length} document(s) from '${colName}'.`);
    }

    const dumpPath = path.resolve('cluster_dump.json');
    fs.writeFileSync(dumpPath, JSON.stringify(dumpData, null, 2));
    console.log(`\n✓ All cluster data successfully saved to: ${dumpPath}`);
  } catch (err) {
    console.error('❌ Migration fetch error:', err.message);
  } finally {
    if (remoteConn) await remoteConn.close();
    process.exit(0);
  }
}

fetchFromCluster();
