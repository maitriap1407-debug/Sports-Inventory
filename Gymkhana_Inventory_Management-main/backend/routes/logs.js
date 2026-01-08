import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all logs with pagination and enriched data
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const { page = 1, limit = 100, search = '', action = '' } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build search query
    let query = {};
    
    // Add action filter if provided
    if (action) {
      query.action = action;
    }
    
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { action: searchRegex },
        { equipmentName: searchRegex },
        { studentName: searchRegex },
        { registrationNumber: searchRegex },
        { performedBy: searchRegex }
      ];
    }

    // Get total count
    const totalCount = await db.collection('logs').countDocuments(query);

    // Get paginated logs
    const logs = await db
      .collection('logs')
      .find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limitNum)
      .toArray();
    
    // Enrich logs with missing sportType and branch data
    const enrichedLogs = await Promise.all(logs.map(async (log) => {
      const enrichedLog = { ...log };
      
      // If sportType is missing, try to get it from equipment
      if (!enrichedLog.sportType && log.equipmentId) {
        const equipment = await db.collection('inventory').findOne({ id: log.equipmentId });
        if (equipment) {
          enrichedLog.sportType = equipment.sportType || equipment.sport;
        }
      }
      
      // If branch is missing, try to get it from issued equipment or student
      if (!enrichedLog.branch && log.registrationNumber) {
        // First try to find in issued equipment
        const issuedEquipment = await db.collection('issuedEquipments').findOne({ 
          registrationNumber: log.registrationNumber 
        });
        if (issuedEquipment && issuedEquipment.branch) {
          enrichedLog.branch = issuedEquipment.branch;
        } else {
          // Try to find in students collection
          const student = await db.collection('students').findOne({ 
            registrationNumber: log.registrationNumber 
          });
          if (student) {
            enrichedLog.branch = student.branch;
          }
        }
      }
      
      return enrichedLog;
    }));

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      data: enrichedLogs,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalLogs: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get logs with filters and pagination
router.get('/filter', async (req, res) => {
  try {
    const db = getDB();
    const { action, startDate, endDate, page = 1, limit = 100 } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;
    
    // Build query
    let query = {};
    if (action) query.action = action;
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = startDate;
      if (endDate) query.timestamp.$lte = endDate;
    }

    // Get total count
    const totalCount = await db.collection('logs').countDocuments(query);
    
    // Get paginated logs
    const logs = await db
      .collection('logs')
      .find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limitNum)
      .toArray();

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);

    res.json({
      success: true,
      data: logs,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalLogs: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new log
router.post('/', async (req, res) => {
  try {
    const db = getDB();
    const log = {
      ...req.body,
      timestamp: req.body.timestamp || new Date().toISOString(),
    };
    const result = await db.collection('logs').insertOne(log);
    res.status(201).json({ ...log, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete log
router.delete('/:id', async (req, res) => {
  try {
    const db = getDB();
    const result = await db.collection('logs').deleteOne({ id: req.params.id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Log not found' });
    }
    
    res.json({ message: 'Log deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Clear all logs (use with caution)
router.delete('/all/clear', async (req, res) => {
  try {
    const db = getDB();
    const result = await db.collection('logs').deleteMany({});
    res.json({ message: `${result.deletedCount} logs cleared` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
