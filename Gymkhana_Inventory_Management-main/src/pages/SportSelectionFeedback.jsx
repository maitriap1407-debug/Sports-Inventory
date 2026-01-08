import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCurrentUser, hasRole } from '../utils/auth';
import { feedbackAPI } from '../utils/api';

/**
 * Student Feedback Form - Sport Team Selection & Facility Feedback
 * Allows students to provide feedback via dropdown selector
 */
const SportSelectionFeedback = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [feedbackType, setFeedbackType] = useState('sport-selection'); // 'sport-selection' or 'facility'
  
  // Sport Selection Feedback Form Data
  const [sportFormData, setSportFormData] = useState({
    name: '',
    branch: '',
    semester: '',
    email: '',
    contactNumber: '',
    collegeName: '',
    gameParticipated: '',
    noticeAdvance: 3,
    rulesExplanation: 'Average',
    facilityPreparation: 3,
    skillOpportunities: 'Average',
    timeLimit: 'Adequate',
    communication: 'Average',
    additionalSuggestions: ''
  });
  
  // Facility Feedback Form Data
  const [facilityFormData, setFacilityFormData] = useState({
    fullName: '',
    department: '',
    email: '',
    facilityUsing: '',
    purposeOfUse: '',
    timeOfUsage: '',
    usageFrequency: '',
    cleanliness: 3,
    drinkingWater: 3,
    equipmentAvailability: 3,
    staffSupport: 3,
    overallImpression: 3,
    equipmentSufficient: '',
    equipmentCondition: '',
    equipmentQuality: '',
    needAdditionalEquipment: '',
    facilityAccessible: '',
    technicalIssues: '',
    facilitySafe: '',
    timingsConvenient: '',
    openOnSundays: '',
    sundayTimings: '',
    wouldUseSundays: '',
    otherSuggestions: ''
  });

  useEffect(() => {
    const user = getCurrentUser();
    if (!user || !hasRole('student')) {
      toast.error('Unauthorized access! Only students can submit feedback.');
      navigate('/login');
      return;
    }
    setCurrentUser(user);
    
    // Auto-fill student information
    setSportFormData(prev => ({
      ...prev,
      name: user.name || '',
      email: user.email || '',
      branch: user.branch || '',
      semester: user.semester || '',
      contactNumber: user.phone || ''
    }));
    
    setFacilityFormData(prev => ({
      ...prev,
      fullName: user.name || '',
      department: user.branch || '',
      email: user.email || ''
    }));
  }, [navigate]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (feedbackType === 'sport-selection') {
      setSportFormData({ ...sportFormData, [name]: value });
    } else {
      setFacilityFormData({ ...facilityFormData, [name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (feedbackType === 'sport-selection') {
      if (!sportFormData.collegeName.trim()) {
        toast.error('Please enter your college name');
        return;
      }
      if (!sportFormData.gameParticipated.trim()) {
        toast.error('Please specify the game you participated in');
        return;
      }

      const feedbackData = {
        ...sportFormData,
        studentId: currentUser.id,
        registrationNumber: currentUser.registrationNumber,
        submittedAt: new Date().toISOString(),
        type: 'sport-selection'
      };

      try {
        const response = await feedbackAPI.createFeedback(feedbackData);
        toast.success(response.data.message || 'Thank you! Your feedback has been submitted successfully.');
        
        // Reset form
        setSportFormData({
          name: currentUser.name || '',
          branch: currentUser.branch || '',
          semester: currentUser.semester || '',
          email: currentUser.email || '',
          contactNumber: currentUser.phone || '',
          collegeName: '',
          gameParticipated: '',
          noticeAdvance: 3,
          rulesExplanation: 'Average',
          facilityPreparation: 3,
          skillOpportunities: 'Average',
          timeLimit: 'Adequate',
          communication: 'Average',
          additionalSuggestions: ''
        });
      } catch (error) {
        console.error('Failed to submit feedback:', error);
        toast.error(error.response?.data?.error || 'Failed to submit feedback. Please try again.');
      }
    } else {
      if (!facilityFormData.facilityUsing) {
        toast.error('Please select which facility you are using');
        return;
      }

      const feedbackData = {
        ...facilityFormData,
        studentId: currentUser.id,
        registrationNumber: currentUser.registrationNumber,
        submittedAt: new Date().toISOString(),
        type: 'facility-feedback'
      };

      try {
        const response = await feedbackAPI.createFacilityFeedback(feedbackData);
        toast.success(response.data.message || 'Thank you! Your facility feedback has been submitted successfully.');
        
        // Reset form
        setFacilityFormData({
          fullName: currentUser.name || '',
          department: currentUser.branch || '',
          email: currentUser.email || '',
          facilityUsing: '',
          purposeOfUse: '',
          timeOfUsage: '',
          usageFrequency: '',
          cleanliness: 3,
          drinkingWater: 3,
          equipmentAvailability: 3,
          staffSupport: 3,
          overallImpression: 3,
          equipmentSufficient: '',
          equipmentCondition: '',
          equipmentQuality: '',
          needAdditionalEquipment: '',
          facilityAccessible: '',
          technicalIssues: '',
          facilitySafe: '',
          timingsConvenient: '',
          openOnSundays: '',
          sundayTimings: '',
          wouldUseSundays: '',
          otherSuggestions: ''
        });
      } catch (error) {
        console.error('Failed to submit facility feedback:', error);
        toast.error(error.response?.data?.error || 'Failed to submit facility feedback. Please try again.');
      }
    }
  };

  if (!currentUser) return null;

  return (
    <div className="min-h-screen pt-16 bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-4xl mx-auto px-4">
          <h1 className="text-2xl font-bold text-gray-800">Student Feedback</h1>
          <p className="text-gray-600">Help us improve with your valuable feedback</p>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl p-6 md:p-8">
          
          {/* Feedback Type Selector */}
          <div className="mb-8">
            <label htmlFor="feedbackType" className="block text-lg font-bold text-gray-800 mb-3">
              Select Feedback Type <span className="text-red-500">*</span>
            </label>
            <select
              id="feedbackType"
              value={feedbackType}
              onChange={(e) => setFeedbackType(e.target.value)}
              className="w-full px-4 py-3 border-2 border-primary rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition text-base font-medium"
            >
              <option value="sport-selection">Sport Team Selection Feedback</option>
              <option value="facility">Sports Facility Feedback</option>
            </select>
          </div>

          {/* Conditional Form Rendering */}
          {feedbackType === 'sport-selection' ? renderSportSelectionForm() : renderFacilityForm()}

          {/* Submit Button */}
          <div className="flex justify-end gap-4 mt-8">
            <button
              type="button"
              onClick={() => navigate('/student-dashboard')}
              className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-3 bg-gradient-to-r from-primary to-primary-dark text-white font-semibold rounded-lg hover:shadow-lg transition"
            >
              Submit Feedback
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // Sport Selection Form
  function renderSportSelectionForm() {
    return (
      <>
        {/* Student Information Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Student Information
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Name <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="text"
                value={sportFormData.name}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Branch <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="text"
                value={sportFormData.branch}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Semester <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="text"
                value={sportFormData.semester}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="email"
                value={sportFormData.email}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contact Number <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="tel"
                value={sportFormData.contactNumber}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="collegeName" className="block text-sm font-medium text-gray-700 mb-1">
                Name of the College <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="collegeName"
                name="collegeName"
                value={sportFormData.collegeName}
                onChange={handleInputChange}
                placeholder="Enter college name"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="gameParticipated" className="block text-sm font-medium text-gray-700 mb-1">
                Game in which you participated <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="gameParticipated"
                name="gameParticipated"
                value={sportFormData.gameParticipated}
                onChange={handleInputChange}
                placeholder="e.g., Cricket, Football, Basketball, etc."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
                required
              />
            </div>
          </div>
        </div>

        {/* Feedback Questions Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Feedback Questions
          </h2>

          <div className="space-y-8">
            {/* Question 1 */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                1. How far in advance did you receive notice of the selection trials? <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[80px]">Very Late</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="noticeAdvance"
                        value={value}
                        checked={sportFormData.noticeAdvance === value}
                        onChange={(e) => setSportFormData({ ...sportFormData, noticeAdvance: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[100px] text-right">Well in Advance</span>
              </div>
            </div>

            {/* Question 2 */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                2. How would you rate the explanation of rules provided to participants? <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-3">
                {['Below Average', 'Average', 'Good', 'Very Good', 'Excellent'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="rulesExplanation"
                      value={option}
                      checked={sportFormData.rulesExplanation === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Question 3 */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                3. How would you rate the ground/facility preparation for selection trials? <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[80px]">Poor</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="facilityPreparation"
                        value={value}
                        checked={sportFormData.facilityPreparation === value}
                        onChange={(e) => setSportFormData({ ...sportFormData, facilityPreparation: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[80px] text-right">Excellent</span>
              </div>
            </div>

            {/* Question 4 */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                4. How would you rate the opportunities provided to showcase your skills? <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-3">
                {['Below Average', 'Average', 'Good', 'Very Good', 'Excellent'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="skillOpportunities"
                      value={option}
                      checked={sportFormData.skillOpportunities === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Question 5 */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                5. How appropriate was the time limit given for the selection process? <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-3">
                {['Very Less', 'Less', 'Adequate', 'More', 'More than Enough'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="timeLimit"
                      value={option}
                      checked={sportFormData.timeLimit === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Question 6 */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                6. How would you rate the communication from selection committee members? <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-3">
                {['Below Average', 'Average', 'Good', 'Very Good', 'Excellent'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="communication"
                      value={option}
                      checked={sportFormData.communication === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Question 7 */}
            <div>
              <label htmlFor="additionalSuggestions" className="block text-sm font-medium text-gray-800 mb-3">
                7. Any additional suggestions to improve the organization?
              </label>
              <textarea
                id="additionalSuggestions"
                name="additionalSuggestions"
                value={sportFormData.additionalSuggestions}
                onChange={handleInputChange}
                rows={6}
                placeholder="Share your thoughts and suggestions here..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition resize-none"
              />
            </div>
          </div>
        </div>
      </>
    );
  }

  // Facility Feedback Form
  function renderFacilityForm() {
    return (
      <>
        {/* Basic Information Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Basic Information
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="text"
                value={facilityFormData.fullName}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Department <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="text"
                value={facilityFormData.department}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address <span className="text-gray-500">(Auto-filled)</span>
              </label>
              <input
                type="email"
                value={facilityFormData.email}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Facility Usage Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Facility Usage
          </h2>

          <div className="space-y-6">
            {/* Which Facility */}
            <div>
              <label htmlFor="facilityUsing" className="block text-sm font-medium text-gray-800 mb-2">
                Which Facility are you using? <span className="text-red-500">*</span>
              </label>
              <select
                id="facilityUsing"
                name="facilityUsing"
                value={facilityFormData.facilityUsing}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
                required
              >
                <option value="">Select a facility</option>
                <option value="Gym – Men">Gym – Men</option>
                <option value="Gym – Women">Gym – Women</option>
                <option value="Gym – Gymkhana">Gym – Gymkhana</option>
                <option value="Sports Arena Indoor">Sports Arena Indoor</option>
                <option value="Gymkhana Indoor">Gymkhana Indoor</option>
                <option value="Outdoor Facilities">Outdoor Facilities</option>
              </select>
            </div>

            {/* Purpose of Use */}
            <div>
              <label htmlFor="purposeOfUse" className="block text-sm font-medium text-gray-800 mb-2">
                Purpose of Use
              </label>
              <input
                type="text"
                id="purposeOfUse"
                name="purposeOfUse"
                value={facilityFormData.purposeOfUse}
                onChange={handleInputChange}
                placeholder="e.g., Training, Recreation, Competition"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
              />
            </div>

            {/* Time of Usage */}
            <div>
              <label htmlFor="timeOfUsage" className="block text-sm font-medium text-gray-800 mb-2">
                Time of Usage
              </label>
              <select
                id="timeOfUsage"
                name="timeOfUsage"
                value={facilityFormData.timeOfUsage}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
              >
                <option value="">Select time slot</option>
                <option value="6:00 AM to 9:00 AM">6:00 AM to 9:00 AM</option>
                <option value="3:30 PM to 8:00 PM">3:30 PM to 8:00 PM</option>
              </select>
            </div>

            {/* Usage Frequency */}
            <div>
              <label htmlFor="usageFrequency" className="block text-sm font-medium text-gray-800 mb-2">
                How often do you use the sports facility?
              </label>
              <select
                id="usageFrequency"
                name="usageFrequency"
                value={facilityFormData.usageFrequency}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
              >
                <option value="">Select frequency</option>
                <option value="Everyday">Everyday</option>
                <option value="Weekly Twice/Thrice">Weekly Twice/Thrice</option>
                <option value="Competition Time">Competition Time</option>
                <option value="Often">Often</option>
              </select>
            </div>
          </div>
        </div>

        {/* Rating Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Rating Section (1 to 5 scale)
          </h2>

          <div className="space-y-6">
            {/* Cleanliness */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                Rate the cleanliness of the facility
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[60px]">Poor</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="cleanliness"
                        value={value}
                        checked={facilityFormData.cleanliness === value}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, cleanliness: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[60px] text-right">Excellent</span>
              </div>
            </div>

            {/* Drinking Water */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                Rate the drinking water facilities at the grounds
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[60px]">Poor</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="drinkingWater"
                        value={value}
                        checked={facilityFormData.drinkingWater === value}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, drinkingWater: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[60px] text-right">Excellent</span>
              </div>
            </div>

            {/* Equipment Availability */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                Rate the availability of equipment
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[60px]">Poor</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="equipmentAvailability"
                        value={value}
                        checked={facilityFormData.equipmentAvailability === value}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, equipmentAvailability: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[60px] text-right">Excellent</span>
              </div>
            </div>

            {/* Staff Support */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                Rate the staff support
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[60px]">Poor</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="staffSupport"
                        value={value}
                        checked={facilityFormData.staffSupport === value}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, staffSupport: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[60px] text-right">Excellent</span>
              </div>
            </div>

            {/* Overall Impression */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-3">
                Rate the overall impression of the university sports facility
              </label>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-600 min-w-[60px]">Poor</span>
                <div className="flex gap-3 flex-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="overallImpression"
                        value={value}
                        checked={facilityFormData.overallImpression === value}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, overallImpression: parseInt(e.target.value) })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{value}</span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-gray-600 min-w-[60px] text-right">Excellent</span>
              </div>
            </div>
          </div>
        </div>

        {/* Equipment & Infrastructure Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Equipment & Infrastructure
          </h2>

          <div className="space-y-6">
            {/* Equipment Sufficient */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Are the equipment sufficient for your needs?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="equipmentSufficient"
                      value={option}
                      checked={facilityFormData.equipmentSufficient === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Equipment Condition */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Are the equipment in good working condition?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="equipmentCondition"
                      value={option}
                      checked={facilityFormData.equipmentCondition === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Equipment Quality */}
            <div>
              <label htmlFor="equipmentQuality" className="block text-sm font-medium text-gray-800 mb-2">
                Quality of the equipment provided
              </label>
              <select
                id="equipmentQuality"
                name="equipmentQuality"
                value={facilityFormData.equipmentQuality}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
              >
                <option value="">Select quality</option>
                <option value="Poor">Poor</option>
                <option value="Average">Average</option>
                <option value="Good">Good</option>
                <option value="Very Good">Very Good</option>
                <option value="Excellent">Excellent</option>
              </select>
            </div>

            {/* Need Additional Equipment */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Do you need any additional equipment?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="needAdditionalEquipment"
                      value={option}
                      checked={facilityFormData.needAdditionalEquipment === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Accessibility & Safety Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Accessibility & Safety
          </h2>

          <div className="space-y-6">
            {/* Facility Accessible */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Was the facility easily accessible?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="facilityAccessible"
                      value={option}
                      checked={facilityFormData.facilityAccessible === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Technical Issues */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Were there any technical or maintenance issues?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="technicalIssues"
                      value={option}
                      checked={facilityFormData.technicalIssues === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Facility Safe */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Is the facility safe for use?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="facilitySafe"
                      value={option}
                      checked={facilityFormData.facilitySafe === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Facility Timings & Sunday Operations Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Facility Timings & Sunday Operations
          </h2>

          <div className="space-y-6">
            {/* Timings Convenient */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Are the facility timings convenient?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="timingsConvenient"
                      value={option}
                      checked={facilityFormData.timingsConvenient === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Open on Sundays */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Should the facility be open on Sundays?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="openOnSundays"
                      value={option}
                      checked={facilityFormData.openOnSundays === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Sunday Timings */}
            {facilityFormData.openOnSundays === 'Yes' && (
              <div>
                <label htmlFor="sundayTimings" className="block text-sm font-medium text-gray-800 mb-2">
                  If yes, what timings do you prefer on Sundays?
                </label>
                <select
                  id="sundayTimings"
                  name="sundayTimings"
                  value={facilityFormData.sundayTimings}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition"
                >
                  <option value="">Select timings</option>
                  <option value="6:00 AM – 9:00 AM & 3:30 PM – 8:00 PM">6:00 AM – 9:00 AM & 3:30 PM – 8:00 PM</option>
                  <option value="10:00 AM – 5:00 PM">10:00 AM – 5:00 PM</option>
                </select>
              </div>
            )}

            {/* Would Use Sundays */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Would you personally use the facility on Sundays?
              </label>
              <div className="flex gap-4">
                {['Yes', 'No'].map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="wouldUseSundays"
                      value={option}
                      checked={facilityFormData.wouldUseSundays === option}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-primary focus:ring-primary"
                    />
                    <span className="text-sm">{option}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Open Feedback Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 pb-3 border-b-2 border-primary">
            Open Feedback
          </h2>

          <div>
            <label htmlFor="otherSuggestions" className="block text-sm font-medium text-gray-800 mb-3">
              Any other suggestions
            </label>
            <textarea
              id="otherSuggestions"
              name="otherSuggestions"
              value={facilityFormData.otherSuggestions}
              onChange={handleInputChange}
              rows={6}
              placeholder="Share any additional feedback, suggestions, or concerns..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition resize-none"
            />
          </div>
        </div>
      </>
    );
  }
};

export default SportSelectionFeedback;
