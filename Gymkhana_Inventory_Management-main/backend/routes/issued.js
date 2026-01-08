import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all issued equipments with pagination
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const { page = 1, limit = 50, status = '', search = '' } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    let query = {};
    if (status) {
      query.status = status;
    }
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { equipmentName: searchRegex },
        { studentName: searchRegex },
        { registrationNumber: searchRegex },
        { branch: searchRegex }
      ];
    }

    // Get total count
    const totalCount = await db.collection('issuedEquipments').countDocuments(query);

    // Get paginated issued equipment
    const issued = await db
      .collection('issuedEquipments')
      .find(query)
      .sort({ issuedDate: -1, issueTime: -1 }) // Sort by newest first
      .skip(skip)
      .limit(limitNum)
      .toArray();

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);

    res.json({
      success: true,
      data: issued,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalIssued: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get issued equipment by ID
router.get('/:id', async (req, res) => {
  try {
    const db = getDB();
    const issued = await db.collection('issuedEquipments').findOne({ id: req.params.id });
    if (!issued) {
      return res.status(404).json({ error: 'Issued equipment not found' });
    }
    res.json(issued);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new issued equipment record (Issue equipment to student)
router.post('/', async (req, res) => {
  try {
    const db = getDB();
    
    const { equipmentId, quantity, studentName, registrationNumber, branch, expectedReturnTime } = req.body;
    
    // Validate required fields
    if (!equipmentId || !quantity || !studentName || !registrationNumber || !branch) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Check if equipment exists in main inventory
    const equipment = await db.collection('inventory').findOne({ 
      id: equipmentId, 
      inventoryType: 'main' 
    });
    
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found in main inventory' });
    }
    
    // Check if sufficient quantity is available
    if (parseInt(equipment.quantity) < parseInt(quantity)) {
      return res.status(400).json({ error: 'Insufficient equipment quantity available' });
    }
    
    // Create issued equipment record
    const issuedRecord = {
      id: `issued_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      equipmentId,
      equipmentName: equipment.name,
      sportType: equipment.sport || equipment.sportType,
      category: equipment.category,
      quantity: parseInt(quantity),
      studentName,
      registrationNumber,
      branch,
      issueTime: new Date().toISOString(),
      issuedDate: new Date().toISOString(), // Add both fields for compatibility
      expectedReturnTime: expectedReturnTime || null,
      status: 'issued'
    };
    
    // Insert issued equipment record
    const result = await db.collection('issuedEquipments').insertOne(issuedRecord);
    
    // Update main inventory quantity
    await db.collection('inventory').updateOne(
      { id: equipmentId, inventoryType: 'main' },
      { $inc: { quantity: -parseInt(quantity) } }
    );
    
    // Update or create entry in used inventory
    const existingUsedItem = await db.collection('inventory').findOne({ 
      id: equipmentId, 
      inventoryType: 'used' 
    });
    
    if (existingUsedItem) {
      // Update existing used item
      await db.collection('inventory').updateOne(
        { id: equipmentId, inventoryType: 'used' },
        { $inc: { quantity: parseInt(quantity) } }
      );
    } else {
      // Create new used item
      const usedItem = {
        ...equipment,
        id: equipmentId,
        inventoryType: 'used',
        quantity: parseInt(quantity),
        usageStatus: 'used',
        firstIssuedDate: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      // Remove _id and id to avoid duplication errors
      delete usedItem._id;
      delete usedItem.id;
      await db.collection('inventory').insertOne(usedItem);
    }
    
    // Add student to students collection if not exists
    const existingStudent = await db.collection('students').findOne({ 
      registrationNumber 
    });
    
    if (!existingStudent) {
      const student = {
        name: studentName,
        registrationNumber,
        branch,
        createdAt: new Date().toISOString()
      };
      await db.collection('students').insertOne(student);
    }
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'ISSUE_EQUIPMENT',
      equipmentId,
      equipmentName: equipment.name,
      sportType: equipment.sport || equipment.sportType,
      quantity: parseInt(quantity),
      studentName,
      registrationNumber,
      branch,
      timestamp: new Date().toISOString(),
      details: `Issued ${quantity} ${equipment.name} to ${studentName}`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.status(201).json({ 
      success: true, 
      message: 'Equipment issued successfully', 
      issuedRecord: { ...issuedRecord, _id: result.insertedId } 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update issued equipment (e.g., mark as returned)
router.put('/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const updateData = { ...req.body };
    
    // Get the issued equipment record
    const issuedRecord = await db.collection('issuedEquipments').findOne({ id });
    
    if (!issuedRecord) {
      return res.status(404).json({ error: 'Issued equipment not found' });
    }
    
    // If marking as returned, update inventory
    if (updateData.status === 'returned') {
      // Update issued equipment status
      await db.collection('issuedEquipments').updateOne(
        { id },
        { $set: { status: 'returned', returnTime: new Date().toISOString() } }
      );
      
      // Add back the quantity to used inventory
      const usedEquipment = await db.collection('usedInventory').findOne({ id: issuedRecord.equipmentId });
      
      if (usedEquipment) {
        // Update existing used inventory
        await db.collection('usedInventory').updateOne(
          { id: issuedRecord.equipmentId },
          { $inc: { quantity: parseInt(issuedRecord.quantity) } }
        );
      } else {
        return res.status(404).json({ error: 'Equipment not found in used inventory' });
      }
      
      // Add log entry
      const logEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        action: 'RETURN_EQUIPMENT',
        equipmentId: issuedRecord.equipmentId,
        equipmentName: issuedRecord.equipmentName,
        sportType: issuedRecord.sportType || issuedRecord.sport,
        quantity: parseInt(issuedRecord.quantity),
        studentName: issuedRecord.studentName,
        registrationNumber: issuedRecord.registrationNumber,
        branch: issuedRecord.branch,
        timestamp: new Date().toISOString(),
        details: `Returned ${issuedRecord.quantity} ${issuedRecord.equipmentName} from ${issuedRecord.studentName}. Added back to used inventory.`
      };
      await db.collection('logs').insertOne(logEntry);
      
      res.json({ message: 'Equipment marked as returned and added back to used inventory' });
    } else {
      // For other updates
      delete updateData._id;
      await db.collection('issuedEquipments').updateOne(
        { id },
        { $set: updateData }
      );
      
      res.json({ message: 'Issued equipment updated successfully' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete issued equipment record
router.delete('/:id', async (req, res) => {
  try {
    const db = getDB();
    const result = await db.collection('issuedEquipments').deleteOne({ id: req.params.id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Issued equipment not found' });
    }
    
    res.json({ message: 'Issued equipment deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get overdue equipments
router.get('/status/overdue', async (req, res) => {
  try {
    const db = getDB();
    const now = new Date();
    
    // Get all issued equipments that are not returned
    const issuedEquipments = await db.collection('issuedEquipments').find({
      status: { $ne: 'returned' }
    }).toArray();
    
    // Filter overdue based on expectedReturnTime
    const overdueEquipments = issuedEquipments.filter(item => {
      if (!item.expectedReturnTime) return false;
      
      // Parse expected return time (HH:MM format)
      // Use issuedDate if available, otherwise fall back to issueTime
      const issuedDate = new Date(item.issuedDate || item.issueTime);
      
      // Validate the date
      if (isNaN(issuedDate.getTime())) {
        console.warn(`Invalid issue date for equipment ${item.id}: ${item.issuedDate || item.issueTime}`);
        return false;
      }
      
      const [hours, minutes] = item.expectedReturnTime.split(':');
      
      // Validate time components
      const parsedHours = parseInt(hours);
      const parsedMinutes = parseInt(minutes);
      if (isNaN(parsedHours) || isNaN(parsedMinutes)) {
        console.warn(`Invalid expected return time for equipment ${item.id}: ${item.expectedReturnTime}`);
        return false;
      }
      
      // Set expected return date/time
      const expectedReturn = new Date(issuedDate);
      expectedReturn.setHours(parsedHours, parsedMinutes, 0, 0);
      
      // If expected return is today and time has passed, it's overdue
      // If expected return was on a previous date, it's overdue
      return now > expectedReturn;
    });
    
    // Update status to overdue in database for these items
    const overdueIds = overdueEquipments.map(item => item.id);
    if (overdueIds.length > 0) {
      await db.collection('issuedEquipments').updateMany(
        { id: { $in: overdueIds } },
        { $set: { status: 'overdue' } }
      );
    }
    
    res.json(overdueEquipments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
