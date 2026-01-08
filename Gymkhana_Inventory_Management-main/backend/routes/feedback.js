import express from 'express';
import { getDB } from '../config/db.js';

const router = express.Router();

// Get all selection feedback
router.get('/selection', async (req, res) => {
  try {
    const db = getDB();
    const feedback = await db.collection('selectionFeedback').find().toArray();
    res.json(feedback);
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({ error: 'Failed to fetch feedback', details: error.message });
  }
});

// Add selection feedback with validation
router.post('/selection', async (req, res) => {
  try {
    const {
      studentId,
      registrationNumber,
      name,
      branch,
      semester,
      email,
      contactNumber,
      collegeName,
      gameParticipated,
      noticeAdvance,
      rulesExplanation,
      facilityPreparation,
      skillOpportunities,
      timeLimit,
      communication,
      additionalSuggestions,
      type
    } = req.body;

    // Validation
    if (!studentId || !registrationNumber || !name || !email || !collegeName || !gameParticipated) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        required: ['studentId', 'registrationNumber', 'name', 'email', 'collegeName', 'gameParticipated'] 
      });
    }

    // Validate rating scales
    if (noticeAdvance !== undefined && (noticeAdvance < 1 || noticeAdvance > 5)) {
      return res.status(400).json({ error: 'Notice advance rating must be between 1 and 5' });
    }

    if (facilityPreparation !== undefined && (facilityPreparation < 1 || facilityPreparation > 5)) {
      return res.status(400).json({ error: 'Facility preparation rating must be between 1 and 5' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const db = getDB();
    
    // Check if feedback already exists for this student and game (allow resubmission)
    // Commented out to allow multiple submissions
    // const existingFeedback = await db.collection('selectionFeedback').findOne({
    //   studentId: studentId,
    //   gameParticipated: gameParticipated
    // });

    // if (existingFeedback) {
    //   return res.status(400).json({ error: 'Feedback already submitted for this game' });
    // }

    const feedback = {
      id: `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      studentId,
      registrationNumber,
      name,
      branch,
      semester,
      email,
      contactNumber: contactNumber || '',
      collegeName,
      gameParticipated,
      noticeAdvance: noticeAdvance || 3,
      rulesExplanation: rulesExplanation || 'Average',
      facilityPreparation: facilityPreparation || 3,
      skillOpportunities: skillOpportunities || 'Average',
      timeLimit: timeLimit || 'Adequate',
      communication: communication || 'Average',
      additionalSuggestions: additionalSuggestions || '',
      type: type || 'sport-selection',
      submittedAt: new Date().toISOString()
    };

    const result = await db.collection('selectionFeedback').insertOne(feedback);
    res.status(201).json({ 
      success: true, 
      message: 'Feedback submitted successfully',
      data: { ...feedback, _id: result.insertedId } 
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ error: 'Failed to submit feedback', details: error.message });
  }
});

// Get feedback by ID
router.get('/selection/:id', async (req, res) => {
  try {
    const db = getDB();
    const feedback = await db.collection('selectionFeedback').findOne({ id: req.params.id });
    
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    res.json({ success: true, data: feedback });
  } catch (error) {
    console.error('Error fetching feedback by ID:', error);
    res.status(500).json({ error: 'Failed to fetch feedback', details: error.message });
  }
});

// Update feedback
router.put('/selection/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    
    // Remove fields that shouldn't be updated
    const { _id, submittedAt, ...updateData } = req.body;
    
    const result = await db.collection('selectionFeedback').updateOne(
      { id: id },
      { $set: { ...updateData, updatedAt: new Date().toISOString() } }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    res.json({ success: true, message: 'Feedback updated successfully' });
  } catch (error) {
    console.error('Error updating feedback:', error);
    res.status(500).json({ error: 'Failed to update feedback', details: error.message });
  }
});

// Delete feedback
router.delete('/selection/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    
    const result = await db.collection('selectionFeedback').deleteOne({ id: id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    res.json({ success: true, message: 'Feedback deleted successfully' });
  } catch (error) {
    console.error('Error deleting feedback:', error);
    res.status(500).json({ error: 'Failed to delete feedback', details: error.message });
  }
});

// ========== FACILITY FEEDBACK ROUTES ==========

// Get all facility feedback
router.get('/facility', async (req, res) => {
  try {
    const db = getDB();
    const feedback = await db.collection('facilityFeedback').find().toArray();
    res.json(feedback);
  } catch (error) {
    console.error('Error fetching facility feedback:', error);
    res.status(500).json({ error: 'Failed to fetch facility feedback', details: error.message });
  }
});

// Add facility feedback with validation
router.post('/facility', async (req, res) => {
  try {
    const {
      studentId,
      registrationNumber,
      fullName,
      department,
      email,
      facilityUsing,
      purposeOfUse,
      timeOfUsage,
      usageFrequency,
      cleanliness,
      drinkingWater,
      equipmentAvailability,
      staffSupport,
      overallImpression,
      equipmentSufficient,
      equipmentCondition,
      equipmentQuality,
      needAdditionalEquipment,
      facilityAccessible,
      technicalIssues,
      facilitySafe,
      timingsConvenient,
      openOnSundays,
      sundayTimings,
      wouldUseSundays,
      otherSuggestions,
      type
    } = req.body;

    // Validation - required fields
    if (!studentId || !registrationNumber || !fullName || !department || !email || !facilityUsing) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        required: ['studentId', 'registrationNumber', 'fullName', 'department', 'email', 'facilityUsing'] 
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Validate rating scales (1-5)
    const ratings = { cleanliness, drinkingWater, equipmentAvailability, staffSupport, overallImpression };
    for (const [key, value] of Object.entries(ratings)) {
      if (value !== undefined && (value < 1 || value > 5)) {
        return res.status(400).json({ error: `${key} rating must be between 1 and 5` });
      }
    }

    const db = getDB();
    
    // Check if feedback already exists for this student and facility (allow resubmission)
    // Commented out to allow multiple submissions
    // const existingFeedback = await db.collection('facilityFeedback').findOne({
    //   studentId: studentId,
    //   facilityUsing: facilityUsing
    // });

    // if (existingFeedback) {
    //   return res.status(400).json({ error: 'Feedback already submitted for this facility' });
    // }

    const feedback = {
      id: `facility_feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      studentId,
      registrationNumber,
      fullName,
      department,
      email,
      facilityUsing,
      purposeOfUse: purposeOfUse || '',
      timeOfUsage: timeOfUsage || '',
      usageFrequency: usageFrequency || '',
      cleanliness: cleanliness || 3,
      drinkingWater: drinkingWater || 3,
      equipmentAvailability: equipmentAvailability || 3,
      staffSupport: staffSupport || 3,
      overallImpression: overallImpression || 3,
      equipmentSufficient: equipmentSufficient || '',
      equipmentCondition: equipmentCondition || '',
      equipmentQuality: equipmentQuality || '',
      needAdditionalEquipment: needAdditionalEquipment || '',
      facilityAccessible: facilityAccessible || '',
      technicalIssues: technicalIssues || '',
      facilitySafe: facilitySafe || '',
      timingsConvenient: timingsConvenient || '',
      openOnSundays: openOnSundays || '',
      sundayTimings: sundayTimings || '',
      wouldUseSundays: wouldUseSundays || '',
      otherSuggestions: otherSuggestions || '',
      type: type || 'facility-feedback',
      submittedAt: new Date().toISOString()
    };

    const result = await db.collection('facilityFeedback').insertOne(feedback);
    res.status(201).json({ 
      success: true, 
      message: 'Facility feedback submitted successfully',
      data: { ...feedback, _id: result.insertedId } 
    });
  } catch (error) {
    console.error('Error submitting facility feedback:', error);
    res.status(500).json({ error: 'Failed to submit facility feedback', details: error.message });
  }
});

