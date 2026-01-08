import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDB } from '../config/db.js';

const router = express.Router();

// Generate JWT Token
const generateToken = (userId, role) => {
  return jwt.sign(
    { id: userId, role: role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Admin Login (hardcoded credentials)
router.post('/login/admin', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Hardcoded admin credentials
    const ADMIN_USERNAME = 'admin';
    const ADMIN_PASSWORD = 'admin123';

    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      const adminUser = {
        id: 'admin_001',
        username: ADMIN_USERNAME,
        role: 'admin',
        name: 'System Administrator',
        email: 'admin@kletech.ac.in',
      };

      const token = generateToken(adminUser.id, adminUser.role);

      res.json({
        success: true,
        token,
        user: adminUser,
      });
    } else {
      res.status(401).json({
        success: false,
        message: 'Invalid admin credentials',
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manager Login
router.post('/login/manager', async (req, res) => {
  try {
    const { username, password } = req.body;
    const db = getDB();

    const manager = await db.collection('users').findOne({
      username: username,
      role: 'manager',
    });

    if (!manager) {
      return res.status(401).json({
        success: false,
        message: 'Invalid manager credentials',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, manager.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid manager credentials',
      });
    }

    const token = generateToken(manager.id || manager._id.toString(), manager.role);

    const managerUser = {
      id: manager.id || manager._id.toString(),
      username: manager.username,
      role: manager.role,
      name: manager.name,
      email: manager.email,
    };

    res.json({
      success: true,
      token,
      user: managerUser,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Student Login
router.post('/login/student', async (req, res) => {
  try {
    const { registrationNumber, password } = req.body;
    const db = getDB();

    const student = await db.collection('users').findOne({
      registrationNumber: registrationNumber,
      role: 'student',
    });

    if (!student) {
      return res.status(401).json({
        success: false,
        message: 'Invalid student credentials',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, student.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid student credentials',
      });
    }

    const token = generateToken(student.id || student._id.toString(), student.role);

    const studentUser = {
      id: student.id || student._id.toString(),
      registrationNumber: student.registrationNumber,
      role: student.role,
      name: student.name,
      email: student.email,
      branch: student.branch,
      semester: student.semester,
      phone: student.phone,
    };

    res.json({
      success: true,
      token,
      user: studentUser,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Unified Login (tries all login types)
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const db = getDB();

    // Try admin login first
    if (identifier === 'admin' && password === 'admin123') {
      const adminUser = {
        id: 'admin_001',
        username: 'admin',
        role: 'admin',
        name: 'System Administrator',
        email: 'admin@kletech.ac.in',
      };
      const token = generateToken(adminUser.id, adminUser.role);
      return res.json({ success: true, token, user: adminUser });
    }

    // Try manager login
    const manager = await db.collection('users').findOne({
      username: identifier,
      role: 'manager',
    });

    if (manager) {
      const isPasswordValid = await bcrypt.compare(password, manager.password);
      if (isPasswordValid) {
        const token = generateToken(manager.id || manager._id.toString(), manager.role);
        const managerUser = {
          id: manager.id || manager._id.toString(),
          username: manager.username,
          role: manager.role,
          name: manager.name,
          email: manager.email,
        };
        return res.json({ success: true, token, user: managerUser });
      }
    }

    // Try student login
    const student = await db.collection('users').findOne({
      registrationNumber: identifier,
      role: 'student',
    });

    if (student) {
      const isPasswordValid = await bcrypt.compare(password, student.password);
      if (isPasswordValid) {
        const token = generateToken(student.id || student._id.toString(), student.role);
        const studentUser = {
          id: student.id || student._id.toString(),
          registrationNumber: student.registrationNumber,
          role: student.role,
          name: student.name,
          email: student.email,
          branch: student.branch,
          semester: student.semester,
          phone: student.phone,
        };
        return res.json({ success: true, token, user: studentUser });
      }
    }

    res.status(401).json({
      success: false,
      message: 'Invalid credentials',
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Student Registration
router.post('/register/student', async (req, res) => {
  try {
    const { name, registrationNumber, email, branch, semester, phone, password } = req.body;
    const db = getDB();

    // Validate email domain
    if (!email.endsWith('@kletech.ac.in')) {
      return res.status(400).json({
        success: false,
        message: 'Email must be from kletech.ac.in domain',
      });
    }

    // Check if registration number already exists
    const existingStudent = await db.collection('users').findOne({
      registrationNumber: registrationNumber,
    });

    if (existingStudent) {
      return res.status(400).json({
        success: false,
        message: 'Registration number already exists',
      });
    }

    // Check if email already exists
    const existingEmail = await db.collection('users').findOne({ email: email });

    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create student
    const newStudent = {
      id: `student_${Date.now()}`,
      role: 'student',
      name,
      registrationNumber,
      email,
      branch,
      semester: parseInt(semester),
      phone,
      password: hashedPassword,
      createdAt: new Date().toISOString(),
    };

    await db.collection('users').insertOne(newStudent);

    res.status(201).json({
      success: true,
      message: 'Registration successful! You can now login.',
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create Manager Account (Admin only)
router.post('/register/manager', async (req, res) => {
  try {
    const { name, username, email, password } = req.body;
    const db = getDB();

    // Validate email domain
    if (!email.endsWith('@kletech.ac.in')) {
      return res.status(400).json({
        success: false,
        message: 'Email must be from kletech.ac.in domain',
      });
    }

    // Check if username already exists
    const existingManager = await db.collection('users').findOne({ username: username });

    if (existingManager) {
      return res.status(400).json({
        success: false,
        message: 'Username already exists',
      });
    }

    // Check if email already exists
    const existingEmail = await db.collection('users').findOne({ email: email });

    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create manager
    const newManager = {
      id: `manager_${Date.now()}`,
      role: 'manager',
      name,
      username,
      email,
      password: hashedPassword,
      createdAt: new Date().toISOString(),
      createdBy: 'admin',
    };

    await db.collection('users').insertOne(newManager);

    res.status(201).json({
      success: true,
      message: 'Manager account created successfully!',
      manager: {
        id: newManager.id,
        name: newManager.name,
        username: newManager.username,
        email: newManager.email,
        role: newManager.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update Manager Account (Admin only)
router.put('/users/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { name, username, email } = req.body;

    // Validate email domain if provided
    if (email && !email.endsWith('@kletech.ac.in')) {
      return res.status(400).json({
        success: false,
        message: 'Email must be from kletech.ac.in domain',
      });
    }

    // Check if username already exists for another user
    if (username) {
      const existingManager = await db.collection('users').findOne({ 
        username: username,
        id: { $ne: id }
      });

      if (existingManager) {
        return res.status(400).json({
          success: false,
          message: 'Username already exists',
        });
      }
    }

    // Check if email already exists for another user
    if (email) {
      const existingEmail = await db.collection('users').findOne({ 
        email: email,
        id: { $ne: id }
      });

      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: 'Email already registered',
        });
      }
    }

    // Prepare update data
    const updateData = {};
    if (name) updateData.name = name;
    if (username) updateData.username = username;
    if (email) updateData.email = email;

    const result = await db.collection('users').updateOne(
      { id: id },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      message: 'User updated successfully',
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all users with pagination (Admin only)
router.get('/users', async (req, res) => {
  try {
    const db = getDB();
    const { role, page = 1, limit = 50, search = '', branch } = req.query;

    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    let query = {};
    if (role) {
      query.role = role;
    }

    // Add branch filter if provided
    if (branch) {
      query.branch = branch;
    }

    // Add search functionality (search by name, email, registrationNumber, username)
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { registrationNumber: searchRegex },
        { username: searchRegex },
        { phone: searchRegex }
      ];
    }

    // Get total count for pagination metadata
    const totalCount = await db.collection('users').countDocuments(query);

    // Get paginated users
    const users = await db
      .collection('users')
      .find(query, { projection: { password: 0 } })
      .sort({ createdAt: -1 }) // Sort by newest first
      .skip(skip)
      .limit(limitNum)
      .toArray();

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNum);

    res.json({
      success: true,
      data: users,
      pagination: {
        currentPage: pageNum,
        totalPages: totalPages,
        totalUsers: totalCount,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user by ID (Admin only)
router.get('/users/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;

    const user = await db
      .collection('users')
      .findOne({ id: id }, { projection: { password: 0 } });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete user (Admin only)
router.delete('/users/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;

    const result = await db.collection('users').deleteOne({ id: id });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Verify token
router.get('/verify', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ success: true, user: decoded });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

export default router;
