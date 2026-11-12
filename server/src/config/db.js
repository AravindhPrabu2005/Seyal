import mongoose from 'mongoose';
import { setMongoActive } from '../storage/dataStore.js';

let isConnecting = false;
export let lastDbError = null;

export const connectDB = async () => {
  // Reuse existing connection if ready (crucial for AWS Lambda warm starts)
  if (mongoose.connection.readyState === 1) {
    setMongoActive(true);
    return mongoose.connection;
  }

  if (isConnecting) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (mongoose.connection.readyState === 1) {
      setMongoActive(true);
      return mongoose.connection;
    }
  }

  const DEFAULT_CLOUD_URI =
    'mongodb://seyalDB:seyalDB@ac-aofn92g-shard-00-00.mmkdxsf.mongodb.net:27017,ac-aofn92g-shard-00-01.mmkdxsf.mongodb.net:27017,ac-aofn92g-shard-00-02.mmkdxsf.mongodb.net:27017/seyal?ssl=true&replicaSet=atlas-o9lu99-shard-0&authSource=admin';

  const uri = process.env.MONGODB_URI || DEFAULT_CLOUD_URI;
  
  try {
    isConnecting = true;
    console.log(`[Seyal DB] Connecting to MongoDB...`);
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      bufferCommands: false,
    });
    setMongoActive(true);
    isConnecting = false;
    console.log(`[Seyal DB] MongoDB Connected successfully: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    lastDbError = `${error.name}: ${error.message}`;
    isConnecting = false;
    setMongoActive(false);
    console.warn(`[Seyal DB] MongoDB not reachable (${error.message}).`);
    console.log(`[Seyal DB] Switching seamlessly to Embedded Datastore.`);
  }
};
