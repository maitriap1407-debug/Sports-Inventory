import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all students with pagination and search
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const { page = 1, limit = 50, search = '' } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query with search
    let query = {};
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { name: searchRegex },
        { registrationNumber: searchRegex },
        { branch: searchRegex },
        { email: searchRegex }
      ];
    }

    // Get total count
    const totalCount = await db.collection('students').countDocuments(query);

    // Get paginated students
    const students = await db
      .collection('students')
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .toArray();

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);

    res.json({
      success: true,
      data: students,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalStudents: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student by registration number
router.get('/:regNumber', async (req, res) => {
  try {
    const db = getDB();
    const student = await db.collection('students').findOne({ 
      registrationNumber: req.params.regNumber 
    });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new student
router.post('/', async (req, res) => {
  try {
    const db = getDB();
    const student = {
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    const result = await db.collection('students').insertOne(student);
    res.status(201).json({ ...student, _id: result.insertedId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update student
router.put('/:regNumber', async (req, res) => {
  try {
    const db = getDB();
    const { regNumber } = req.params;
    const updateData = { ...req.body };
    delete updateData._id;
    
    const result = await db.collection('students').updateOne(
      { registrationNumber: regNumber },
      { $set: updateData }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    res.json({ message: 'Student updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete student
router.delete('/:regNumber', async (req, res) => {
  try {
    const db = getDB();
    const result = await db.collection('students').deleteOne({ 
      registrationNumber: req.params.regNumber 
    });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    res.json({ message: 'Student deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
