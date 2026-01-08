import api from './api';

// Reports API
export const reportsAPI = {
  getStatistics: () => api.get('/reports/statistics'),
  getEquipmentUsage: () => api.get('/reports/equipment-usage'),
  getStudentPatterns: () => api.get('/reports/student-patterns'),
  getOverdueReports: () => api.get('/reports/overdue'),
  getDamagedAnalysis: () => api.get('/reports/damaged'),
  getInventorySummary: () => api.get('/reports/inventory-summary')
};

export default reportsAPI;