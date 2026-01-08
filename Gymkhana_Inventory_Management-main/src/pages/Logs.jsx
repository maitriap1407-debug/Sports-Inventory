import React, { useState, useEffect } from 'react';
import { formatDate, exportToPDF } from '../utils/clientUtils';
import { logsAPI } from '../utils/api';
import { EQUIPMENT_TYPE_LABELS } from '../utils/constants';

/**
 * Logs Page
 * Display complete transaction history with export functionality
 */
const Logs = () => {
  const [logs, setLogs] = useState([]);
  const [filteredLogs, setFilteredLogs] = useState([]);
  const [allUniqueActions, setAllUniqueActions] = useState([]); // Store all unique actions
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [filterAction, setFilterAction] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalPages: 1,
    totalLogs: 0,
    limit: 100,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [isLoading, setIsLoading] = useState(false);

  // Load all unique actions on initial mount
  useEffect(() => {
    const loadAllActions = async () => {
      try {
        const response = await logsAPI.getAllLogs({ page: 1, limit: 1000 });
        if (response.data.success) {
          const actions = [...new Set(response.data.data.map(log => log.action))].filter(Boolean);
          setAllUniqueActions(actions);
        }
      } catch (error) {
        console.error('Failed to load actions:', error);
      }
    };
    loadAllActions();
  }, []);

  // Load logs on mount and when page/filters change
  useEffect(() => {
    loadLogs();
  }, [currentPage, filterAction]);

  const loadLogs = async () => {
    try {
      setIsLoading(true);
      
      const params = {
        page: currentPage,
        limit: 100
      };

      // Add action filter if selected
      if (filterAction) {
        params.action = filterAction;
      }

      const response = await logsAPI.getAllLogs(params);
      
      // Handle both old format (array) and new format (object with data)
      if (response.data.success) {
        setLogs(response.data.data || []);
        setFilteredLogs(response.data.data || []);
        setPagination(response.data.pagination);
      } else if (Array.isArray(response.data)) {
        // Backward compatibility - old format
        setLogs(response.data);
        setFilteredLogs(response.data);
      }
    } catch (error) {
      console.error('Failed to load logs:', error);
      setLogs([]);
      setFilteredLogs([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter and sort logic (client-side for current page)
  useEffect(() => {
    // Ensure logs is an array before processing
    if (!Array.isArray(logs)) {
      setFilteredLogs([]);
      return;
    }
    
    let result = logs;

    // Search (client-side for current page)
    if (searchTerm) {
      result = result.filter(
        (log) =>
          (log.studentName && log.studentName.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (log.equipmentName && log.equipmentName.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (log.sportType && log.sportType.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (log.branch && log.branch.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (log.action && log.action.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (log.details && log.details.toLowerCase && log.details.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Sort (already sorted by backend, but allow client override)
    if (sortBy === 'newest') {
      result.sort((a, b) => {
        const dateA = new Date(a.timestamp || a.issueTime || a.issuedDate);
        const dateB = new Date(b.timestamp || b.issueTime || b.issuedDate);
        return dateB - dateA; // Newest first (B - A)
      });
    } else if (sortBy === 'oldest') {
      result.sort((a, b) => {
        const dateA = new Date(a.timestamp || a.issueTime || a.issuedDate);
        const dateB = new Date(b.timestamp || b.issueTime || b.issuedDate);
        return dateA - dateB; // Oldest first (A - B)
      });
    }

    setFilteredLogs(result);
  }, [searchTerm, sortBy, logs]);

  // Handle page change
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle filter change - reset to page 1
  const handleFilterActionChange = (action) => {
    setFilterAction(action);
    setCurrentPage(1);
  };

  const handleExport = () => {
    if (!Array.isArray(filteredLogs) || filteredLogs.length === 0) {
      alert('No logs to export');
      return;
    }

    const exportData = filteredLogs.map((log) => ({
      'Action': log.action || 'N/A',
      'Equipment Name': log.equipmentName || 'N/A',
      'Sport Type': getSportType(log) || 'N/A',
      Category: EQUIPMENT_TYPE_LABELS[log.equipmentType] || log.category || '',
      Quantity: log.quantity || 'N/A',
      'Student Name': log.studentName || 'N/A',
      'Registration Number': log.registrationNumber || 'N/A',
      Branch: getBranch(log) || 'N/A',
      'Timestamp': formatDate(log.timestamp || log.issueTime),
      'Details': formatDetailsForDisplay(log.details) || 'N/A',
    }));

    const filename = `sports-inventory-logs-${new Date().toISOString().split('T')[0]}.pdf`;
    exportToPDF(exportData, filename, 'Transaction Logs Report');
  };

  // Helper function to get sport type from different possible field names
  const getSportType = (log) => {
    return log.sportType || log.sport || log.sport_type || 'N/A';
  };

  // Helper function to get branch from different possible field names
  const getBranch = (log) => {
    return log.branch || log.studentBranch || log.student_branch || 'N/A';
  };

  // Helper function to format details for display
  const formatDetailsForDisplay = (details) => {
    if (typeof details === 'string') {
      return details;
    } else if (Array.isArray(details)) {
      // Handle procurement details array
      return details.map(item => 
        `${item.description || item.equipmentName || 'Item'} (${item.quantity || 'N/A'} units)`
      ).join(', ');
    } else if (typeof details === 'object' && details !== null) {
      // Handle object details
      return JSON.stringify(details);
    }
    return 'N/A';
  };

  return (
    <div className="min-h-screen pt-16 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Transaction Logs</h1>
            <p className="text-gray-600 mt-2">View complete equipment transaction history</p>
          </div>
          <button
            onClick={handleExport}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-semibold transition-all shadow-md flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            disabled={filteredLogs.length === 0}
          >
            📄 Export to PDF
          </button>
        </div>

        {/* Filters */}
        {logs.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Search */}
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Search Logs
                </label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Search by student, equipment, sport, or action..."
                />
              </div>

              {/* Filter by Action */}
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Filter by Action
                </label>
                <select
                  value={filterAction}
                  onChange={(e) => handleFilterActionChange(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">All Actions</option>
                  {allUniqueActions.map((action, index) => (
                    <option key={index} value={action}>{action.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>

              {/* Sort */}
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Logs Table */}
        {isLoading ? (
          <div className="bg-white rounded-lg shadow-lg p-12 text-center">
            <div className="text-6xl mb-4">⏳</div>
            <p className="text-gray-500 text-lg">Loading logs...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="bg-white rounded-lg shadow-lg p-12 text-center">
            <div className="text-6xl mb-4">📋</div>
            <p className="text-gray-500 text-lg mb-4">
              {logs.length === 0
                ? 'No transaction logs yet'
                : 'No logs match your search criteria'}
            </p>
            {logs.length === 0 && (
              <p className="text-gray-400">
                Logs will appear here when equipment is returned
              </p>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            {/* Desktop Table View */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-primary text-white">
                  <tr>
                    <th className="px-6 py-4 text-left font-semibold">Action</th>
                    <th className="px-6 py-4 text-left font-semibold">Equipment</th>
                    <th className="px-6 py-4 text-left font-semibold">Sport</th>
                    <th className="px-6 py-4 text-left font-semibold">Student</th>
                    <th className="px-6 py-4 text-left font-semibold">Branch</th>
                    <th className="px-6 py-4 text-center font-semibold">Qty</th>
                    <th className="px-6 py-4 text-left font-semibold">Timestamp</th>
                    <th className="px-6 py-4 text-left font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredLogs.map((log, index) => (
                    <tr
                      key={log.id || index}
                      className={`hover:bg-gray-50 transition ${log.wasOverdue ? 'bg-red-50' : ''}`}
                    >
                      <td className="px-6 py-4">
                        <div className="font-semibold text-gray-800">
                          {log.action ? log.action.replace(/_/g, ' ') : 'N/A'}
                        </div>
                        <div className="text-xs text-gray-500 uppercase mt-1">
                          {log.id ? log.id.substring(0, 8) : 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <div className="font-semibold text-gray-800">
                            {log.equipmentName || 'N/A'}
                          </div>
                          {(EQUIPMENT_TYPE_LABELS[log.equipmentType] || log.category) && (
                            <div className="text-sm text-gray-500">
                              {EQUIPMENT_TYPE_LABELS[log.equipmentType] || log.category}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {getSportType(log) || 'N/A'}
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <div className="font-semibold text-gray-800">
                            {log.studentName || 'N/A'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {log.registrationNumber || 'N/A'}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {getBranch(log) || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="bg-primary text-white px-3 py-1 rounded-full text-sm font-semibold">
                          {log.quantity || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {formatDate(log.timestamp || log.issueTime)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-xs">
                        <div className="truncate" title={formatDetailsForDisplay(log.details) || 'N/A'}>
                          {formatDetailsForDisplay(log.details) || 'N/A'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="lg:hidden divide-y divide-gray-200">
              {filteredLogs.map((log, index) => (
                <div key={log.id || index} className={`p-6 ${log.wasOverdue ? 'bg-red-50' : ''}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-gray-800 text-lg">
                        {log.action ? log.action.replace(/_/g, ' ') : 'N/A'}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {log.equipmentName || 'N/A'}
                        {getSportType(log) && ` • ${getSportType(log)}`}
                      </p>
                    </div>
                    <span className="bg-primary text-white px-3 py-1 rounded-full text-sm font-semibold">
                      {log.quantity || 'N/A'}
                    </span>
                  </div>

                  <div className="space-y-2 mb-3">
                    <p className="text-gray-700">
                      <strong>Student:</strong> {log.studentName || 'N/A'}
                    </p>
                    <p className="text-gray-700">
                      <strong>Reg No:</strong> {log.registrationNumber || 'N/A'}
                    </p>
                    <p className="text-gray-700">
                      <strong>Branch:</strong> {getBranch(log) || 'N/A'}
                    </p>
                    <p className="text-gray-700">
                      <strong>Timestamp:</strong> {formatDate(log.timestamp || log.issueTime)}
                    </p>
                  </div>

                  <div className="bg-gray-50 rounded p-3 text-sm">
                    <p className="text-gray-600">
                      <strong>Details:</strong> {formatDetailsForDisplay(log.details) || 'N/A'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pagination Controls */}
        {!isLoading && filteredLogs.length > 0 && pagination.totalPages > 1 && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white rounded-lg shadow-md p-4">
            {/* Page Info */}
            <div className="text-sm text-gray-600">
              Showing page <span className="font-semibold">{currentPage}</span> of{' '}
              <span className="font-semibold">{pagination.totalPages}</span>
              {' '}({pagination.totalLogs} total logs)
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

        {/* Statistics */}
        {logs.length > 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="text-3xl mb-2">📊</div>
              <div className="text-2xl font-bold text-gray-800">
                {logs.length}
              </div>
              <div className="text-gray-600">
                Total Transactions
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="text-3xl mb-2">🏆</div>
              <div className="text-2xl font-bold text-gray-800">
                {Array.isArray(logs) ? [...new Set(logs.map((log) => log.equipmentName))].filter(Boolean).length : 0}
              </div>
              <div className="text-gray-600">
                Unique Equipments
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="text-3xl mb-2">👥</div>
              <div className="text-2xl font-bold text-gray-800">
                {Array.isArray(logs) ? [...new Set(logs.map((log) => log.registrationNumber))].filter(Boolean).length : 0}
              </div>
              <div className="text-gray-600">
                Unique Students
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="text-3xl mb-2">🔧</div>
              <div className="text-2xl font-bold text-gray-800">
                {Array.isArray(logs) ? [...new Set(logs.map((log) => log.action))].filter(Boolean).length : 0}
              </div>
              <div className="text-gray-600">
                Unique Actions
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Logs;