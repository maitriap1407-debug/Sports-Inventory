import express from 'express';
import { ObjectId } from 'mongodb';
import { getDB } from '../config/db.js';
import multer from 'multer';
import xlsx from 'xlsx';

const router = express.Router();

// Get all equipments with pagination (main inventory)
router.get('/equipments', async (req, res) => {
  try {
    const db = getDB();
    const { page = 1, limit = 100, search = '', sport = '', equipmentType = '' } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    let query = {};
    if (sport) {
      query.sport = sport;
    }
    if (equipmentType) {
      query.equipmentType = equipmentType;
    }
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { name: searchRegex },
        { category: searchRegex },
        { sport: searchRegex }
      ];
    }

    // Get total count
    const totalCount = await db.collection('inventory').countDocuments(query);

    // Get paginated equipments
    const equipments = await db
      .collection('inventory')
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .toArray();
    
    // Ensure each equipment has an id field
    const formattedEquipments = equipments.map(eq => ({
      ...eq,
      id: eq.id || eq._id.toString()
    }));

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);

    res.json({
      success: true,
      data: formattedEquipments,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalEquipments: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all used equipments with pagination (issue counter)
router.get('/used', async (req, res) => {
  try {
    const db = getDB();
    const { page = 1, limit = 100, search = '', sport = '' } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    let query = {};
    if (sport) {
      query.sport = sport;
    }
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { name: searchRegex },
        { category: searchRegex },
        { sport: searchRegex }
      ];
    }

    // Get total count
    const totalCount = await db.collection('usedInventory').countDocuments(query);

    // Get paginated equipments
    const usedEquipments = await db
      .collection('usedInventory')
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .toArray();
    
    // Ensure each equipment has an id field
    const formattedEquipments = usedEquipments.map(eq => ({
      ...eq,
      id: eq.id || eq._id.toString()
    }));

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);

    res.json({
      success: true,
      data: formattedEquipments,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalUsedEquipments: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get equipment by ID
router.get('/equipments/:id', async (req, res) => {
  try {
    const db = getDB();
    const equipment = await db.collection('inventory').findOne({ id: req.params.id });
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    // Ensure equipment has an id field
    const formattedEquipment = {
      ...equipment,
      id: equipment.id || equipment._id.toString()
    };
    res.json(formattedEquipment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new equipment
router.post('/equipments', async (req, res) => {
  try {
    const db = getDB();
    
    // Normalize equipment name: capitalize first letter
    const equipmentName = req.body.name ? req.body.name.trim().charAt(0).toUpperCase() + req.body.name.trim().slice(1) : req.body.name;
    const equipmentSport = req.body.sport || req.body.sportType;
    const inventoryType = req.body.inventoryType || 'main';
    
    // Check for existing equipment with same name and sport (case-insensitive + whitespace-insensitive)
    if (equipmentName && equipmentSport) {
      const collectionName = inventoryType === 'used' ? 'usedInventory' : 'inventory';
      
      // Normalize for comparison: remove all spaces and convert to lowercase
      const normalizedInputName = equipmentName.replace(/\s+/g, '').toLowerCase();
      const normalizedInputSport = equipmentSport.replace(/\s+/g, '').toLowerCase();
      
      // Get all equipment for this sport to check for duplicates
      const similarEquipment = await db.collection(collectionName).find({
        sport: { $regex: new RegExp(`^${equipmentSport.trim()}$`, 'i') },
        inventoryType: inventoryType
      }).toArray();
      
      // Check if any existing equipment matches when spaces are removed
      const existingEquipment = similarEquipment.find(eq => {
        const normalizedExistingName = (eq.name || '').replace(/\s+/g, '').toLowerCase();
        return normalizedExistingName === normalizedInputName;
      });
      
      if (existingEquipment) {
        return res.status(400).json({ 
          error: 'Duplicate equipment',
          message: `Equipment "${existingEquipment.name}" for sport "${equipmentSport}" already exists in ${inventoryType} inventory. This is similar to your input "${equipmentName}". Please update the existing equipment instead.`,
          existingEquipmentId: existingEquipment.id,
          existingEquipmentName: existingEquipment.name
        });
      }
    }
    
    // Generate unique ID if not provided
    const equipmentId = req.body.id || `eq_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Create equipment object without id first to avoid duplication
    const { id, name, ...rest } = req.body;
    
    // Normalize field names: use 'sport' as the standard field
    const normalizedData = { ...rest };
    if (normalizedData.sportType && !normalizedData.sport) {
      normalizedData.sport = normalizedData.sportType;
      delete normalizedData.sportType;
    }
    
    const equipment = {
      id: equipmentId,
      name: equipmentName, // Use normalized name with capital first letter
      ...normalizedData,
      inventoryType: inventoryType,
      createdAt: new Date().toISOString(),
    };
    
    // Determine which collection to insert into based on inventoryType
    const collectionName = equipment.inventoryType === 'used' ? 'usedInventory' : 'inventory';
    const result = await db.collection(collectionName).insertOne(equipment);
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'ADD_EQUIPMENT',
      equipmentId,
      equipmentName: equipment.name,
      sportType: equipment.sport, // Using normalized 'sport' field
      quantity: parseInt(equipment.quantity) || 0,
      timestamp: new Date().toISOString(),
      details: `Added ${equipment.quantity} ${equipment.name} to ${equipment.inventoryType} inventory`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.status(201).json({ ...equipment, id: equipmentId, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update equipment
router.put('/equipments/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const updateData = { ...req.body };
    delete updateData._id; // Remove _id from update
    
    // Get current equipment for logging (check both collections)
    let currentEquipment = await db.collection('inventory').findOne({ id: id });
    if (!currentEquipment) {
      currentEquipment = await db.collection('usedInventory').findOne({ id: id });
    }
    
    if (!currentEquipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Determine which collection to update based on inventoryType
    const collectionName = currentEquipment.inventoryType === 'used' ? 'usedInventory' : 'inventory';
    const result = await db.collection(collectionName).updateOne(
      { id: id },
      { $set: updateData }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'UPDATE_EQUIPMENT',
      equipmentId: id,
      equipmentName: updateData.name || currentEquipment.name,
      sportType: updateData.sport || updateData.sportType || currentEquipment.sport || currentEquipment.sportType,
      timestamp: new Date().toISOString(),
      details: `Updated ${currentEquipment.name} in ${currentEquipment.inventoryType} inventory`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ message: 'Equipment updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete equipment
router.delete('/equipments/:id', async (req, res) => {
  try {
    const db = getDB();
    
    // Get current equipment for logging (check both collections)
    let currentEquipment = await db.collection('inventory').findOne({ id: req.params.id });
    let collectionName = 'inventory';
    
    if (!currentEquipment) {
      currentEquipment = await db.collection('usedInventory').findOne({ id: req.params.id });
      collectionName = 'usedInventory';
    }
    
    if (!currentEquipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    const result = await db.collection(collectionName).deleteOne({ id: req.params.id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'DELETE_EQUIPMENT',
      equipmentId: req.params.id,
      equipmentName: currentEquipment.name,
      sportType: currentEquipment.sport || currentEquipment.sportType,
      timestamp: new Date().toISOString(),
      details: `Deleted ${currentEquipment.name} from ${currentEquipment.inventoryType} inventory`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ message: 'Equipment deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk update equipment quantity
router.patch('/equipments/:id/quantity', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { quantity } = req.body;
    
    // Get current equipment for logging (check both collections)
    let currentEquipment = await db.collection('inventory').findOne({ id: id });
    let collectionName = 'inventory';
    
    if (!currentEquipment) {
      currentEquipment = await db.collection('usedInventory').findOne({ id: id });
      collectionName = 'usedInventory';
    }
    
    if (!currentEquipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    const result = await db.collection(collectionName).updateOne(
      { id: id },
      { $set: { quantity: parseInt(quantity) } }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'UPDATE_QUANTITY',
      equipmentId: id,
      equipmentName: currentEquipment.name,
      oldQuantity: currentEquipment.quantity,
      newQuantity: parseInt(quantity),
      timestamp: new Date().toISOString(),
      details: `Updated quantity of ${currentEquipment.name} from ${currentEquipment.quantity} to ${quantity}`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ message: 'Quantity updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark equipment as damaged
router.post('/equipments/:id/damage', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { damagedQuantity, reason } = req.body;
    
    // Validate required fields
    if (!damagedQuantity || damagedQuantity === '' || damagedQuantity === null) {
      return res.status(400).json({ 
        error: 'Damaged quantity is required',
        message: 'Please provide the quantity of damaged equipment'
      });
    }
    
    // Validate quantity is a positive number
    const quantity = parseInt(damagedQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      return res.status(400).json({ 
        error: 'Invalid damaged quantity',
        message: 'Damaged quantity must be a positive number'
      });
    }
    
    // Reason is optional but should be provided for better tracking
    const damageReason = reason && reason.trim() !== '' ? reason : 'No reason provided';
    
    // Get current equipment (from either main or used inventory)
    // First check used inventory, then main inventory
    let equipment = await db.collection('usedInventory').findOne({ id: id });
    let collectionName = 'usedInventory';
    
    if (!equipment) {
      equipment = await db.collection('inventory').findOne({ id: id });
      collectionName = 'inventory';
    }
    
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Check if sufficient quantity is available
    if (parseInt(equipment.quantity) < quantity) {
      return res.status(400).json({ error: 'Insufficient equipment quantity available' });
    }
    
    // Reduce quantity from source inventory
    await db.collection(collectionName).updateOne(
      { id: id },
      { $inc: { quantity: -quantity } }
    );
    
    // Check if the same equipment already exists in damaged inventory
    // We match on equipmentId and equipmentName to consolidate same equipment
    const existingDamagedItem = await db.collection('damagedEquipments').findOne({
      equipmentId: id,
      equipmentName: equipment.name
    });
    
    let damagedItem;
    if (existingDamagedItem) {
      // Update existing damaged equipment record
      const newQuantity = parseInt(existingDamagedItem.quantity) + quantity;
      await db.collection('damagedEquipments').updateOne(
        { id: existingDamagedItem.id },
        { 
          $set: { 
            quantity: newQuantity,
            damagedDate: new Date().toISOString(),
            reason: damageReason,
            // Update sportType and category if they were null or missing
            ...(existingDamagedItem.sportType === null && { sportType: equipment.sport || equipment.sportType }),
            ...(existingDamagedItem.category === null && { category: equipment.equipmentType || equipment.category })
          }
        }
      );
      
      damagedItem = {
        ...existingDamagedItem,
        quantity: newQuantity,
        damagedDate: new Date().toISOString(),
        reason: damageReason,
        // Update sportType and category if they were null or missing
        ...(existingDamagedItem.sportType === null && { sportType: equipment.sport || equipment.sportType }),
        ...(existingDamagedItem.category === null && { category: equipment.equipmentType || equipment.category })
      };
    } else {
      // Create new damaged equipment record
      damagedItem = {
        id: `damaged_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        equipmentId: id,
        equipmentName: equipment.name,
        sportType: equipment.sport || null,
        category: equipment.equipmentType || null,
        quantity: quantity,
        reason: damageReason,
        damagedDate: new Date().toISOString(),
        originalInventory: equipment.inventoryType || collectionName,
      };
      
      // Add to damaged inventory collection
      await db.collection('damagedEquipments').insertOne(damagedItem);
    }
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'MARK_DAMAGED',
      equipmentId: id,
      equipmentName: equipment.name,
      sportType: equipment.sport || equipment.sportType,
      quantity: quantity,
      timestamp: new Date().toISOString(),
      details: `Marked ${quantity} ${equipment.name} as damaged from ${equipment.inventoryType || collectionName} inventory. Reason: ${damageReason}`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.status(201).json({ 
      message: `${quantity} unit(s) of ${equipment.name} moved to damaged inventory`,
      damagedItem 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Request to move equipment from main to used inventory
router.post('/equipments/:id/request-move', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { quantity, reason, requester } = req.body;
    
    // Get current equipment
    const equipment = await db.collection('inventory').findOne({ 
      id: id
    });
    
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found in main inventory' });
    }
    
    // Check if sufficient quantity is available
    if (parseInt(equipment.quantity) < parseInt(quantity)) {
      return res.status(400).json({ error: 'Insufficient equipment quantity available' });
    }
    
    // Create request record
    const request = {
      id: `request_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      equipmentId: id,
      equipmentName: equipment.name,
      quantity: parseInt(quantity),
      reason: reason || 'No reason provided',
      requester: requester || 'Unknown',
      status: 'pending',
      date: new Date().toISOString()
    };
    
    // Save request to used inventory requests collection
    await db.collection('usedInventoryRequests').insertOne(request);
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'REQUEST_MOVE_TO_USED',
      equipmentId: id,
      equipmentName: equipment.name,
      sportType: equipment.sport || equipment.sportType,
      quantity: parseInt(quantity),
      timestamp: new Date().toISOString(),
      details: `Requested to move ${quantity} ${equipment.name} to used inventory. Reason: ${reason || 'No reason provided'}`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.status(201).json({ 
      message: 'Request sent to Admin for approval',
      request 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Approve request to move equipment from main to used inventory
router.post('/requests/:requestId/approve', async (req, res) => {
  try {
    const db = getDB();
    const { requestId } = req.params;
    
    // Get the request
    const request = await db.collection('usedInventoryRequests').findOne({ id: requestId });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request is not pending' });
    }
    
    // Get current equipment from main inventory
    const mainEquipment = await db.collection('inventory').findOne({ 
      id: request.equipmentId
    });
    
    if (!mainEquipment) {
      return res.status(404).json({ error: 'Equipment not found in main inventory' });
    }
    
    // Check if sufficient quantity is available
    if (parseInt(mainEquipment.quantity) < parseInt(request.quantity)) {
      return res.status(400).json({ error: 'Insufficient equipment quantity available in main inventory' });
    }
    
    // Deduct from Main inventory
    await db.collection('inventory').updateOne(
      { id: request.equipmentId },
      { $inc: { quantity: -parseInt(request.quantity) } }
    );
    
    // Add to Used inventory
    const existingUsedItem = await db.collection('usedInventory').findOne({ 
      id: request.equipmentId
    });
    
    if (existingUsedItem) {
      // Update existing used item
      await db.collection('usedInventory').updateOne(
        { id: request.equipmentId },
        { $inc: { quantity: parseInt(request.quantity) } }
      );
    } else {
      // Create new used item
      const { _id, ...rest } = mainEquipment;
      const usedItem = {
        id: mainEquipment.id, // Preserve the original equipment ID
        ...rest,
        inventoryType: 'used',
        quantity: parseInt(request.quantity),
        createdAt: new Date().toISOString()
      };
      await db.collection('usedInventory').insertOne(usedItem);
    }
    
    // Update request status
    await db.collection('usedInventoryRequests').updateOne(
      { id: requestId },
      { $set: { status: 'approved' } }
    );
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'APPROVE_MOVE_REQUEST',
      equipmentId: request.equipmentId,
      equipmentName: request.equipmentName,
      sportType: mainEquipment.sport || mainEquipment.sportType,
      quantity: parseInt(request.quantity),
      timestamp: new Date().toISOString(),
      details: `Approved request to move ${request.quantity} ${request.equipmentName} to used inventory`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ message: 'Request approved and inventory updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reject request to move equipment
router.post('/requests/:requestId/reject', async (req, res) => {
  try {
    const db = getDB();
    const { requestId } = req.params;
    
    // Get the request
    const request = await db.collection('usedInventoryRequests').findOne({ id: requestId });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request is not pending' });
    }
    
    // Update request status
    await db.collection('usedInventoryRequests').updateOne(
      { id: requestId },
      { $set: { status: 'rejected' } }
    );
    
    // Add log entry
    const logEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action: 'REJECT_MOVE_REQUEST',
      equipmentId: request.equipmentId,
      equipmentName: request.equipmentName,
      quantity: parseInt(request.quantity),
      timestamp: new Date().toISOString(),
      details: `Rejected request to move ${request.quantity} ${request.equipmentName} to used inventory`
    };
    await db.collection('logs').insertOne(logEntry);
    
    res.json({ message: 'Request rejected' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Configure multer for file upload (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max file size
  },
  fileFilter: (req, file, cb) => {
    // Accept only Excel files
    const allowedMimes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel.sheet.macroEnabled.12'
    ];
    if (allowedMimes.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) are allowed!'), false);
    }
  }
});

// Valid sport types (from constants)
const VALID_SPORT_TYPES = [
  'Athletics',
  'Badminton',
  'Basketball',
  'Carrom',
  'Chess',
  'Cricket',
  'Fitness / General Training',
  'Football',
  'Lawn Tennis',
  'Squash',
  'Table Tennis',
  'Throwball',
  'Volleyball',
  'Others'
];

const VALID_EQUIPMENT_TYPES = ['consumable', 'non-consumable'];
const VALID_CONDITIONS = ['New', 'Good'];

// Bulk upload equipment from Excel file
router.post('/equipments/bulk-upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const db = getDB();
    
    // Parse Excel file from buffer
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0]; // Read first sheet
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON with header row
    const rawData = xlsx.utils.sheet_to_json(worksheet, { raw: false, defval: '' });
    
    if (rawData.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty or has no data rows' });
    }

    const results = {
      total: rawData.length,
      success: 0,
      failed: 0,
      errors: [],
      created: [],
      updated: []
    };

    // Expected columns (case-insensitive)
    const requiredFields = ['name', 'sport', 'quantity', 'equipmenttype', 'condition'];
    
    // Validate headers
    const headers = Object.keys(rawData[0]).map(h => h.toLowerCase().trim());
    const missingFields = requiredFields.filter(field => !headers.includes(field));
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        error: 'Missing required columns in Excel file',
        missingColumns: missingFields,
        expectedColumns: ['Name', 'Sport', 'Quantity', 'EquipmentType', 'Condition'],
        optionalColumns: ['ID', 'Brand', 'Model', 'PurchaseDate']
      });
    }

    // Process each row
    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      const rowNumber = i + 2; // Excel row number (1-indexed + header)

      try {
        // Normalize field names (case-insensitive)
        const normalizedRow = {};
        Object.keys(row).forEach(key => {
          const normalizedKey = key.toLowerCase().trim();
          normalizedRow[normalizedKey] = typeof row[key] === 'string' ? row[key].trim() : row[key];
        });

        // Validate required fields
        const nameRaw = normalizedRow['name'] || normalizedRow['equipmentname'];
        const name = nameRaw ? nameRaw.charAt(0).toUpperCase() + nameRaw.slice(1) : nameRaw; // Capitalize first letter
        const sport = normalizedRow['sport'] || normalizedRow['sporttype'];
        const quantity = normalizedRow['quantity'] || normalizedRow['qty'];
        const equipmentType = normalizedRow['equipmenttype'] || normalizedRow['type'] || normalizedRow['category'];
        const condition = normalizedRow['condition'] || normalizedRow['status'];

        // Field validation
        const errors = [];
        
        if (!name || name === '') {
          errors.push('Name is required');
        }
        if (!sport || sport === '') {
          errors.push('Sport is required');
        } else if (!VALID_SPORT_TYPES.includes(sport)) {
          errors.push(`Invalid sport type. Must be one of: ${VALID_SPORT_TYPES.join(', ')}`);
        }
        if (!quantity || quantity === '' || isNaN(parseInt(quantity))) {
          errors.push('Quantity is required and must be a number');
        } else if (parseInt(quantity) < 0) {
          errors.push('Quantity cannot be negative');
        }
        if (!equipmentType || equipmentType === '') {
          errors.push('Equipment Type is required');
        } else if (!VALID_EQUIPMENT_TYPES.includes(equipmentType.toLowerCase())) {
          errors.push(`Invalid equipment type. Must be: consumable or non-consumable`);
        }
        if (!condition || condition === '') {
          errors.push('Condition is required');
        } else if (!VALID_CONDITIONS.includes(condition)) {
          errors.push(`Invalid condition. Must be: New or Good`);
        }

        if (errors.length > 0) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            name: name || 'N/A',
            errors: errors
          });
          continue;
        }

        // Optional fields
        const id = normalizedRow['id'] || normalizedRow['equipmentid'];
        const brand = normalizedRow['brand'] || '';
        const model = normalizedRow['model'] || '';
        const purchaseDate = normalizedRow['purchasedate'] || '';

        // Check if equipment with this ID already exists (for update)
        let existingEquipment = null;
        if (id) {
          existingEquipment = await db.collection('inventory').findOne({ id: id });
        }

        // If no ID or doesn't exist, check by name and sport (whitespace-insensitive duplicate check)
        if (!existingEquipment) {
          // Normalize for comparison: remove all spaces and convert to lowercase
          const normalizedInputName = name.replace(/\s+/g, '').toLowerCase();
          
          // Get all equipment for this sport
          const similarEquipment = await db.collection('inventory').find({
            sport: { $regex: new RegExp(`^${sport.trim()}$`, 'i') },
            inventoryType: 'main'
          }).toArray();
          
          // Check if any existing equipment matches when spaces are removed
          existingEquipment = similarEquipment.find(eq => {
            const normalizedExistingName = (eq.name || '').replace(/\s+/g, '').toLowerCase();
            return normalizedExistingName === normalizedInputName;
          });
        }

        if (existingEquipment) {
          // UPDATE existing equipment (add to quantity)
          const newQuantity = parseInt(existingEquipment.quantity) + parseInt(quantity);
          
          await db.collection('inventory').updateOne(
            { _id: existingEquipment._id },
            {
              $set: {
                quantity: newQuantity,
                condition: condition,
                equipmentType: equipmentType.toLowerCase(),
                ...(brand && { brand }),
                ...(model && { model }),
                ...(purchaseDate && { purchaseDate }),
                updatedAt: new Date().toISOString()
              }
            }
          );

          // Log the update
          const logEntry = {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            action: 'BULK_UPDATE_EQUIPMENT',
            equipmentId: existingEquipment.id,
            equipmentName: name,
            sportType: sport,
            quantity: parseInt(quantity),
            timestamp: new Date().toISOString(),
            details: `Bulk updated ${name}: added ${quantity} units (total now: ${newQuantity})`
          };
          await db.collection('logs').insertOne(logEntry);

          results.success++;
          results.updated.push({
            row: rowNumber,
            name: name,
            action: 'updated',
            addedQuantity: parseInt(quantity),
            newTotalQuantity: newQuantity
          });
        } else {
          // CREATE new equipment
          const equipmentId = id || `eq_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          
          const equipment = {
            id: equipmentId,
            name: name,
            sport: sport,
            quantity: parseInt(quantity),
            equipmentType: equipmentType.toLowerCase(),
            condition: condition,
            ...(brand && { brand }),
            ...(model && { model }),
            ...(purchaseDate && { purchaseDate }),
            inventoryType: 'main',
            createdAt: new Date().toISOString()
          };

          await db.collection('inventory').insertOne(equipment);

          // Log the creation
          const logEntry = {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            action: 'BULK_ADD_EQUIPMENT',
            equipmentId: equipmentId,
            equipmentName: name,
            sportType: sport,
            quantity: parseInt(quantity),
            timestamp: new Date().toISOString(),
            details: `Bulk added ${quantity} ${name} to main inventory`
          };
          await db.collection('logs').insertOne(logEntry);

          results.success++;
          results.created.push({
            row: rowNumber,
            name: name,
            action: 'created',
            quantity: parseInt(quantity)
          });
        }
      } catch (rowError) {
        results.failed++;
        results.errors.push({
          row: rowNumber,
          name: row.Name || row.name || 'N/A',
          errors: [rowError.message]
        });
      }
    }

    // Return comprehensive results
    res.json({
      success: true,
      message: `Bulk upload completed: ${results.success} successful, ${results.failed} failed`,
      results: results
    });
  } catch (error) {
    console.error('Excel upload error:', error);
    res.status(500).json({ 
      error: 'Failed to process Excel file', 
      details: error.message 
    });
  }
});

// Procurement Bulk upload from Excel file (for Manager - Procurement List)
router.post('/equipments/procurement-bulk-upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Get procurement date and supplier info from request body (these are NOT in Excel)
    const { procurementDate, supplierInfo, billParticulars } = req.body;
    
    if (!procurementDate) {
      return res.status(400).json({ error: 'Procurement date is required. Please fill in the date field in the form.' });
    }

    const db = getDB();
    
    // Parse Excel file from buffer
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON
    const rawData = xlsx.utils.sheet_to_json(worksheet, { raw: false, defval: '' });
    
    if (rawData.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty or has no data rows' });
    }

    const results = {
      total: rawData.length,
      success: 0,
      failed: 0,
      errors: [],
      created: [],
      updated: []
    };

    // Expected procurement columns (case-insensitive)
    const requiredFields = ['serialnumber', 'description', 'sport', 'quantity', 'costperarticle', 'totalvalue', 'category'];
    
    // Validate headers
    const headers = Object.keys(rawData[0]).map(h => h.toLowerCase().trim());
    const missingFields = requiredFields.filter(field => !headers.includes(field));
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        error: 'Missing required columns in Excel file',
        missingColumns: missingFields,
        expectedColumns: ['SerialNumber', 'Description', 'Sport', 'Quantity', 'CostPerArticle', 'TotalValue', 'Category'],
        optionalColumns: ['Remarks']
      });
    }

    // Process each row
    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      const rowNumber = i + 2; // Excel row number

      try {
        // Normalize field names
        const normalizedRow = {};
        Object.keys(row).forEach(key => {
          const normalizedKey = key.toLowerCase().trim();
          normalizedRow[normalizedKey] = typeof row[key] === 'string' ? row[key].trim() : row[key];
        });

        // Extract fields
        const serialNumber = normalizedRow['serialnumber'];
        const descriptionRaw = normalizedRow['description'];
        const description = descriptionRaw ? descriptionRaw.charAt(0).toUpperCase() + descriptionRaw.slice(1) : descriptionRaw; // Capitalize first letter
        const sport = normalizedRow['sport'];
        const quantity = normalizedRow['quantity'];
        const costPerArticle = normalizedRow['costperarticle'];
        const totalValue = normalizedRow['totalvalue'];
        const category = normalizedRow['category'] || normalizedRow['equipmenttype'];
        const remarks = normalizedRow['remarks'] || '';

        // Field validation
        const errors = [];
        
        if (!serialNumber || serialNumber === '') errors.push('Serial Number is required');
        if (!description || description === '') errors.push('Description is required');
        if (!sport || sport === '') {
          errors.push('Sport is required');
        } else if (!VALID_SPORT_TYPES.includes(sport)) {
          errors.push(`Invalid sport type. Must be one of: ${VALID_SPORT_TYPES.join(', ')}`);
        }
        if (!quantity || quantity === '' || isNaN(parseInt(quantity))) {
          errors.push('Quantity is required and must be a number');
        } else if (parseInt(quantity) <= 0) {
          errors.push('Quantity must be greater than 0');
        }
        if (!costPerArticle || costPerArticle === '' || isNaN(parseFloat(costPerArticle))) {
          errors.push('Cost per Article is required and must be a number');
        } else if (parseFloat(costPerArticle) <= 0) {
          errors.push('Cost per Article must be greater than 0');
        }
        if (!totalValue || totalValue === '' || isNaN(parseFloat(totalValue))) {
          errors.push('Total Value is required and must be a number');
        } else if (parseFloat(totalValue) <= 0) {
          errors.push('Total Value must be greater than 0');
        }
        if (!category || category === '') {
          errors.push('Category is required');
        } else if (!VALID_EQUIPMENT_TYPES.includes(category.toLowerCase())) {
          errors.push('Invalid category. Must be: consumable or non-consumable');
        }

        if (errors.length > 0) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            name: description || 'N/A',
            errors: errors
          });
          continue;
        }

        // Check if equipment exists (whitespace-insensitive duplicate check)
        // Normalize for comparison: remove all spaces and convert to lowercase
        const normalizedInputName = description.replace(/\s+/g, '').toLowerCase();
        
        // Get all equipment for this sport
        const similarEquipment = await db.collection('inventory').find({
          sport: { $regex: new RegExp(`^${sport.trim()}$`, 'i') },
          inventoryType: 'main'
        }).toArray();
        
        // Check if any existing equipment matches when spaces are removed
        let existingEquipment = similarEquipment.find(eq => {
          const normalizedExistingName = (eq.name || '').replace(/\s+/g, '').toLowerCase();
          return normalizedExistingName === normalizedInputName;
        });

        let equipmentId;
        if (existingEquipment) {
          // UPDATE existing equipment
          equipmentId = existingEquipment.id;
          const newQuantity = parseInt(existingEquipment.quantity) + parseInt(quantity);
          
          const updatedEquipment = {
            ...existingEquipment,
            quantity: newQuantity,
            availableQuantity: newQuantity,
            equipmentType: category.toLowerCase(),
            condition: 'New',
            lastUpdated: new Date().toISOString(),
            procurementDetails: {
              ...existingEquipment.procurementDetails,
              serialNumber: serialNumber,
              procurementDate: procurementDate,
              costPerArticle: parseFloat(costPerArticle),
              totalValue: parseFloat(totalValue),
              supplierInfo: supplierInfo || '',
              billParticulars: billParticulars || '',
              remarks: remarks
            }
          };
          
          await db.collection('inventory').updateOne(
            { _id: existingEquipment._id },
            { $set: updatedEquipment }
          );

          // Log
          const logEntry = {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            action: 'PROCUREMENT_BULK_UPDATE',
            equipmentId: equipmentId,
            equipmentName: description,
            sportType: sport,
            quantity: parseInt(quantity),
            timestamp: new Date().toISOString(),
            details: `Procurement bulk update: ${description} - added ${quantity} units (total now: ${newQuantity})`
          };
          await db.collection('logs').insertOne(logEntry);

          results.success++;
          results.updated.push({
            row: rowNumber,
            name: description,
            action: 'updated',
            addedQuantity: parseInt(quantity),
            newTotalQuantity: newQuantity
          });
        } else {
          // CREATE new equipment
          equipmentId = `eq_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          
          const equipment = {
            id: equipmentId,
            name: description,
            sport: sport,
            quantity: parseInt(quantity),
            availableQuantity: parseInt(quantity),
            equipmentType: category.toLowerCase(),
            condition: 'New',
            inventoryType: 'main',
            createdAt: new Date().toISOString(),
            procurementDetails: {
              serialNumber: serialNumber,
              procurementDate: procurementDate,
              costPerArticle: parseFloat(costPerArticle),
              totalValue: parseFloat(totalValue),
              supplierInfo: supplierInfo || '',
              billParticulars: billParticulars || '',
              remarks: remarks
            }
          };

          await db.collection('inventory').insertOne(equipment);

          // Log
          const logEntry = {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            action: 'PROCUREMENT_BULK_ADD',
            equipmentId: equipmentId,
            equipmentName: description,
            sportType: sport,
            quantity: parseInt(quantity),
            timestamp: new Date().toISOString(),
            details: `Procurement bulk add: ${quantity} ${description} to main inventory`
          };
          await db.collection('logs').insertOne(logEntry);

          results.success++;
          results.created.push({
            row: rowNumber,
            name: description,
            action: 'created',
            quantity: parseInt(quantity)
          });
        }

        // Update previous year purchases
        const purchaseEntry = {
          equipmentId: equipmentId,
          equipmentName: description,
          quantity: parseInt(quantity),
          brand: '',
          purchaseDate: procurementDate
        };
        
        // Check if purchase record exists
        const existingPurchase = await db.collection('previousYearPurchases').findOne({ equipmentId: equipmentId });
        if (existingPurchase) {
          await db.collection('previousYearPurchases').updateOne(
            { equipmentId: equipmentId },
            { $set: purchaseEntry }
          );
        } else {
          await db.collection('previousYearPurchases').insertOne({
            id: `purchase_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            ...purchaseEntry
          });
        }
      } catch (rowError) {
        results.failed++;
        results.errors.push({
          row: rowNumber,
          name: row.Description || row.description || 'N/A',
          errors: [rowError.message]
        });
      }
    }

    res.json({
      success: true,
      message: `Procurement bulk upload completed: ${results.success} successful, ${results.failed} failed`,
      results: results
    });
  } catch (error) {
    console.error('Procurement Excel upload error:', error);
    res.status(500).json({ 
      error: 'Failed to process procurement Excel file', 
      details: error.message 
    });
  }
});

export default router;
