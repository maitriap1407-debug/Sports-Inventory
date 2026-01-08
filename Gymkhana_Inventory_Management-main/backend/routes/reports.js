import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get general statistics
router.get('/statistics', async (req, res) => {
  try {
    const db = getDB();
    
    // Get counts for different collections
    // Main inventory is in 'inventory' collection
    const equipments = await db.collection('inventory').find({}).toArray();
    // Used inventory is in separate 'usedInventory' collection
    const usedEquipments = await db.collection('usedInventory').find({}).toArray();
    const damagedEquipments = await db.collection('damagedEquipments').find().toArray();
    const issuedEquipments = await db.collection('issuedEquipments').find({ status: 'issued' }).toArray();
    const logs = await db.collection('logs').find().toArray();
    
    // Calculate quantities
    const mainQuantity = equipments.reduce((sum, eq) => sum + parseInt(eq.quantity || 0), 0);
    const usedQuantity = usedEquipments.reduce((sum, eq) => sum + parseInt(eq.quantity || 0), 0);
    const totalQuantity = mainQuantity + usedQuantity;
    
    // Count consumable vs non-consumable equipment
    const allEquipment = [...equipments, ...usedEquipments];
    const consumableCount = allEquipment.filter(eq => eq.equipmentType === 'consumable').length;
    const nonConsumableCount = allEquipment.filter(eq => eq.equipmentType === 'non-consumable' || !eq.equipmentType).length;
    
    const stats = {
      totalEquipment: equipments.length,
      currentlyIssued: issuedEquipments.length,
      overdueCount: 0, // Will be calculated separately
      logsCount: logs.length,
      totalQuantity: totalQuantity,
      availableQuantity: totalQuantity,
      mainInventoryCount: equipments.length,
      usedInventoryCount: usedEquipments.length,
      consumableCount: consumableCount,
      nonConsumableCount: nonConsumableCount,
      damagedCount: damagedEquipments.length,
    };
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get equipment usage statistics
router.get('/equipment-usage', async (req, res) => {
  try {
    const db = getDB();
    
    // Get all issued equipment records
    const issuedRecords = await db.collection('issuedEquipments').find().toArray();
    
    // Calculate usage statistics
    const usageStats = {};
    
    issuedRecords.forEach(record => {
      // Handle both 'sport' and 'sportType' fields for compatibility
      const sportName = record.sport || record.sportType || 'Unknown';
      const key = `${record.equipmentName}-${sportName}`;
      if (!usageStats[key]) {
        usageStats[key] = {
          equipmentName: record.equipmentName,
          sportType: sportName,
          totalIssued: 0,
          totalQuantity: 0,
          timesIssued: 0
        };
      }
      
      usageStats[key].totalIssued += parseInt(record.quantity);
      usageStats[key].timesIssued += 1;
    });
    
    // Get current inventory quantities from main inventory collection
    const inventoryItems = await db.collection('inventory').find({}).toArray();
    
    inventoryItems.forEach(item => {
      // Handle both 'sport' and 'sportType' fields for compatibility
      const sportName = item.sport || item.sportType || 'Unknown';
      const key = `${item.name}-${sportName}`;
      if (usageStats[key]) {
        usageStats[key].totalQuantity = parseInt(item.quantity);
      } else {
        usageStats[key] = {
          equipmentName: item.name,
          sportType: sportName,
          totalIssued: 0,
          totalQuantity: parseInt(item.quantity),
          timesIssued: 0
        };
      }
    });
    
    const statsArray = Object.values(usageStats);
    
    res.json(statsArray);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student borrowing patterns
router.get('/student-patterns', async (req, res) => {
  try {
    const db = getDB();
    
    // Get all issued equipment records
    const issuedRecords = await db.collection('issuedEquipments').find().toArray();
    
    // Calculate student borrowing patterns
    const studentPatterns = {};
    
    issuedRecords.forEach(record => {
      const studentKey = record.registrationNumber;
      if (!studentPatterns[studentKey]) {
        studentPatterns[studentKey] = {
          registrationNumber: record.registrationNumber,
          studentName: record.studentName,
          branch: record.branch,
          totalItemsBorrowed: 0,
          totalTransactions: 0,
          favoriteSport: null,
          sportCounts: {}
        };
      }
      
      studentPatterns[studentKey].totalItemsBorrowed += parseInt(record.quantity);
      studentPatterns[studentKey].totalTransactions += 1;
      
      // Count sport preferences (handle both 'sport' and 'sportType' fields)
      const sportName = record.sport || record.sportType || 'Unknown';
      if (!studentPatterns[studentKey].sportCounts[sportName]) {
        studentPatterns[studentKey].sportCounts[sportName] = 0;
      }
      studentPatterns[studentKey].sportCounts[sportName] += 1;
    });
    
    // Determine favorite sport for each student
    Object.keys(studentPatterns).forEach(key => {
      const student = studentPatterns[key];
      let maxCount = 0;
      let favoriteSport = 'None';
      
      Object.keys(student.sportCounts).forEach(sport => {
        if (student.sportCounts[sport] > maxCount) {
          maxCount = student.sportCounts[sport];
          favoriteSport = sport;
        }
      });
      
      student.favoriteSport = favoriteSport;
    });
    
    const patternsArray = Object.values(studentPatterns);
    
    res.json(patternsArray);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get overdue equipment reports
router.get('/overdue', async (req, res) => {
  try {
    const db = getDB();
    
    // Get all issued equipment records that are overdue
    const now = new Date().toISOString();
    const overdueRecords = await db.collection('issuedEquipments').find({
      expectedReturnTime: { $lt: now },
      status: 'issued'
    }).toArray();
    
    res.json(overdueRecords);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get damaged equipment analysis
router.get('/damaged', async (req, res) => {
  try {
    const db = getDB();
    
    // Get all damaged equipment records
    const damagedRecords = await db.collection('damagedEquipments').find().toArray();
    
    // Calculate damaged equipment statistics
    const damageStats = {};
    
    damagedRecords.forEach(record => {
      // Handle both 'sport' and 'sportType' fields for compatibility
      const sportName = record.sport || record.sportType || 'Unknown';
      const key = `${record.equipmentName}-${sportName}`;
      if (!damageStats[key]) {
        damageStats[key] = {
          equipmentName: record.equipmentName,
          sportType: sportName,
          totalDamaged: 0,
          damageIncidents: 0,
          reasons: []
        };
      }
      
      damageStats[key].totalDamaged += parseInt(record.quantity);
      damageStats[key].damageIncidents += 1;
      if (record.reason && !damageStats[key].reasons.includes(record.reason)) {
        damageStats[key].reasons.push(record.reason);
      }
    });
    
    const statsArray = Object.values(damageStats);
    
    res.json(statsArray);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get inventory summary
router.get('/inventory-summary', async (req, res) => {
  try {
    const db = getDB();
    
    // Get all inventory items from both collections
    const mainInventoryItems = await db.collection('inventory').find().toArray();
    const usedInventoryItems = await db.collection('usedInventory').find().toArray();
    
    // Calculate inventory summary
    const summary = {
      mainInventory: {
        totalItems: 0,
        totalValue: 0,
        itemCounts: {}
      },
      usedInventory: {
        totalItems: 0,
        totalValue: 0,
        itemCounts: {}
      },
      damagedInventory: {
        totalItems: 0,
        totalValue: 0,
        itemCounts: {}
      }
    };
    
    // Process main inventory items
    mainInventoryItems.forEach(item => {
      summary.mainInventory.totalItems += parseInt(item.quantity || 0);
      if (item.price) {
        summary.mainInventory.totalValue += parseInt(item.quantity || 0) * parseFloat(item.price);
      }
      const sportType = item.sportType || item.sport || 'Unknown';
      if (!summary.mainInventory.itemCounts[sportType]) {
        summary.mainInventory.itemCounts[sportType] = 0;
      }
      summary.mainInventory.itemCounts[sportType] += parseInt(item.quantity || 0);
    });
    
    // Process used inventory items
    usedInventoryItems.forEach(item => {
      summary.usedInventory.totalItems += parseInt(item.quantity || 0);
      if (item.price) {
        summary.usedInventory.totalValue += parseInt(item.quantity || 0) * parseFloat(item.price);
      }
      const sportType = item.sportType || item.sport || 'Unknown';
      if (!summary.usedInventory.itemCounts[sportType]) {
        summary.usedInventory.itemCounts[sportType] = 0;
      }
      summary.usedInventory.itemCounts[sportType] += parseInt(item.quantity || 0);
    });
    
    // Get damaged items count
    const damagedItems = await db.collection('damagedEquipments').find().toArray();
    damagedItems.forEach(item => {
      summary.damagedInventory.totalItems += parseInt(item.quantity);
      if (item.price) {
        summary.damagedInventory.totalValue += parseInt(item.quantity) * parseFloat(item.price);
      }
    });
    
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;