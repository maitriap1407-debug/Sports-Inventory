import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all equipment requests
router.get('/equipment', async (req, res) => {
  try {
    const db = getDB();
    const requests = await db.collection('equipmentRequests').find().toArray();
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all used inventory requests
router.get('/used-inventory', async (req, res) => {
  try {
    const db = getDB();
    const requests = await db.collection('usedInventoryRequests').find().toArray();
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all student requests
router.get('/student', async (req, res) => {
  try {
    const db = getDB();
    const requests = await db.collection('studentRequests').find().toArray();
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create equipment request
router.post('/equipment', async (req, res) => {
  try {
    const db = getDB();
    const request = {
      ...req.body,
      status: req.body.status || 'pending',
      date: req.body.date || new Date().toISOString(),
    };
    const result = await db.collection('equipmentRequests').insertOne(request);
    res.status(201).json({ ...request, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create used inventory request
router.post('/used-inventory', async (req, res) => {
  try {
    const db = getDB();
    const request = {
      ...req.body,
      status: req.body.status || 'pending',
      date: req.body.date || new Date().toISOString(),
    };
    const result = await db.collection('usedInventoryRequests').insertOne(request);
    res.status(201).json({ ...request, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create student request
router.post('/student', async (req, res) => {
  try {
    const db = getDB();
    const request = {
      ...req.body,
      status: req.body.status || 'pending',
      date: req.body.date || new Date().toISOString(),
    };
    const result = await db.collection('studentRequests').insertOne(request);
    res.status(201).json({ ...request, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check inventory availability for a request (before approval)
router.get('/equipment/:id/check-inventory', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    
    // Get the request
    const request = await db.collection('equipmentRequests').findOne({ id: id });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    // Get equipment from used inventory
    const equipment = await db.collection('usedInventory').findOne({ id: request.equipmentId });
    
    if (!equipment) {
      return res.json({
        canApprove: false,
        reason: 'Equipment not found in used inventory',
        equipmentName: request.equipmentName,
        requestedQuantity: request.quantity,
        availableQuantity: 0,
        shortage: request.quantity
      });
    }
    
    const availableQuantity = parseInt(equipment.quantity);
    const requestedQuantity = parseInt(request.quantity);
    const canApprove = availableQuantity >= requestedQuantity;
    
    res.json({
      canApprove: canApprove,
      reason: canApprove ? 'Sufficient inventory available' : 'Insufficient inventory',
      equipmentName: request.equipmentName,
      requestedQuantity: requestedQuantity,
      availableQuantity: availableQuantity,
      shortage: canApprove ? 0 : (requestedQuantity - availableQuantity)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Approve equipment request
router.post('/equipment/:id/approve', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { approvedBy } = req.body;
    
    // Get the request
    const request = await db.collection('equipmentRequests').findOne({ id: id });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request is not pending' });
    }
    
    // Get equipment from used inventory
    const equipment = await db.collection('usedInventory').findOne({ id: request.equipmentId });
    
    if (!equipment) {
      return res.status(404).json({ 
        error: 'Equipment not found in used inventory',
        details: {
          equipmentName: request.equipmentName,
          equipmentId: request.equipmentId,
          message: `${request.equipmentName} is not available in the issue counter (used inventory). Please ensure equipment is moved to used inventory before approving requests.`
        }
      });
    }
    
    // Check if sufficient quantity is available
    const availableQuantity = parseInt(equipment.quantity);
    const requestedQuantity = parseInt(request.quantity);
    
    if (availableQuantity < requestedQuantity) {
      return res.status(400).json({ 
        error: 'Insufficient quantity available in used inventory',
        details: {
          equipmentName: request.equipmentName,
          requestedQuantity: requestedQuantity,
          availableQuantity: availableQuantity,
          shortage: requestedQuantity - availableQuantity,
          message: `Cannot approve request for ${request.equipmentName}. Requested: ${requestedQuantity} units, Available: ${availableQuantity} units. Shortage: ${requestedQuantity - availableQuantity} units.`
        }
      });
    }
    
    // Deduct quantity from used inventory
    const newQuantity = parseInt(equipment.quantity) - parseInt(request.quantity);
    await db.collection('usedInventory').updateOne(
      { id: request.equipmentId },
      { $set: { quantity: newQuantity } }
    );
    
    // Create issued equipment record
    const issuedEquipment = {
      id: `issued_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      equipmentId: request.equipmentId,
      equipmentName: request.equipmentName,
      sportType: request.sportType || equipment.sportType || equipment.sport,
      category: request.category || equipment.category || equipment.equipmentType,
      equipmentType: request.equipmentType || equipment.equipmentType,
      quantity: parseInt(request.quantity),
      studentId: request.studentId,
      studentName: request.studentName,
      registrationNumber: request.registrationNumber,
      branch: request.branch,
      purpose: request.purpose,
      issuedDate: new Date().toISOString(),
      issueTime: new Date().toISOString(), // Add both fields for compatibility
      expectedReturnTime: request.expectedReturnTime,
      issuedBy: approvedBy || 'Unknown',
      status: 'issued',
      requestId: request.id
    };
    
    await db.collection('issuedEquipments').insertOne(issuedEquipment);
    
    // Update request status
    await db.collection('equipmentRequests').updateOne(
      { id: id },
      { 
        $set: { 
          status: 'approved',
          approvedBy: approvedBy || 'Unknown',
          approvedAt: new Date().toISOString(),
          issuedEquipmentId: issuedEquipment.id
        } 
      }
    );
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'APPROVE_EQUIPMENT_REQUEST',
      requestId: id,
      equipmentId: request.equipmentId,
      equipmentName: request.equipmentName,
      sportType: request.sportType || equipment.sportType || equipment.sport,
      quantity: request.quantity,
      studentName: request.studentName,
      registrationNumber: request.registrationNumber,
      branch: request.branch,
      approvedBy: approvedBy || 'Unknown',
      timestamp: new Date().toISOString(),
      details: `Approved request for ${request.quantity} ${request.equipmentName} by ${request.studentName}. Equipment issued and deducted from used inventory.`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ 
      message: 'Request approved and equipment issued successfully',
      newQuantity: newQuantity,
      issuedEquipmentId: issuedEquipment.id
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Deny equipment request
router.post('/equipment/:id/deny', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { deniedBy, reason } = req.body;
    
    // Get the request
    const request = await db.collection('equipmentRequests').findOne({ id: id });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request is not pending' });
    }
    
    // Update request status
    await db.collection('equipmentRequests').updateOne(
      { id: id },
      { 
        $set: { 
          status: 'denied',
          deniedBy: deniedBy || 'Unknown',
          deniedAt: new Date().toISOString(),
          denialReason: reason || 'No reason provided'
        } 
      }
    );
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'DENY_EQUIPMENT_REQUEST',
      requestId: id,
      equipmentId: request.equipmentId,
      equipmentName: request.equipmentName,
      quantity: request.quantity,
      studentName: request.studentName,
      deniedBy: deniedBy || 'Unknown',
      timestamp: new Date().toISOString(),
      details: `Denied request for ${request.quantity} ${request.equipmentName} by ${request.studentName}. Reason: ${reason || 'No reason provided'}`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ message: 'Request denied successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update request status (approve/reject) - DEPRECATED, use approve/deny endpoints instead
router.patch('/:type/:id/status', async (req, res) => {
  try {
    const db = getDB();
    const { type, id } = req.params;
    const { status } = req.body;
    
    let collection;
    if (type === 'equipment') {
      collection = 'equipmentRequests';
    } else if (type === 'used-inventory') {
      collection = 'usedInventoryRequests';
    } else if (type === 'student') {
      collection = 'studentRequests';
    } else {
      return res.status(400).json({ error: 'Invalid request type' });
    }
    
    const result = await db.collection(collection).updateOne(
      { id: id },
      { $set: { status: status } }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    res.json({ message: 'Request status updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete request
router.delete('/:type/:id', async (req, res) => {
  try {
    const db = getDB();
    const { type, id } = req.params;
    
    let collection;
    if (type === 'equipment') {
      collection = 'equipmentRequests';
    } else if (type === 'used-inventory') {
      collection = 'usedInventoryRequests';
    } else if (type === 'student') {
      collection = 'studentRequests';
    } else {
      return res.status(400).json({ error: 'Invalid request type' });
    }
    
    const result = await db.collection(collection).deleteOne({ id: id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    res.json({ message: 'Request deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
