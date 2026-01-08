import axios from 'axios';
import reportsAPI from './reports';
import notificationsAPI from './notifications';
import purchasesAPI from './purchases';

// Simple cache to prevent duplicate requests
const requestCache = new Map();
const pendingRequests = new Map(); // Track in-flight requests
const requestQueue = []; // Queue for requests when rate limited
const requestTimestamps = []; // Track request timestamps for throttling
const CACHE_DURATION = 15000; // 15 seconds (increased from 10)
const RETRY_DELAY = 1000; // 1 second delay before retry
const MAX_REQUESTS_PER_SECOND = 10; // Max 10 requests per second (client-side throttling)

// Function to create cache key
const createCacheKey = (url, params = {}) => {
  const sortedParams = Object.keys(params)
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('&');
  return `${url}${sortedParams ? `?${sortedParams}` : ''}`;
};

// Function to check if cache is valid
const isCacheValid = (cacheEntry) => {
  return cacheEntry && Date.now() - cacheEntry.timestamp < CACHE_DURATION;
};

// Function to get cached response
const getCachedResponse = (url, params = {}) => {
  const cacheKey = createCacheKey(url, params);
  
  // Check if there's a pending request for this key
  if (pendingRequests.has(cacheKey)) {
    return pendingRequests.get(cacheKey);
  }
  
  const cacheEntry = requestCache.get(cacheKey);
  
  if (cacheEntry && isCacheValid(cacheEntry)) {
    return Promise.resolve(cacheEntry.response);
  }
  
  return null;
};

// Function to set cached response
const setCachedResponse = (url, params = {}, response) => {
  const cacheKey = createCacheKey(url, params);
  requestCache.set(cacheKey, {
    response,
    timestamp: Date.now()
  });
  // Remove from pending requests
  pendingRequests.delete(cacheKey);
};

// Function to set pending request
const setPendingRequest = (url, params = {}, promise) => {
  const cacheKey = createCacheKey(url, params);
  pendingRequests.set(cacheKey, promise);
  
  // Clean up after promise resolves or rejects
  promise.finally(() => {
    pendingRequests.delete(cacheKey);
  });
  
  return promise;
};

// Function to clear expired cache entries
const clearExpiredCache = () => {
  for (const [key, value] of requestCache.entries()) {
    if (!isCacheValid(value)) {
      requestCache.delete(key);
    }
  }
};

// Function to check if request should be throttled
const shouldThrottle = () => {
  const now = Date.now();
  const oneSecondAgo = now - 1000;
  
  // Remove timestamps older than 1 second
  while (requestTimestamps.length > 0 && requestTimestamps[0] < oneSecondAgo) {
    requestTimestamps.shift();
  }
  
  // Check if we've exceeded the limit
  if (requestTimestamps.length >= MAX_REQUESTS_PER_SECOND) {
    return true;
  }
  
  // Add current timestamp
  requestTimestamps.push(now);
  return false;
};

// Clear expired cache entries periodically
setInterval(clearExpiredCache, 30000); // Every 30 seconds

// Create axios instance with base URL
const api = axios.create({
  baseURL: 'http://localhost:5000/api'
});