// Get facility feedback by ID
router.get('/facility/:id', async (req, res) => {
  try {
    const db = getDB();
    const feedback = await db.collection('facilityFeedback').findOne({ id: req.params.id });
    
    if (!feedback) {
      return res.status(404).json({ error: 'Facility feedback not found' });
    }
    
    res.json({ success: true, data: feedback });
  } catch (error) {
    console.error('Error fetching facility feedback by ID:', error);
    res.status(500).json({ error: 'Failed to fetch facility feedback', details: error.message });
  }
});

// Update facility feedback
router.put('/facility/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    
    // Remove fields that shouldn't be updated
    const { _id, submittedAt, ...updateData } = req.body;
    
    const result = await db.collection('facilityFeedback').updateOne(
      { id: id },
      { $set: { ...updateData, updatedAt: new Date().toISOString() } }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Facility feedback not found' });
    }
    
    res.json({ success: true, message: 'Facility feedback updated successfully' });
  } catch (error) {
    console.error('Error updating facility feedback:', error);
    res.status(500).json({ error: 'Failed to update facility feedback', details: error.message });
  }
});

// Delete facility feedback
router.delete('/facility/:id', async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    
    const result = await db.collection('facilityFeedback').deleteOne({ id: id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Facility feedback not found' });
    }
    
    res.json({ success: true, message: 'Facility feedback deleted successfully' });
  } catch (error) {
    console.error('Error deleting facility feedback:', error);
    res.status(500).json({ error: 'Failed to delete facility feedback', details: error.message });
  }
});

export default router;
