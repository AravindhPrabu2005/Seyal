import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, '../server/data/seyal_store.json');

// 1. Clear JSON datastore
if (fs.existsSync(DATA_FILE)) {
  const cleanData = {
    users: [],
    todos: [],
    notes: [],
    reminders: [],
    alarms: [],
    habits: [],
    events: [],
    focusSessions: [],
  };
  fs.writeFileSync(DATA_FILE, JSON.stringify(cleanData, null, 2), 'utf-8');
  console.log('[Clean] Cleaned seyal_store.json successfully.');
}

// 2. Connect to MongoDB and wipe collections if present
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/seyal';
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
  console.log('[Clean] Wiped existing MongoDB sample data cleanly.');
  await mongoose.disconnect();
} catch (e) {
  console.log('[Clean] MongoDB reset not required or in-memory used:', e.message);
}

console.log('✅ All pre-filled data removed! Clean workspace ready.');
process.exit(0);
