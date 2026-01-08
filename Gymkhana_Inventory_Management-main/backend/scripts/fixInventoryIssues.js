import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

async function fixInventoryIssues() {
  let client;
  
  try {
    client = new MongoClient(uri);
    await client.connect();
    const db = client.db(dbName);
    
    console.log('=== FIXING INVENTORY ISSUES ===\n');
    
    // Get all approved requests
    const approvedRequests = await db.collection('usedInventoryRequests').find({ status: 'approved' }).toArray();
    console.log(`Found ${approvedRequests.length} approved requests`);
    
    // Process each approved request to ensure equipment was moved correctly
    for (const request of approvedRequests) {
      console.log(`\nProcessing request: ${request.equipmentName} (${request.quantity} units)`);
      
      // Check if equipment exists in used inventory
      const usedEquipment = await db.collection('usedInventory').findOne({ id: request.equipmentId });
      
      if (!usedEquipment) {
        console.log(`  Equipment not found in used inventory. Checking main inventory...`);
        
        // Check if equipment exists in main inventory
        const mainEquipment = await db.collection('inventory').findOne({ id: request.equipmentId });
        
        if (mainEquipment) {
          console.log(`  Equipment found in main inventory with ${mainEquipment.quantity} units`);
          
          // If the request quantity exceeds main inventory, we need to fix this
          const requestQty = parseInt(request.quantity);
          const mainQty = parseInt(mainEquipment.quantity);
          
          if (requestQty > mainQty) {
            console.log(`  ⚠️  Request quantity (${requestQty}) exceeds main inventory (${mainQty})`);
            console.log(`  This request should not have been approved!`);
            
            // For demonstration purposes, let's move what we can
            const actualMoveQty = Math.min(requestQty, mainQty);
            console.log(`  Moving ${actualMoveQty} units instead`);
            
            // Deduct from main inventory
            if (actualMoveQty > 0) {
              await db.collection('inventory').updateOne(
                { id: request.equipmentId },
                { $inc: { quantity: -actualMoveQty } }
              );
              console.log(`  Deducted ${actualMoveQty} from main inventory`);
              
              // Add to used inventory
              const usedItem = {
                ...mainEquipment,
                inventoryType: 'used',
                quantity: actualMoveQty,
                createdAt: new Date().toISOString()
              };
              await db.collection('usedInventory').insertOne(usedItem);
              console.log(`  Added ${actualMoveQty} to used inventory`);
            }
          } else {
            // Normal case - move the requested quantity
            console.log(`  Moving ${requestQty} units normally`);
            
            // Deduct from main inventory
            await db.collection('inventory').updateOne(
              { id: request.equipmentId },
              { $inc: { quantity: -requestQty } }
            );
            console.log(`  Deducted ${requestQty} from main inventory`);
            
            // Add to used inventory
            const usedItem = {
              ...mainEquipment,
              inventoryType: 'used',
              quantity: requestQty,
              createdAt: new Date().toISOString()
            };
            await db.collection('usedInventory').insertOne(usedItem);
            console.log(`  Added ${requestQty} to used inventory`);
          }
        } else {
          console.log(`  Equipment not found in main inventory either. This is a data inconsistency.`);
        }
      } else {
        console.log(`  Equipment already exists in used inventory with ${usedEquipment.quantity} units`);
      }
    }
    
    // Final verification
    console.log('\n=== FINAL VERIFICATION ===');
    const mainEquipments = await db.collection('inventory').find({}).toArray();
    const usedEquipments = await db.collection('usedInventory').find({}).toArray();
    
    console.log(`Main inventory: ${mainEquipments.length} items`);
    mainEquipments.forEach(item => {
      console.log(`  ${item.name}: ${item.quantity} units`);
    });
    
    console.log(`Used inventory: ${usedEquipments.length} items`);
    usedEquipments.forEach(item => {
      console.log(`  ${item.name}: ${item.quantity} units`);
    });
    
    console.log('\nFix process completed!');
    
  } catch (error) {
    console.error('Fix process failed:', error);
  } finally {
    if (client) {
      await client.close();
      console.log('\nDatabase connection closed.');
    }
  }
}

// Run the fix
fixInventoryIssues();