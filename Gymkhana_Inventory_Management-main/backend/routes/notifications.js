import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all notifications for a user
router.get('/:userId', async (req, res) => {
  try {
    const db = getDB();
    const { userId } = req.params;
    
    // Get notifications for the user
    const notifications = await db.collection('notifications').find({
      userId: userId
    }).sort({ createdAt: -1 }).toArray();
    
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new notification
router.post('/', async (req, res) => {
  try {
    const db = getDB();
    const { userId, type, message, relatedId } = req.body;
    
    const notification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      type,
      message,
      relatedId: relatedId || null,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    
    await db.collection('notifications').insertOne(notification);
    
    res.status(201).json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark notification as read
router.put('/:notificationId/read', async (req, res) => {
  try {
    const db = getDB();
    const { notificationId } = req.params;
    
    const result = await db.collection('notifications').updateOne(
      { id: notificationId },
      { $set: { isRead: true, readAt: new Date().toISOString() } }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark all notifications as read for a user
router.put('/user/:userId/read-all', async (req, res) => {
  try {
    const db = getDB();
    const { userId } = req.params;
    
    await db.collection('notifications').updateMany(
      { userId: userId, isRead: false },
      { $set: { isRead: true, readAt: new Date().toISOString() } }
    );
    
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete notification
router.delete('/:notificationId', async (req, res) => {
  try {
    const db = getDB();
    const { notificationId } = req.params;
    
    const result = await db.collection('notifications').deleteOne({ id: notificationId });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    
    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;