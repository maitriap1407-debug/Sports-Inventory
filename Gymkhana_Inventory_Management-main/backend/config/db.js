import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

let client;
let db;
let isConnecting = false;
let connectionRetries = 0;
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 seconds

// Connection options with keepalive and pooling
const clientOptions = {
  maxPoolSize: 50,        // Increased from 10 to 50 for better concurrency
  minPoolSize: 5,         // Increased from 2 to 5 to maintain ready connections
  maxIdleTimeMS: 60000,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxConnecting: 5        // Allow 5 simultaneous connection establishments
};

export const connectDB = async () => {
  try {
    client = new MongoClient(uri, clientOptions);
    await client.connect();
    db = client.db(dbName);
    connectionRetries = 0;
    console.log('MongoDB connected successfully');
    
    // Monitor connection events
    client.on('error', (error) => {
      console.error('MongoDB connection error:', error);
    });
    
    client.on('close', () => {
      console.log('MongoDB connection closed');
      db = null;
    });
    
    return db;
  } catch (error) {
    console.error('MongoDB connection error:', error);
    
    // Retry logic for initial connection
    if (connectionRetries < MAX_RETRIES) {
      connectionRetries++;
      console.log(`Retrying connection (${connectionRetries}/${MAX_RETRIES})...`);
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
      return connectDB();
    }
    
    console.error('Failed to connect to MongoDB after maximum retries');
    process.exit(1);
  }
};

export const getDB = () => {
  if (!db) {
    // Instead of throwing, attempt to provide more helpful error
    const error = new Error('Database not initialized. Please ensure the server has started properly.');
    error.code = 'DB_NOT_INITIALIZED';
    throw error;
  }
  return db;
};

// Helper function to check if DB is connected
export const isDBConnected = () => {
  return db !== null && client !== null;
};

// Reconnection helper
export const ensureConnection = async () => {
  if (!isDBConnected() && !isConnecting) {
    isConnecting = true;
    try {
      console.log('Attempting to reconnect to database...');
      await connectDB();
      return true;
    } catch (error) {
      console.error('Reconnection failed:', error);
      return false;
    } finally {
      isConnecting = false;
    }
  }
  return isDBConnected();
};

export const closeDB = async () => {
  if (client) {
    await client.close();
    console.log('MongoDB connection closed');
    db = null;
    client = null;
  }
};
