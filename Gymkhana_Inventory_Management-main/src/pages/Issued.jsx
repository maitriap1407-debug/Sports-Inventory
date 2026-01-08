import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { formatDate } from '../utils/clientUtils';
import { issuedAPI, inventoryAPI } from '../utils/api';
import { EQUIPMENT_TYPE_LABELS } from '../utils/constants';

/**
 * Issued Equipments Page
 * View and manage currently issued equipments
 */
const Issued = () => {
  const [issuedEquipments, setIssuedEquipments] = useState([]);
  const [filteredIssued, setFilteredIssued] = useState([]);
  const [filterBranch, setFilterBranch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalPages: 1,
    totalIssued: 0,
    limit: 50,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [isLoading, setIsLoading] = useState(false);

  // Load issued equipments on mount and when page changes
  useEffect(() => {
    loadIssuedEquipments();
  }, [currentPage]);

  const loadIssuedEquipments = async () => {
    try {
      setIsLoading(true);
      
      const params = {
        page: currentPage,
        limit: 50,
        status: 'issued' // Only load issued (not returned or overdue)
      };

      const response = await issuedAPI.getAllIssued(params);
      
      // Handle both old format (array) and new format (object with data)
      if (response.data.success) {
        setIssuedEquipments(response.data.data || []);
        setFilteredIssued(response.data.data || []);
        setPagination(response.data.pagination);
      } else if (Array.isArray(response.data)) {
        // Backward compatibility - old format
        const issued = response.data.filter(item => item.status === 'issued');
        setIssuedEquipments(issued);
        setFilteredIssued(issued);
      }
    } catch (error) {
      console.error('Failed to load issued equipments:', error);
      toast.error('Failed to load issued equipments. Please try again.');
      setIssuedEquipments([]);
      setFilteredIssued([]);
    } finally {
      setIsLoading(false);
    }
  };



  // Filter logic (client-side for current page)
  useEffect(() => {
    let result = issuedEquipments;

    // Filter by branch
    if (filterBranch) {
      result = result.filter((item) => item.branch === filterBranch);
    }

    // Search by student name or equipment name
    if (searchTerm) {
      result = result.filter(
        (item) =>
          item.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.equipmentName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredIssued(result);
  }, [filterBranch, searchTerm, issuedEquipments]);

  // Handle page change
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReturn = async (issuedItem) => {
    if (
      window.confirm(
        `Mark ${issuedItem.equipmentName} as returned by ${issuedItem.studentName}?`
      )
    ) {
      try {
        // Mark equipment as returned via API
        await issuedAPI.returnEquipment(issuedItem.id, { status: 'returned' });

        // Reload the current page
        await loadIssuedEquipments();

        toast.success('Equipment marked as returned!');
      } catch (error) {
        console.error('Failed to return equipment:', error);
        toast.error('Failed to return equipment. Please try again.');
      }
    }
  };

  const branches = [
    ...new Set(issuedEquipments.map((item) => item.branch)),
  ];

  return (
    <div className="min-h-screen pt-16 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Issued Equipments
          </h1>
          <p className="text-gray-600">
            Currently issued items • {filteredIssued.length} item(s)
          </p>
        </div>

        {/* Filters */}
        {issuedEquipments.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Search */}
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Search
                </label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Search by student or equipment name..."
                />
              </div>

              {/* Filter by Branch */}
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Filter by Branch
                </label>
                <select
                  value={filterBranch}
                  onChange={(e) => setFilterBranch(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">All Branches</option>
                  {branches.map((branch) => (
                    <option key={branch} value={branch}>
                      {branch}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Issued Items List */}
        {isLoading ? (
          <div className="bg-white rounded-lg shadow-lg p-12 text-center">
            <div className="text-6xl mb-4">⏳</div>
            <p className="text-gray-500 text-lg">Loading issued equipments...</p>
          </div>
        ) : filteredIssued.length === 0 ? (
          <div className="bg-white rounded-lg shadow-lg p-12 text-center">
            <div className="text-6xl mb-4">📦</div>
            <p className="text-gray-500 text-lg mb-4">
              {issuedEquipments.length === 0
                ? 'No equipments currently issued'
                : 'No items match your search criteria'}
            </p>
            {issuedEquipments.length === 0 && (
              <a
                href="/issue"
                className="bg-primary text-white px-6 py-2 rounded-lg font-semibold hover:bg-primary-dark transition inline-block"
              >
                Issue Equipment
              </a>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredIssued.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-lg shadow-lg p-6 hover:shadow-xl transition"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-1">
                      {item.equipmentName}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {item.sportType}
                      {EQUIPMENT_TYPE_LABELS[item.equipmentType] || item.category && ` • ${EQUIPMENT_TYPE_LABELS[item.equipmentType] || item.category}`}
                    </p>
                  </div>
                  <div className="bg-primary text-white px-3 py-1 rounded-lg font-semibold">
                    Qty: {item.quantity}
                  </div>
                </div>

                {/* Student Details */}
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-gray-800 mb-2">
                    👤 Student Information
                  </h4>
                  <div className="space-y-1 text-sm">
                    <p className="text-gray-600">
                      <strong>Name:</strong> {item.studentName}
                    </p>
                    <p className="text-gray-600">
                      <strong>Reg No:</strong> {item.registrationNumber}
                    </p>
                    <p className="text-gray-600">
                      <strong>Branch:</strong> {item.branch}
                    </p>
                  </div>
                </div>

                {/* Issue Time */}
                <div className="mb-4">
                  <p className="text-sm text-gray-600">
                    <strong>Issued on:</strong> {formatDate(item.issuedDate || item.issueTime)}
                  </p>
                  {item.expectedReturnTime && (
                    <p className="text-sm text-gray-600">
                      <strong>Expected Return:</strong> {item.expectedReturnTime}
                    </p>
                  )}
                </div>

                {/* Return Button */}
                <button
                  onClick={() => handleReturn(item)}
                  className="w-full bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition"
                >
                  ✅ Mark as Returned
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {!isLoading && filteredIssued.length > 0 && pagination.totalPages > 1 && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white rounded-lg shadow-md p-4">
            {/* Page Info */}
            <div className="text-sm text-gray-600">
              Showing page <span className="font-semibold">{currentPage}</span> of{' '}
              <span className="font-semibold">{pagination.totalPages}</span>
              {' '}({pagination.totalIssued} total issued)
            </div>

            {/* Pagination Buttons */}
            <div className="flex items-center gap-2">
              {/* First Page Button */}
              <button
                onClick={() => handlePageChange(1)}
                disabled={!pagination.hasPrevPage}
                className="px-3 py-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition focus:outline-none focus:ring-2 focus:ring-primary"
                title="First page"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                </svg>
              </button>

              {/* Previous Button */}
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={!pagination.hasPrevPage}
                className="px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition focus:outline-none focus:ring-2 focus:ring-primary"
              >
                Previous
              </button>

              {/* Page Numbers */}
              <div className="hidden sm:flex items-center gap-1">
                {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                  let pageNum;
                  if (pagination.totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= pagination.totalPages - 2) {
                    pageNum = pagination.totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }

                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`px-3 py-2 rounded-lg transition focus:outline-none focus:ring-2 focus:ring-primary ${
                        currentPage === pageNum
                          ? 'bg-primary text-white font-semibold'
                          : 'border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              {/* Next Button */}
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={!pagination.hasNextPage}
                className="px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition focus:outline-none focus:ring-2 focus:ring-primary"
              >
                Next
              </button>

              {/* Last Page Button */}
              <button
                onClick={() => handlePageChange(pagination.totalPages)}
                disabled={!pagination.hasNextPage}
                className="px-3 py-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition focus:outline-none focus:ring-2 focus:ring-primary"
                title="Last page"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Issued;
