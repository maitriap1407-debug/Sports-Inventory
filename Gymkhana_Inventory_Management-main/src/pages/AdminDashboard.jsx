import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCurrentUser, hasRole, generatePassword } from '../utils/auth';
import { authAPI } from '../utils/api';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [managers, setManagers] = useState([]);
  const [students, setStudents] = useState([]);
  const [filteredManagers, setFilteredManagers] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateManager, setShowCreateManager] = useState(false);
  const [managerForm, setManagerForm] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    password: ''
  });

  useEffect(() => {
    // Check authentication and role
    const user = getCurrentUser();
    if (!user || !hasRole('admin')) {
      toast.error('Unauthorized access!');
      navigate('/login');
      return;
    }
    setCurrentUser(user);
    loadData();
  }, [navigate]);

  const loadData = async () => {
    try {
      // Fetch all users from backend
      const response = await authAPI.getAllUsers();
      
      // Handle both old format (array) and new format (object with data)
      const users = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.data || []);
      
      // Filter managers and students
      const managersList = users.filter(user => user.role === 'manager');
      const studentsList = users.filter(user => user.role === 'student');
      
      setManagers(managersList);
      setStudents(studentsList);
      setFilteredManagers(managersList);
      setFilteredStudents(studentsList);
    } catch (error) {
      console.error('Failed to load users:', error);
      // Suppress 429 error messages (handled by caching)
      if (error.response?.status !== 429) {
        toast.error('Failed to load users. Please try again.');
      }
    }
  };

  useEffect(() => {
    if (!searchTerm) {
      setFilteredManagers(managers);
      setFilteredStudents(students);
      return;
    }

    const searchLower = searchTerm.toLowerCase();

    // Filter managers
    const filteredMgrs = managers.filter(manager =>
      manager.name.toLowerCase().includes(searchLower) ||
      manager.email.toLowerCase().includes(searchLower) ||
      manager.username.toLowerCase().includes(searchLower) ||
      (manager.phone && manager.phone.includes(searchTerm))
    );

    // Filter students
    const filteredStds = students.filter(student =>
      student.name.toLowerCase().includes(searchLower) ||
      student.email.toLowerCase().includes(searchLower) ||
      student.registrationNumber.toLowerCase().includes(searchLower) ||
      student.branch.toLowerCase().includes(searchLower)
    );

    setFilteredManagers(filteredMgrs);
    setFilteredStudents(filteredStds);
  }, [searchTerm, managers, students]);

  const handleViewAllUsers = (userType) => {
    navigate('/admin-view-users', { state: { userType } });
  };

  const handleGeneratePassword = () => {
    const newPassword = generatePassword();
    setManagerForm({ ...managerForm, password: newPassword });
    toast.success('Password generated!');
  };

  const handleCreateManager = async (e) => {
    e.preventDefault();
    try {
      const result = await authAPI.createManager(managerForm);
      if (result.data.success) {
        toast.success(result.data.message);
        setShowCreateManager(false);
        setManagerForm({ name: '', username: '', email: '', phone: '', password: '' });
        loadData();
      } else {
        toast.error(result.data.message);
      }
    } catch (error) {
      console.error('Failed to create manager:', error);
      toast.error(error.response?.data?.message || 'Failed to create manager. Please try again.');
    }
  };

  const handleDeleteUser = async (userId, userName, role) => {
    if (window.confirm(`Are you sure you want to delete ${role} account: ${userName}?`)) {
      try {
        const result = await authAPI.deleteUser(userId);
        if (result.data.success) {
          toast.success(result.data.message);
          loadData();
        }
      } catch (error) {
        console.error('Failed to delete user:', error);
        toast.error(error.response?.data?.message || 'Failed to delete user. Please try again.');
      }
    }
  };

  const renderManagerCard = (manager) => (
    <div key={manager.id} className="border rounded-lg p-4 hover:bg-gray-50 transition">
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold text-gray-800">{manager.name}</h3>
          <p className="text-sm text-gray-600">@{manager.username}</p>
          <p className="text-sm text-gray-600">{manager.email}</p>
        </div>
        <button
          onClick={() => handleDeleteUser(manager.id, manager.name, 'manager')}
          className="text-red-600 hover:text-red-800"
          aria-label={`Delete manager ${manager.name}`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </div>
  );

  const renderStudentCard = (student) => (
    <div key={student.id} className="border rounded-lg p-4 hover:bg-gray-50 transition">
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold text-gray-800">{student.name}</h3>
          <p className="text-sm text-gray-600">{student.registrationNumber}</p>
          <p className="text-sm text-gray-600">{student.branch} - Sem {student.semester}</p>
          <p className="text-sm text-gray-600">{student.email}</p>
        </div>
        <button
          onClick={() => handleDeleteUser(student.id, student.name, 'student')}
          className="text-red-600 hover:text-red-800"
          aria-label={`Delete student ${student.name}`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </div>
  );

  if (!currentUser) return null;

  return (
    <div className="min-h-screen pt-16 bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Admin Dashboard</h1>
              <p className="text-gray-600">Welcome back, {currentUser.name}</p>
            </div>
            <button
              onClick={loadData}
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-4 mt-6 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Managers Card - Clickable */}
          <div 
            onClick={() => handleViewAllUsers('managers')}
            className="bg-gradient-to-br from-red-500 to-red-600 rounded-lg shadow-lg p-5 cursor-pointer hover:shadow-xl transform hover:scale-105 transition-all"
          >
            <div className="flex items-center justify-between text-white">
              <div>
                <p className="text-red-100 text-sm font-medium mb-1">Total Managers</p>
                <p className="text-3xl font-bold">{managers.length}</p>
                <p className="text-red-100 text-xs mt-1 flex items-center gap-1">
                  Click to view all
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </p>
              </div>
              <div className="bg-white bg-opacity-20 p-3 rounded-lg">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Students Card - Clickable */}
          <div 
            onClick={() => handleViewAllUsers('students')}
            className="bg-gradient-to-br from-red-600 to-red-700 rounded-lg shadow-lg p-5 cursor-pointer hover:shadow-xl transform hover:scale-105 transition-all"
          >
            <div className="flex items-center justify-between text-white">
              <div>
                <p className="text-red-100 text-sm font-medium mb-1">Total Students</p>
                <p className="text-3xl font-bold">{students.length}</p>
                <p className="text-red-100 text-xs mt-1 flex items-center gap-1">
                  Click to view all
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </p>
              </div>
              <div className="bg-white bg-opacity-20 p-3 rounded-lg">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Reports Card - Clickable */}
          <div 
            onClick={() => navigate('/reports')}
            className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg shadow-lg p-5 cursor-pointer hover:shadow-xl transform hover:scale-105 transition-all"
          >
            <div className="flex items-center justify-between text-white">
              <div>
                <p className="text-purple-100 text-sm font-medium mb-1">Analytics</p>
                <p className="text-3xl font-bold">Reports</p>
                <p className="text-purple-100 text-xs mt-1 flex items-center gap-1">
                  Click to view
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </p>
              </div>
              <div className="bg-white bg-opacity-20 p-3 rounded-lg">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 002 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        {/* Search Bar */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6">
          <form onSubmit={(e) => e.preventDefault()} className="flex items-center gap-3 w-full">
            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search managers or students by name, email, registration number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 px-4 py-2 border-0 focus:outline-none focus:ring-0 text-gray-700"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Managers Section */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Manager Accounts</h2>
              <button
                onClick={() => setShowCreateManager(true)}
                className="bg-primary text-white px-4 py-2 rounded-lg font-semibold hover:bg-primary-dark transition"
              >
                + Create Manager
              </button>
            </div>

            {managers.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No managers created yet</p>
            ) : (
              <div className="space-y-3">
                {filteredManagers.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No managers match your search</p>
                ) : (
                  filteredManagers.slice(0, 5).map(renderManagerCard)
                )}
                {filteredManagers.length > 5 && (
                  <button
                    onClick={() => handleViewAllUsers('managers')}
                    className="w-full py-3 bg-blue-50 text-blue-600 rounded-lg font-semibold hover:bg-blue-100 transition flex items-center justify-center gap-2"
                  >
                    View All {filteredManagers.length} Managers
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Students Section */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Registered Students</h2>
            
            {students.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No students registered yet</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {filteredStudents.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No students match your search</p>
                ) : (
                  filteredStudents.slice(0, 5).map(renderStudentCard)
                )}
                {filteredStudents.length > 5 && (
                  <button
                    onClick={() => handleViewAllUsers('students')}
                    className="w-full py-3 bg-green-50 text-green-600 rounded-lg font-semibold hover:bg-green-100 transition flex items-center justify-center gap-2 sticky bottom-0"
                  >
                    View All {filteredStudents.length} Students
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create Manager Modal */}
      {showCreateManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">Create Manager Account</h2>
            <form onSubmit={handleCreateManager} className="space-y-4">
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Full Name</label>
                <input
                  type="text"
                  value={managerForm.name}
                  onChange={(e) => setManagerForm({ ...managerForm, name: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Username</label>
                <input
                  type="text"
                  value={managerForm.username}
                  onChange={(e) => setManagerForm({ ...managerForm, username: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Email</label>
                <input
                  type="email"
                  value={managerForm.email}
                  onChange={(e) => setManagerForm({ ...managerForm, email: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="user@kletech.ac.in"
                  required
                />
                <p className="text-sm text-gray-500 mt-1">Must be a KLE Tech email (@kletech.ac.in)</p>
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Phone</label>
                <input
                  type="tel"
                  value={managerForm.phone}
                  onChange={(e) => setManagerForm({ ...managerForm, phone: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Password</label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={managerForm.password}
                    onChange={(e) => setManagerForm({ ...managerForm, password: e.target.value })}
                    className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                  />
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="bg-gray-200 px-4 py-2 rounded-lg hover:bg-gray-300 transition"
                  >
                    Generate
                  </button>
                </div>
              </div>
              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-primary text-white py-2 rounded-lg font-semibold hover:bg-primary-dark transition"
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateManager(false)}
                  className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg font-semibold hover:bg-gray-300 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
