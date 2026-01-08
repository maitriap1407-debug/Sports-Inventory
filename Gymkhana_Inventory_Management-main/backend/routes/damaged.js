import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all damaged equipments
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const damaged = await db.collection('damagedEquipments').find().toArray();
    res.json(damaged);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get damaged equipment by ID
router.get('/:id', async (req, res) => {
  try {
    const db = getDB();
    const damaged = await db.collection('damagedEquipments').findOne({ id: req.params.id });
    if (!damaged) {
      return res.status(404).json({ error: 'Damaged equipment not found' });
    }
    res.json(damaged);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add damaged equipment
router.post('/', async (req, res) => {
  try {
    const db = getDB();
    const damagedRecord = {
      ...req.body,
      damagedDate: req.body.damagedDate || new Date().toISOString(),
    };
    const result = await db.collection('damagedEquipments').insertOne(damagedRecord);
    res.status(201).json({ ...damagedRecord, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update damaged equipment
router.put('/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const updateData = { ...req.body };
    delete updateData._id;
    
    const result = await db.collection('damagedEquipments').updateOne(
      { id: id },
      { $set: updateData }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Damaged equipment not found' });
    }
    
    res.json({ message: 'Damaged equipment updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete damaged equipment
router.delete('/:id', async (req, res) => {
  try {
    const db = getDB();
    const result = await db.collection('damagedEquipments').deleteOne({ id: req.params.id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Damaged equipment not found' });
    }
    
    res.json({ message: 'Damaged equipment deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
