import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all previous year purchases
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const purchases = await db.collection('previousYearPurchases').find().toArray();
    res.json(purchases);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get previous year purchase for specific equipment
router.get('/:equipmentId', async (req, res) => {
  try {
    const db = getDB();
    const { equipmentId } = req.params;
    const purchase = await db.collection('previousYearPurchases').findOne({ equipmentId });
    res.json(purchase);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add/update previous year purchase record
router.post('/', async (req, res) => {
  try {
    const db = getDB();
    const { equipmentId, equipmentName, quantity, brand, purchaseDate } = req.body;
    
    const purchaseRecord = {
      equipmentId,
      equipmentName,
      quantity: parseInt(quantity),
      brand: brand || '',
      purchaseDate: purchaseDate || new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    
    // Upsert the record (update if exists, insert if not)
    const result = await db.collection('previousYearPurchases').updateOne(
      { equipmentId },
      { $set: purchaseRecord },
      { upsert: true }
    );
    
    res.json({ 
      success: true, 
      message: 'Purchase record saved successfully',
      data: purchaseRecord
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;