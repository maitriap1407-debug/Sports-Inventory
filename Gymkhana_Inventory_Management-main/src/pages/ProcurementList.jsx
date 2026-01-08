import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCurrentUser, hasRole } from '../utils/auth';
import { purchasesAPI } from '../utils/purchases';
import { inventoryAPI, logsAPI } from '../utils/api';
import { USER_ROLES, EQUIPMENT_TYPES, SPORT_TYPES } from '../utils/constants';

const ProcurementList = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [globalSupplierInfo, setGlobalSupplierInfo] = useState('');
  const [globalBillParticulars, setGlobalBillParticulars] = useState('');
  const [globalProcurementDate, setGlobalProcurementDate] = useState('');
  const [items, setItems] = useState([
    {
      id: 1,
      serialNumber: '',
      description: '',
      sport: 'Athletics', // Default sport
      quantity: '',
      costPerArticle: '',
      totalValue: '',
      remarks: '',
      equipmentType: EQUIPMENT_TYPES.CONSUMABLE
    }
  ]);
  
  // Excel upload states
  const [showExcelUpload, setShowExcelUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadResults, setUploadResults] = useState(null);
  
  // Check authentication and role
  useEffect(() => {
    const user = getCurrentUser();
    if (!user || !hasRole(USER_ROLES.MANAGER)) {
      toast.error('Unauthorized access!');
      navigate('/login');
      return;
    }
    setCurrentUser(user);
  }, [navigate]);

  // Add a new item row
  const addItem = () => {
    setItems([
      ...items,
      {
        id: items.length + 1,
        serialNumber: '',
        description: '',
        sport: 'Athletics', // Default sport
        quantity: '',
        costPerArticle: '',
        totalValue: '',
        remarks: '',
        equipmentType: EQUIPMENT_TYPES.CONSUMABLE
      }
    ]);
  };
    
  // Remove an item row
  const removeItem = (id) => {
    if (items.length <= 1) {
      toast.error('At least one item is required');
      return;
    }
    setItems(items.filter(item => item.id !== id));
  };

  // Update item field
  const updateItem = (id, field, value) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const updatedItem = { ...item, [field]: value };
        
        // Auto-calculate total value when quantity or cost changes
        if (field === 'quantity' || field === 'costPerArticle') {
          const quantity = field === 'quantity' ? value : item.quantity;
          const cost = field === 'costPerArticle' ? value : item.costPerArticle;
          
          if (quantity && cost) {
            updatedItem.totalValue = (parseFloat(quantity) * parseFloat(cost)).toFixed(2);
          }
        }
        
        return updatedItem;
      }
      return item;
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate all items
    for (const item of items) {
      if (!item.serialNumber || !item.description || !item.sport || !item.quantity || !item.costPerArticle || !item.totalValue) {
        toast.error('Please fill in all required fields for all items');
        return;
      }
      
      if (isNaN(item.quantity) || parseInt(item.quantity) <= 0) {
        toast.error('Quantity must be a positive number');
        return;
      }
      
      if (isNaN(item.costPerArticle) || parseFloat(item.costPerArticle) <= 0) {
        toast.error('Cost per article must be a positive number');
        return;
      }
      
      if (isNaN(item.totalValue) || parseFloat(item.totalValue) <= 0) {
        toast.error('Total value must be a positive number');
        return;
      }
    }
    
    // Check if global procurement date is provided
    if (!globalProcurementDate) {
      toast.error('Please enter the procurement date');
      return;
    }
    
    // Process procurement
    try {
      // Get current equipments from API
      const equipmentsResponse = await inventoryAPI.getAllEquipments();
      
      // Handle both old format (array) and new format (object with data)
      let equipments = Array.isArray(equipmentsResponse.data) 
        ? equipmentsResponse.data 
        : (equipmentsResponse.data?.data || []);
      
      // Update inventory for each item
      for (const item of items) {
        // Normalize equipment name: capitalize first letter
        const normalizedDescription = item.description.trim().charAt(0).toUpperCase() + item.description.trim().slice(1);
        
        // Check if equipment with same name AND sport (case-insensitive) already exists
        const existingEquipmentIndex = equipments.findIndex(eq => 
          eq.name.toLowerCase().trim() === normalizedDescription.toLowerCase().trim() &&
          eq.sport.toLowerCase().trim() === item.sport.toLowerCase().trim()
        );
        
        let equipmentId;
        if (existingEquipmentIndex !== -1) {
          // Equipment exists, update quantity
          const existingEquipment = equipments[existingEquipmentIndex];
          equipmentId = existingEquipment.id;
          const newQuantity = parseInt(existingEquipment.quantity) + parseInt(item.quantity);
          
          const updatedEquipment = {
            ...existingEquipment,
            quantity: newQuantity,
            availableQuantity: newQuantity,
            lastUpdated: new Date().toISOString(),
            procurementDetails: {
              ...existingEquipment.procurementDetails,
              procurementDate: globalProcurementDate,
              costPerArticle: parseFloat(item.costPerArticle),
              totalValue: parseFloat(item.totalValue),
              supplierInfo: globalSupplierInfo,
              billParticulars: globalBillParticulars,
            }
          };
          
          // Update equipment via API
          await inventoryAPI.updateEquipment(existingEquipment.id, updatedEquipment);
          
          // Update in local array
          equipments[existingEquipmentIndex] = updatedEquipment;
        } else {
          // New equipment, add to list
          const newItem = {
            id: `equip_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: normalizedDescription, // Use normalized description with capital first letter
            sport: item.sport, // Use the selected sport
            quantity: parseInt(item.quantity),
            availableQuantity: parseInt(item.quantity),
            condition: 'New',
            equipmentType: item.equipmentType,
            lastUpdated: new Date().toISOString(),
            procurementDetails: {
              serialNumber: item.serialNumber,
              procurementDate: globalProcurementDate,
              costPerArticle: parseFloat(item.costPerArticle),
              totalValue: parseFloat(item.totalValue),
              supplierInfo: globalSupplierInfo,
              billParticulars: globalBillParticulars,
              remarks: item.remarks
            }
          };
          
          equipmentId = newItem.id;
          
          // Create new equipment via API
          await inventoryAPI.createEquipment(newItem);
          
          // Add to local array
          equipments.push(newItem);
        }
        
        // Update previous year purchases for this equipment
        await purchasesAPI.addPurchase({
          equipmentId: equipmentId,
          equipmentName: normalizedDescription, // Use normalized description
          quantity: item.quantity,
          brand: '',
          purchaseDate: globalProcurementDate
        });
      }
      
      // Log the procurement
      const newLog = {
        id: `log_${Date.now()}`,
        action: 'PROCUREMENT',
        description: `Manager ${currentUser?.name} added ${items.length} items to inventory`,
        timestamp: new Date().toISOString(),
        userId: currentUser?.id,
        details: items.map(item => ({
          description: item.description,
          sport: item.sport,
          procurementDate: globalProcurementDate,
          quantity: item.quantity,
          totalValue: item.totalValue
        }))
      };
      
      // Save log via API
      await logsAPI.createLog(newLog);
      
      // Reset form
      setGlobalSupplierInfo('');
      setGlobalBillParticulars('');
      setGlobalProcurementDate('');
      setItems([
        {
          id: 1,
          serialNumber: '',
          description: '',
          sport: 'Athletics', // Default sport
          quantity: '',
          costPerArticle: '',
          totalValue: '',
          remarks: '',
          equipmentType: EQUIPMENT_TYPES.CONSUMABLE
        }
      ]);
      
      toast.success('Procurement list submitted successfully! Inventory updated.');
    } catch (error) {
      toast.error('Error processing procurement list');
      console.error('Procurement error:', error);
    }
  };

  // Handle Excel file selection
  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Validate file type
      const validTypes = ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
      const isExcel = validTypes.includes(file.type) || file.name.match(/\.(xlsx|xls)$/);
      
      if (!isExcel) {
        toast.error('Please select a valid Excel file (.xlsx or .xls)');
        return;
      }
      
      // Check file size (5MB limit)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB');
        return;
      }
      
      setSelectedFile(file);
      setUploadResults(null);
    }
  };

  // Handle Excel file upload
  const handleExcelUpload = async () => {
    if (!selectedFile) {
      toast.error('Please select a file first');
      return;
    }
    
    // Validate that procurement date is filled
    if (!globalProcurementDate) {
      toast.error('Please fill in the Procurement Date before uploading Excel file');
      return;
    }

    try {
      setUploadProgress({ status: 'uploading', message: 'Uploading and processing file...' });
      
      const formData = new FormData();
      formData.append('file', selectedFile);
      // Add procurement date and supplier info from form fields
      formData.append('procurementDate', globalProcurementDate);
      formData.append('supplierInfo', globalSupplierInfo);
      formData.append('billParticulars', globalBillParticulars);

      const response = await inventoryAPI.procurementBulkUpload(formData);

      if (response.data.success) {
        const results = response.data.results;
        setUploadResults(results);
        setUploadProgress({ 
          status: 'complete', 
          message: response.data.message 
        });
        
        // Show summary toast
        if (results.failed === 0) {
          toast.success(`✅ Successfully processed all ${results.total} items!`);
        } else {
          toast.success(`Processed ${results.success}/${results.total} items. ${results.failed} failed.`, {
            duration: 5000
          });
        }
        
        // Reset file selection
        setSelectedFile(null);
        if (document.getElementById('excel-file-input')) {
          document.getElementById('excel-file-input').value = '';
        }
      }
    } catch (error) {
      console.error('Excel upload error:', error);
      console.error('Error response:', error.response?.data);
      setUploadProgress({ status: 'error', message: 'Upload failed' });
      
      // Display detailed error message
      const errorMessage = error.response?.data?.error || 'Failed to upload Excel file. Please try again.';
      toast.error(errorMessage, { duration: 7000 });
      
      // Show missing columns if any
      if (error.response?.data?.missingColumns) {
        const missingCols = error.response.data.missingColumns.join(', ');
        toast.error(`Missing columns: ${missingCols}`, { duration: 7000 });
      }
      
      // Show expected columns
      if (error.response?.data?.expectedColumns) {
        const expectedCols = error.response.data.expectedColumns.join(', ');
        toast.error(`Expected columns: ${expectedCols}`, { duration: 7000 });
      }
      
      if (error.response?.data?.details) {
        toast.error(error.response.data.details, { duration: 7000 });
      }
    }
  };

  // Download Excel template
  const handleDownloadTemplate = () => {
    const headers = ['SerialNumber', 'Description', 'Sport', 'Quantity', 'CostPerArticle', 'TotalValue', 'Remarks', 'Category'];
    const sampleRow = ['SN001', 'Football', 'Football', '10', '500', '5000', 'Nike Brand', 'consumable'];
    
    const csvContent = [
      headers.join(','),
      sampleRow.join(','),
      '"SN002","Tennis Racket","Lawn Tennis","5","1200","6000","Wilson Brand","non-consumable"'
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Procurement_Upload_Template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    toast.success('Template downloaded! Open in Excel to fill in your procurement data.');
  };

  if (!currentUser) return null;

  return (
    <div className="min-h-screen pt-16 bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-primary-dark text-white py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold mb-2">Procurement List</h1>
              <p className="text-gray-100">Add new equipment to inventory</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowExcelUpload(!showExcelUpload)}
                className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-semibold transition-all shadow-md flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                📊 Bulk Upload Excel
              </button>
              <button
                onClick={() => navigate('/manager-dashboard')}
                className="bg-white text-primary px-6 py-2 rounded-lg font-semibold hover:bg-gray-100 transition"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Excel Bulk Upload Section */}
      {showExcelUpload && (
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border-2 border-red-100">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                <span className="text-red-600">📊</span> Bulk Upload Equipment from Excel
              </h2>
              <button
                onClick={handleDownloadTemplate}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition-all shadow-md flex items-center gap-2 text-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download Template
              </button>
            </div>

            {/* Instructions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <h3 className="font-semibold text-blue-900 mb-2">📝 Instructions:</h3>
              <ol className="list-decimal list-inside space-y-1 text-sm text-blue-800">
                <li>Download the template using the button above</li>
                <li>Fill in procurement data in Excel with these columns: SerialNumber, Description, Sport, Quantity, CostPerArticle, TotalValue, Remarks, Category</li>
                <li><strong>Required columns:</strong> SerialNumber, Description, Sport, Quantity, CostPerArticle, TotalValue, Category</li>
                <li>Valid Categories: <code className="bg-blue-100 px-1 rounded">consumable</code> or <code className="bg-blue-100 px-1 rounded">non-consumable</code></li>
                <li>Valid Sports: Athletics, Badminton, Basketball, Cricket, Football, etc.</li>
                <li>The Procurement Date, Supplier Info, and Bill Particulars will be taken from the form fields above</li>
                <li>Upload your completed file below</li>
                <li>If equipment exists (same description + sport), quantities will be added together</li>
              </ol>
            </div>

            {/* File Upload Section */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <input
                type="file"
                id="excel-file-input"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
              />
              
              <label
                htmlFor="excel-file-input"
                className="cursor-pointer inline-flex flex-col items-center"
              >
                <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <span className="text-lg font-semibold text-gray-700 mb-2">
                  {selectedFile ? selectedFile.name : 'Click to select Excel file'}
                </span>
                <span className="text-sm text-gray-500">
                  Supported formats: .xlsx, .xls (Max 5MB)
                </span>
              </label>

              {selectedFile && (
                <div className="mt-4 flex justify-center gap-3">
                  <button
                    onClick={handleExcelUpload}
                    disabled={uploadProgress?.status === 'uploading'}
                    className="bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white px-6 py-3 rounded-lg font-semibold transition-all shadow-md flex items-center gap-2"
                  >
                    {uploadProgress?.status === 'uploading' ? (
                      <>
                        <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Processing...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        Upload & Process
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setUploadResults(null);
                      setUploadProgress(null);
                      document.getElementById('excel-file-input').value = '';
                    }}
                    className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-3 rounded-lg font-semibold transition-all shadow-md"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {/* Upload Progress */}
            {uploadProgress && (
              <div className={`mt-6 p-4 rounded-lg ${
                uploadProgress.status === 'uploading' ? 'bg-blue-50 border border-blue-200' :
                uploadProgress.status === 'complete' ? 'bg-green-50 border border-green-200' :
                'bg-red-50 border border-red-200'
              }`}>
                <p className={`font-semibold ${
                  uploadProgress.status === 'uploading' ? 'text-blue-800' :
                  uploadProgress.status === 'complete' ? 'text-green-800' :
                  'text-red-800'
                }`}>
                  {uploadProgress.message}
                </p>
              </div>
            )}

            {/* Upload Results */}
            {uploadResults && (
              <div className="mt-6 space-y-4">
                {/* Summary */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                    <p className="text-3xl font-bold text-blue-600">{uploadResults.total}</p>
                    <p className="text-sm text-blue-800">Total Rows</p>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                    <p className="text-3xl font-bold text-green-600">{uploadResults.success}</p>
                    <p className="text-sm text-green-800">Successful</p>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                    <p className="text-3xl font-bold text-red-600">{uploadResults.failed}</p>
                    <p className="text-sm text-red-800">Failed</p>
                  </div>
                </div>

                {/* Created Items */}
                {uploadResults.created.length > 0 && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <h4 className="font-semibold text-green-900 mb-2">✅ Created Items ({uploadResults.created.length}):</h4>
                    <div className="max-h-40 overflow-y-auto">
                      {uploadResults.created.map((item, idx) => (
                        <p key={idx} className="text-sm text-green-800">
                          Row {item.row}: {item.name} - {item.quantity} units added
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Updated Items */}
                {uploadResults.updated.length > 0 && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h4 className="font-semibold text-blue-900 mb-2">🔄 Updated Items ({uploadResults.updated.length}):</h4>
                    <div className="max-h-40 overflow-y-auto">
                      {uploadResults.updated.map((item, idx) => (
                        <p key={idx} className="text-sm text-blue-800">
                          Row {item.row}: {item.name} - Added {item.addedQuantity}, Total now: {item.newTotalQuantity}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Errors */}
                {uploadResults.errors.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <h4 className="font-semibold text-red-900 mb-2">❌ Errors ({uploadResults.errors.length}):</h4>
                    <div className="max-h-60 overflow-y-auto space-y-2">
                      {uploadResults.errors.map((error, idx) => (
                        <div key={idx} className="text-sm">
                          <p className="font-semibold text-red-800">Row {error.row}: {error.name}</p>
                          <ul className="list-disc list-inside ml-4 text-red-700">
                            {error.errors.map((err, errIdx) => (
                              <li key={errIdx}>{err}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global Fields */}
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Procurement Date</label>
              <input
                type="date"
                value={globalProcurementDate}
                onChange={(e) => setGlobalProcurementDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Supplier/Source Information</label>
              <input
                type="text"
                value={globalSupplierInfo}
                onChange={(e) => setGlobalSupplierInfo(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Enter supplier information"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Bill Particulars/Reference</label>
              <input
                type="text"
                value={globalBillParticulars}
                onChange={(e) => setGlobalBillParticulars(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Enter bill reference"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Form Section */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl shadow-xl p-6">
          <form onSubmit={handleSubmit}>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Serial Number</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description of Article</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sport</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Quantity</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cost per Article (₹)</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Value (₹)</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Remarks</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="text"
                          value={item.serialNumber}
                          onChange={(e) => updateItem(item.id, 'serialNumber', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="SN001"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="Equipment description"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <select
                          value={item.sport}
                          onChange={(e) => updateItem(item.id, 'sport', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                          {SPORT_TYPES.map(sport => (
                            <option key={sport} value={sport}>{sport}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="0"
                          min="1"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="number"
                          step="0.01"
                          value={item.costPerArticle}
                          onChange={(e) => updateItem(item.id, 'costPerArticle', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="0.00"
                          min="0.01"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="number"
                          step="0.01"
                          value={item.totalValue}
                          onChange={(e) => updateItem(item.id, 'totalValue', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="0.00"
                          min="0.01"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="text"
                          value={item.remarks}
                          onChange={(e) => updateItem(item.id, 'remarks', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="Additional notes"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <select
                          value={item.equipmentType}
                          onChange={(e) => updateItem(item.id, 'equipmentType', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                          <option value={EQUIPMENT_TYPES.CONSUMABLE}>Consumable</option>
                          <option value={EQUIPMENT_TYPES.NON_CONSUMABLE}>Non-Consumable</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-between">
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all"
              >
                Add Item
              </button>
              
              <button
                type="submit"
                className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all"
              >
                Submit Procurement List
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProcurementList;