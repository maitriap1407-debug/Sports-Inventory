/**
 * Authentication and Authorization Utilities
 * Handles user authentication, session management, and role-based access control
 */

import { authAPI } from './api';

/**
 * Get current logged-in user session
 */
export const getCurrentUser = () => {
  const session = localStorage.getItem('currentUser');
  return session ? JSON.parse(session) : null;
};

/**
 * Save current user session
 */
export const setCurrentUser = (user) => {
  localStorage.setItem('currentUser', JSON.stringify(user));
};

/**
 * Clear current user session (logout)
 */
export const clearCurrentUser = () => {
  localStorage.removeItem('currentUser');
};

/**
 * Check if user is authenticated
 */
export const isAuthenticated = () => {
  return getCurrentUser() !== null;
};

/**
 * Check if current user has specific role
 */
export const hasRole = (role) => {
  const user = getCurrentUser();
  return user && user.role === role;
};

/**
 * Admin Login
 */
export const loginAdmin = async (username, password) => {
  try {
    const response = await authAPI.adminLogin({ username, password });
    if (response.data.success) {
      localStorage.setItem('token', response.data.token);
      setCurrentUser(response.data.user);
      return { success: true, user: response.data.user };
    }
    return { success: false, message: response.data.message };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || 'Login failed' };
  }
};

/**
 * Manager/Issuer Login
 * Authenticates manager credentials against stored users
 */
export const loginManager = async (username, password) => {
  try {
    const response = await authAPI.managerLogin({ username, password });
    if (response.data.success) {
      localStorage.setItem('token', response.data.token);
      setCurrentUser(response.data.user);
      return { success: true, user: response.data.user };
    }
    return { success: false, message: response.data.message };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || 'Login failed' };
  }
};

/**
 * Student Login
 * Authenticates student using registration number and password
 */
export const loginStudent = async (registrationNumber, password) => {
  try {
    const response = await authAPI.studentLogin({ registrationNumber, password });
    if (response.data.success) {
      localStorage.setItem('token', response.data.token);
      setCurrentUser(response.data.user);
      return { success: true, user: response.data.user };
    }
    return { success: false, message: response.data.message };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || 'Login failed' };
  }
};

/**
 * Student Registration
 * Creates new student account with validation
 */
export const registerStudent = async (studentData) => {
  try {
    const response = await authAPI.registerStudent(studentData);
    return { success: response.data.success, message: response.data.message };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || 'Registration failed' };
  }
};

/**
 * Admin creates Manager/Issuer account
 * Only accessible by admin users
 */
export const createManagerAccount = async (managerData) => {
  try {
    const response = await authAPI.createManager(managerData);
    return { 
      success: response.data.success, 
      message: response.data.message,
      manager: response.data.manager
    };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || 'Failed to create manager account' };
  }
};

/**
 * Get all managers
 * Returns list of all manager/issuer accounts
 */
export const getManagers = async () => {
  try {
    const response = await authAPI.getAllUsers();
    return response.data.filter(u => u.role === 'manager');
  } catch (error) {
    console.error('Failed to fetch managers:', error);
    return [];
  }
};

/**
 * Get all students
 * Returns list of all student accounts
 */
export const getStudents = async () => {
  try {
    const response = await authAPI.getAllUsers();
    return response.data.filter(u => u.role === 'student');
  } catch (error) {
    console.error('Failed to fetch students:', error);
    return [];
  }
};

/**
 * Delete user account
 * Admin-only function to remove user from system
 */
export const deleteUser = async (userId) => {
  try {
    const response = await authAPI.deleteUser(userId);
    return { success: response.data.success, message: response.data.message };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || 'Failed to delete user' };
  }
};

/**
 * Logout current user
 */
export const logout = () => {
  clearCurrentUser();
  localStorage.removeItem('token');
  return { success: true, message: 'Logged out successfully' };
};

/**
 * Generate random password
 */
export const generatePassword = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let password = '';
  for (let i = 0; i < 8; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};
