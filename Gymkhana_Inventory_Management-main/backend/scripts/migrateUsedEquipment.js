import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

async function migrateUsedEquipment() {
  let client;
  
  try {
    client = new MongoClient(uri);
    await client.connect();
    const db = client.db(dbName);
    
    console.log('Starting migration of used equipment...');
    
    // Find all used equipment in the main inventory collection
    const usedEquipment = await db.collection('inventory').find({ inventoryType: 'used' }).toArray();
    
    if (usedEquipment.length === 0) {
      console.log('No used equipment found to migrate.');
      return;
    }
    
    console.log(`Found ${usedEquipment.length} used equipment items to migrate.`);
    
    // Insert all used equipment into the new usedInventory collection
    const result = await db.collection('usedInventory').insertMany(usedEquipment);
    console.log(`Successfully migrated ${result.insertedCount} used equipment items to usedInventory collection.`);
    
    // Remove used equipment from the main inventory collection
    const deleteResult = await db.collection('inventory').deleteMany({ inventoryType: 'used' });
    console.log(`Successfully removed ${deleteResult.deletedCount} used equipment items from inventory collection.`);
    
    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    if (client) {
      await client.close();
      console.log('Database connection closed.');
    }
  }
}

// Run the migration
migrateUsedEquipment();