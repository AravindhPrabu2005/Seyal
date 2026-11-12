import mongoose from 'mongoose';
import { setMongoActive } from '../storage/dataStore.js';

let isConnecting = false;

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

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/seyal';
  
  try {
    isConnecting = true;
    console.log(`[Seyal DB] Connecting to MongoDB...`);
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      bufferCommands: false,
    });
    setMongoActive(true);
    isConnecting = false;
    console.log(`[Seyal DB] MongoDB Connected successfully: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    isConnecting = false;
    setMongoActive(false);
    console.warn(`[Seyal DB] MongoDB not reachable (${error.message}).`);
    console.log(`[Seyal DB] Switching seamlessly to Embedded Datastore.`);
  }
};
