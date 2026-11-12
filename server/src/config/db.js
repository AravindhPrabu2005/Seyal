import mongoose from 'mongoose';
import { setMongoActive } from '../storage/dataStore.js';

export let lastDbError = null;
let cachedPromise = null;

const DEFAULT_CLOUD_URI =
  'mongodb://seyalDB:seyalDB@ac-aofn92g-shard-00-00.mmkdxsf.mongodb.net:27017,ac-aofn92g-shard-00-01.mmkdxsf.mongodb.net:27017,ac-aofn92g-shard-00-02.mmkdxsf.mongodb.net:27017/seyal?ssl=true&replicaSet=atlas-o9lu99-shard-0&authSource=admin';

export const connectDB = async () => {
  // If already connected (readyState 1), reuse connection immediately
  if (mongoose.connection.readyState === 1) {
    setMongoActive(true);
    return mongoose.connection;
  }

  // If a connection is already in flight, wait on the same promise
  if (cachedPromise) {
    try {
      const conn = await cachedPromise;
      if (mongoose.connection.readyState === 1) {
        setMongoActive(true);
        return conn;
      }
    } catch (e) {
      cachedPromise = null;
    }
  }

  const uri = process.env.MONGODB_URI || DEFAULT_CLOUD_URI;

  cachedPromise = (async () => {
    try {
      console.log(`[Seyal DB] Connecting to MongoDB Atlas...`);
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 15000,
        bufferCommands: true,
      });
      setMongoActive(true);
      lastDbError = null;
      console.log(`[Seyal DB] MongoDB Connected successfully: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      cachedPromise = null;
      setMongoActive(false);
      lastDbError = `${error.name}: ${error.message}`;
      console.warn(`[Seyal DB] MongoDB connection error (${error.message}).`);
      throw error;
    }
  })();

  try {
    return await cachedPromise;
  } catch (error) {
    return null;
  }
};
