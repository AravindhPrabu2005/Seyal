import mongoose from 'mongoose';
import { setMongoActive } from '../storage/dataStore.js';

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/seyal';
  
  try {
    console.log(`[Seyal DB] Attempting connection to MongoDB at: ${uri}...`);
    // Connect with a 3.5 second timeout so app doesn't hang if local mongod is absent
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3500,
    });
    setMongoActive(true);
    console.log(`[Seyal DB] MongoDB Connected successfully: ${conn.connection.host}`);
  } catch (error) {
    setMongoActive(false);
    console.warn(`[Seyal DB] Local MongoDB not reachable (${error.message}).`);
    console.log(`[Seyal DB] Switching seamlessly to Embedded JSON Datastore (Zero-Config mode). Data will persist in server/data/seyal_store.json.`);
  }
};
