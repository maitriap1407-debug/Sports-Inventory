import api from './api';

// Purchases API
export const purchasesAPI = {
  getAllPurchases: () => api.get('/purchases'),
  getPurchaseByEquipmentId: (equipmentId) => api.get(`/purchases/${equipmentId}`),
  addPurchase: (purchaseData) => api.post('/purchases', purchaseData)
};

export default purchasesAPI;