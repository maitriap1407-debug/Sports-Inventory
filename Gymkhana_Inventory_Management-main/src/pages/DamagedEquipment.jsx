import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { formatDate, exportToPDF } from '../utils/clientUtils';
import { damagedAPI } from '../utils/api';
import { EQUIPMENT_TYPE_LABELS } from '../utils/constants';

/**
 * Damaged Equipment Page
 * View and manage damaged equipment inventory
 * Includes filtering, search, and PDF export functionality
 */
const DamagedEquipment = () => {
  const [damagedEquipments, setDamagedEquipments] = useState([]);
  const [filteredEquipments, setFilteredEquipments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSport, setFilterSport] = useState('');
  const [filterEquipmentType, setFilterEquipmentType] = useState('');

  // Load damaged equipments on mount
  useEffect(() => {
    loadDamagedEquipments();
  }, []);

  const loadDamagedEquipments = async () => {
    try {
      const response = await damagedAPI.getAllDamaged();
      
      // Handle both old format (array) and new format (object with data)
      const damagedData = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.data || []);
      
      setDamagedEquipments(damagedData);
      setFilteredEquipments(damagedData);
    } catch (error) {
      console.error('Failed to load damaged equipments:', error);
      toast.error('Failed to load damaged equipments. Please try again.');
    }
  };

  // Filter and search logic
  useEffect(() => {
    let result = damagedEquipments;

    // Filter by sport type
    if (filterSport) {
      result = result.filter((eq) => 
        eq.sportType === filterSport || eq.sport === filterSport
      );
    }

    // Filter by equipment type
    if (filterEquipmentType) {
      result = result.filter((eq) => eq.equipmentType === filterEquipmentType);
    }

    // Search by name
    if (searchTerm) {
      result = result.filter((eq) =>
        (eq.name && eq.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (eq.equipmentName && eq.equipmentName.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredEquipments(result);
  }, [searchTerm, filterSport, filterEquipmentType, damagedEquipments]);

  const handleExportToPDF = () => {
    if (filteredEquipments.length === 0) {
      toast.error('No damaged equipment to export');
      return;
    }

    const exportData = filteredEquipments.map((item, index) => ({
      '#': index + 1,
      'Equipment Name': item.equipmentName || item.name,
      'Sport': item.sportType || item.sport || 'Not specified',
      'Category': EQUIPMENT_TYPE_LABELS[item.equipmentType] || 
                  EQUIPMENT_TYPE_LABELS[item.category] || 
                  (item.equipmentType === 'consumable' ? 'Consumable' : 
                   item.equipmentType === 'non-consumable' ? 'Non-Consumable' : 'General'),
      'Quantity': item.quantity,
      'Condition': item.condition || 'Not specified',
      'Damaged Date': formatDate(item.damagedDate),
    }));

    const filename = `Damaged_Equipment_Report_${new Date().toISOString().split('T')[0]}.pdf`;
    exportToPDF(exportData, filename, 'Damaged Equipment Report');
    toast.success('Damaged equipment report exported successfully!');
  };

  const getTotalQuantity = () => {
    return filteredEquipments.reduce((sum, eq) => sum + parseInt(eq.quantity || 0), 0);
  };

  const sportTypes = [...new Set(damagedEquipments.flatMap(eq => [eq.sportType, eq.sport]).filter(Boolean))];

  const renderEquipmentCard = (equipment) => (
    <div
      key={equipment.id}
      className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-all overflow-hidden"
    >
      <div className="p-6">
        {/* Equipment Header */}
        <div className="mb-4">
          <h3 className="text-xl font-bold text-gray-800 mb-1">{equipment.equipmentName || equipment.name}</h3>
          <p className="text-sm text-gray-600">{equipment.sportType || equipment.sport || 'Not specified'}</p>
        </div>

        {/* Equipment Details */}
        <div className="space-y-3 mb-4">
          <div className="flex justify-between items-center">
            <span className="text-gray-600 text-sm">Sport:</span>
            <span className="font-semibold text-gray-800">
              {equipment.sportType || equipment.sport || 'Not specified'}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600 text-sm">Category:</span>
            <span className="font-semibold text-gray-800">
              {EQUIPMENT_TYPE_LABELS[equipment.equipmentType] || 
               EQUIPMENT_TYPE_LABELS[equipment.category] || 
               (equipment.equipmentType === 'consumable' ? 'Consumable' : 
                equipment.equipmentType === 'non-consumable' ? 'Non-Consumable' : 'General')}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600 text-sm">Damaged Quantity:</span>
            <span className="font-bold text-lg text-red-600">{equipment.quantity} units</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600 text-sm">Condition:</span>
            <span className={`px-2 py-1 rounded text-xs font-semibold ${
              equipment.condition === 'Good' ? 'bg-green-100 text-green-800' :
              equipment.condition === 'Fair' ? 'bg-yellow-100 text-yellow-800' :
              equipment.condition === 'Poor' ? 'bg-orange-100 text-orange-800' :
              'bg-red-100 text-red-800'
            }`}>
              {equipment.condition || 'Not specified'}
            </span>
          </div>
        </div>

        {/* Additional Info */}
        <div className="space-y-2 text-sm border-t border-gray-100 pt-3">
          <div className="flex justify-between">
            <span className="text-gray-600">Damaged Date:</span>
            <span className="font-medium text-gray-800">{formatDate(equipment.damagedDate)}</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen pt-16 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Damaged Equipment</h1>
            <p className="text-gray-600 mt-2">View and manage damaged equipment inventory</p>
          </div>
          <button
            onClick={handleExportToPDF}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-semibold transition-all shadow-md flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 mt-4 md:mt-0"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
           📄 Export PDF
          </button>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium mb-1">Total Damaged Items</p>
                <p className="text-3xl font-bold text-gray-800">{filteredEquipments.length}</p>
              </div>
              <div className="bg-amber-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium mb-1">Total Quantity</p>
                <p className="text-3xl font-bold text-gray-800">{getTotalQuantity()}</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium mb-1">Sport Types</p>
                <p className="text-3xl font-bold text-gray-800">{sportTypes.length}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Filter & Search</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Search */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Search by Name
              </label>
              <form onSubmit={(e) => e.preventDefault()}>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Search equipment..."
                />
              </form>
            </div>

            {/* Filter by Sport */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Filter by Sport Type
              </label>
              <select
                value={filterSport}
                onChange={(e) => setFilterSport(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                aria-label="Filter by sport type"
              >
                <option value="">All Sports</option>
                {sportTypes.map((sport) => (
                  <option key={sport} value={sport}>
                    {sport}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter by Equipment Type */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Filter by Equipment Type
              </label>
              <select
                value={filterEquipmentType}
                onChange={(e) => setFilterEquipmentType(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                aria-label="Filter by equipment type"
              >
                <option value="">All Types</option>
                <option value="consumable">Consumable</option>
                <option value="non-consumable">Non-Consumable</option>
              </select>
            </div>
          </div>
        </div>

        {/* Damaged Equipment List */}
        {filteredEquipments.length === 0 ? (
          <div className="bg-white rounded-lg shadow-md p-12 text-center">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-gray-500 text-lg">No equipment found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEquipments.map(renderEquipmentCard)}
          </div>
        )}
      </div>
    </div>
  );
};

export default DamagedEquipment;
