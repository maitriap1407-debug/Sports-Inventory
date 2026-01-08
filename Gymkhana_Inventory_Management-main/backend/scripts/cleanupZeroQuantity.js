import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

async function cleanupZeroQuantityItems() {
  let client;
  
  try {
    client = new MongoClient(uri);
    await client.connect();
    const db = client.db(dbName);
    
    console.log('=== CLEANING UP ZERO QUANTITY ITEMS ===\n');
    
    // Clean up main inventory
    const mainResult = await db.collection('inventory').deleteMany({ quantity: { $lte: 0 } });
    console.log(`Removed ${mainResult.deletedCount} items from main inventory with zero or negative quantity`);
    
    // Clean up used inventory
    const usedResult = await db.collection('usedInventory').deleteMany({ quantity: { $lte: 0 } });
    console.log(`Removed ${usedResult.deletedCount} items from used inventory with zero or negative quantity`);
    
    console.log('\n=== FINAL STATE ===');
    
    // Show main inventory
    const mainItems = await db.collection('inventory').find({}).toArray();
    console.log('MAIN INVENTORY COLLECTION:');
    console.log(`  Total items: ${mainItems.length}`);
    mainItems.forEach((item, index) => {
      console.log(`  ${index + 1}. ${item.name} (ID: ${item.id}) - Quantity: ${item.quantity} - Type: ${item.inventoryType || 'main'}`);
    });
    
    // Show used inventory
    const usedItems = await db.collection('usedInventory').find({}).toArray();
    console.log('USED INVENTORY COLLECTION:');
    console.log(`  Total items: ${usedItems.length}`);
    usedItems.forEach((item, index) => {
      console.log(`  ${index + 1}. ${item.name} (ID: ${item.id}) - Quantity: ${item.quantity} - Type: ${item.inventoryType || 'used'}`);
    });
    
  } catch (error) {
    console.error('Cleanup failed:', error);
  } finally {
    if (client) {
      await client.close();
      console.log('\nDatabase connection closed.');
    }
  }
}

// Run the cleanup
cleanupZeroQuantityItems();