// Add a request interceptor to include auth token
api.interceptors.request.use(
  async (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Client-side throttling - wait if too many requests
    while (shouldThrottle()) {
      await new Promise(resolve => setTimeout(resolve, 100)); // Wait 100ms
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor to suppress expected 401 errors during login attempts
api.interceptors.response.use(
  (response) => {
    // Cache successful responses for GET requests
    if (response.config.method?.toLowerCase() === 'get') {
      const url = response.config.url;
      const params = response.config.params || {};
      // Only cache certain endpoints
      if (url.includes('/auth/users') || url.includes('/inventory/') || url.includes('/issued') || url.includes('/logs')) {
        setCachedResponse(url, params, response);
      }
    }
    return response;
  },
  async (error) => {
    // Suppress console errors for 401 on login endpoints (expected during role detection)
    const isLoginEndpoint = error.config?.url?.includes('/auth/login/');
    const is401Error = error.response?.status === 401;
    const is429Error = error.response?.status === 429;
    
    if (isLoginEndpoint && is401Error) {
      // Silently reject without logging to console
      return Promise.reject(error);
    }
    
    // Handle 429 errors with automatic retry using cached data
    if (is429Error) {
      const config = error.config;
      
      // If this is a GET request, try to return cached data (even if expired)
      if (config.method?.toLowerCase() === 'get') {
        const cacheKey = createCacheKey(config.url, config.params || {});
        const cacheEntry = requestCache.get(cacheKey);
        
        // Return stale cache if available
        if (cacheEntry) {
          console.log('Using stale cache due to rate limit');
          return Promise.resolve(cacheEntry.response);
        }
      }
      
      // If no cache available, retry after delay
      if (!config._retryCount) {
        config._retryCount = 0;
      }
      
      if (config._retryCount < 3) {
        config._retryCount++;
        console.log(`Retrying request (attempt ${config._retryCount}/3)`);
        
        // Wait before retrying
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * config._retryCount));
        
        return api.request(config);
      }
      
      // Silently reject after max retries
      return Promise.reject(error);
    }
    
    // For other errors, allow normal error handling
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  adminLogin: (credentials) => api.post('/auth/login/admin', credentials),
  managerLogin: (credentials) => api.post('/auth/login/manager', credentials),
  studentLogin: (credentials) => api.post('/auth/login/student', credentials),
  registerStudent: (studentData) => api.post('/auth/register/student', studentData),
  createManager: (managerData) => api.post('/auth/register/manager', managerData),
  updateUser: (userId, userData) => api.put(`/auth/users/${userId}`, userData),
  getAllUsers: (params = {}) => {
    // Check cache first for GET requests
    const cachedResponse = getCachedResponse('/auth/users', params);
    if (cachedResponse) {
      return cachedResponse;
    }
    // Create and track the request
    const request = api.get('/auth/users', { params });
    return setPendingRequest('/auth/users', params, request);
  },
  getUserById: (userId) => api.get(`/auth/users/${userId}`),
  deleteUser: (userId) => api.delete(`/auth/users/${userId}`)
};

// Inventory API
export const inventoryAPI = {
  getAllEquipments: (params = {}) => {
    // Check cache first for GET requests
    const cachedResponse = getCachedResponse('/inventory/equipments', params);
    if (cachedResponse) {
      return cachedResponse;
    }
    // Create and track the request
    const request = api.get('/inventory/equipments', { params });
    return setPendingRequest('/inventory/equipments', params, request);
  },
  getUsedEquipments: (params = {}) => {
    // Check cache first for GET requests
    const cachedResponse = getCachedResponse('/inventory/used', params);
    if (cachedResponse) {
      return cachedResponse;
    }
    // Create and track the request
    const request = api.get('/inventory/used', { params });
    return setPendingRequest('/inventory/used', params, request);
  },
  getEquipmentById: (id) => api.get(`/inventory/equipments/${id}`),
  createEquipment: (equipmentData) => api.post('/inventory/equipments', equipmentData),
  updateEquipment: (id, equipmentData) => api.put(`/inventory/equipments/${id}`, equipmentData),
  deleteEquipment: (id) => api.delete(`/inventory/equipments/${id}`),
  updateQuantity: (id, quantityData) => api.patch(`/inventory/equipments/${id}/quantity`, quantityData),
  markAsDamaged: (id, damageData) => api.post(`/inventory/equipments/${id}/damage`, damageData),
  requestMoveToUsed: (id, requestData) => api.post(`/inventory/equipments/${id}/request-move`, requestData),
  bulkUploadEquipments: (formData) => api.post('/inventory/equipments/bulk-upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  procurementBulkUpload: (formData) => api.post('/inventory/equipments/procurement-bulk-upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
};

// Issued Equipment API
export const issuedAPI = {
  getAllIssued: (params = {}) => {
    // Check cache first for GET requests
    const cachedResponse = getCachedResponse('/issued', params);
    if (cachedResponse) {
      return cachedResponse;
    }
    // Create and track the request
    const request = api.get('/issued', { params });
    return setPendingRequest('/issued', params, request);
  },
  getIssuedById: (id) => api.get(`/issued/${id}`),
  issueEquipment: (issueData) => api.post('/issued', issueData),
  returnEquipment: (id, returnData) => api.put(`/issued/${id}`, returnData),
  deleteIssued: (id) => api.delete(`/issued/${id}`),
  getOverdue: () => api.get('/issued/status/overdue')
};

// Requests API
export const requestsAPI = {
  getAllRequests: () => api.get('/requests/equipment'),
  getRequestById: (id) => api.get(`/requests/equipment/${id}`),
  createRequest: (requestData) => api.post('/requests/equipment', requestData),
  checkInventoryAvailability: (id) => api.get(`/requests/equipment/${id}/check-inventory`),
  approveRequest: (id, approvedBy) => api.post(`/requests/equipment/${id}/approve`, { approvedBy }),
  denyRequest: (id, deniedBy, reason) => api.post(`/requests/equipment/${id}/deny`, { deniedBy, reason }),
  updateRequestStatus: (type, id, statusData) => api.patch(`/requests/${type}/${id}/status`, statusData),
  deleteRequest: (type, id) => api.delete(`/requests/${type}/${id}`),
  // Used inventory requests
  getAllUsedInventoryRequests: () => api.get('/requests/used-inventory'),
  createUsedInventoryRequest: (requestData) => api.post('/requests/used-inventory', requestData),
  // Used inventory request approval/rejection
  approveUsedInventoryRequest: (requestId) => api.post(`/inventory/requests/${requestId}/approve`),
  rejectUsedInventoryRequest: (requestId) => api.post(`/inventory/requests/${requestId}/reject`)
};

// Logs API
export const logsAPI = {
  getAllLogs: (params = {}) => {
    // Check cache first for GET requests
    const cachedResponse = getCachedResponse('/logs', params);
    if (cachedResponse) {
      return cachedResponse;
    }
    // Create and track the request
    const request = api.get('/logs', { params });
    return setPendingRequest('/logs', params, request);
  },
  getFilteredLogs: (params = {}) => {
    // Check cache first for GET requests
    const cachedResponse = getCachedResponse('/logs/filter', params);
    if (cachedResponse) {
      return cachedResponse;
    }
    // Create and track the request
    const request = api.get('/logs/filter', { params });
    return setPendingRequest('/logs/filter', params, request);
  },
  createLog: (logData) => api.post('/logs', logData)
};

// Damaged Equipment API
export const damagedAPI = {
  getAllDamaged: () => api.get('/damaged'),
  getDamagedById: (id) => api.get(`/damaged/${id}`),
  createDamaged: (damagedData) => api.post('/damaged', damagedData),
  updateDamaged: (id, damagedData) => api.put(`/damaged/${id}`, damagedData),
  deleteDamaged: (id) => api.delete(`/damaged/${id}`)
};

// Students API
export const studentsAPI = {
  getAllStudents: (params) => api.get('/students', { params }), // Now supports pagination params
  getStudentById: (regNumber) => api.get(`/students/${regNumber}`),
  addStudent: (studentData) => api.post('/students', studentData),
  updateStudent: (regNumber, studentData) => api.put(`/students/${regNumber}`, studentData),
  deleteStudent: (regNumber) => api.delete(`/students/${regNumber}`)
};

// Feedback API
export const feedbackAPI = {
  // Sport Selection Feedback
  getAllFeedback: () => api.get('/feedback/selection'),
  getFeedbackById: (id) => api.get(`/feedback/selection/${id}`),
  createFeedback: (feedbackData) => api.post('/feedback/selection', feedbackData),
  updateFeedback: (id, feedbackData) => api.put(`/feedback/selection/${id}`, feedbackData),
  deleteFeedback: (id) => api.delete(`/feedback/selection/${id}`),
  
  // Facility Feedback
  getAllFacilityFeedback: () => api.get('/feedback/facility'),
  getFacilityFeedbackById: (id) => api.get(`/feedback/facility/${id}`),
  createFacilityFeedback: (feedbackData) => api.post('/feedback/facility', feedbackData),
  updateFacilityFeedback: (id, feedbackData) => api.put(`/feedback/facility/${id}`, feedbackData),
  deleteFacilityFeedback: (id) => api.delete(`/feedback/facility/${id}`)
};

export default api;

// Reports API
export { reportsAPI };

// Notifications API
export { notificationsAPI };

// Purchases API
export { purchasesAPI };
