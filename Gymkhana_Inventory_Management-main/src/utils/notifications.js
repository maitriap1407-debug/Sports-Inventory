import api from './api';

// Notifications API
export const notificationsAPI = {
  getNotifications: (userId) => api.get(`/notifications/${userId}`),
  createNotification: (notificationData) => api.post('/notifications', notificationData),
  markAsRead: (notificationId) => api.put(`/notifications/${notificationId}/read`),
  markAllAsRead: (userId) => api.put(`/notifications/user/${userId}/read-all`),
  deleteNotification: (notificationId) => api.delete(`/notifications/${notificationId}`)
};

export default notificationsAPI;