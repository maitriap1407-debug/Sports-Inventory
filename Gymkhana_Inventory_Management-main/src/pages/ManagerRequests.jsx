import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCurrentUser, hasRole } from '../utils/auth';
import { generateId, formatDate } from '../utils/clientUtils';
import { requestsAPI } from '../utils/api';
import { EQUIPMENT_TYPE_LABELS } from '../utils/constants';

const ManagerRequests = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [requests, setRequests] = useState([]);
  const [filterBranch, setFilterBranch] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    // Check authentication and role
    const user = getCurrentUser();
    if (!user || !hasRole('manager')) {
      toast.error('Unauthorized access!');
      navigate('/login');
      return;
    }
    setCurrentUser(user);
    loadRequests();
  }, [navigate]);

  const loadRequests = async () => {
    try {
      const response = await requestsAPI.getAllRequests();
      
      // Handle both old format (array) and new format (object with data)
      const allRequests = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.data || []);
      
      // Only show pending requests
      const pendingRequests = allRequests.filter(req => req.status === 'pending');
      setRequests(pendingRequests);
    } catch (error) {
      console.error('Failed to load requests:', error);
      toast.error('Failed to load requests. Please try again.');
    }
  };



  const handleApprove = async (request) => {
    // Check if the current manager is trying to approve their own request
    if (request.requester === currentUser.name) {
      toast.error('You cannot approve your own request!');
      return;
    }
    
    try {
      // First, check inventory availability
      const checkResponse = await requestsAPI.checkInventoryAvailability(request.id);
      const inventoryCheck = checkResponse.data;
      
      if (!inventoryCheck.canApprove) {
        // Show detailed alert about insufficient inventory
        alert(
          `⚠️ INSUFFICIENT INVENTORY - CANNOT APPROVE\n\n` +
          `Equipment: ${inventoryCheck.equipmentName}\n` +
          `Requested Quantity: ${inventoryCheck.requestedQuantity} units\n` +
          `Available Quantity: ${inventoryCheck.availableQuantity} units\n` +
          `Shortage: ${inventoryCheck.shortage} units\n\n` +
          `This request cannot be approved due to insufficient equipment in the used inventory. ` +
          `Please ensure sufficient equipment is available before approving.`
        );
        
        toast.error(
          `Cannot approve: ${inventoryCheck.equipmentName} has insufficient inventory (Need: ${inventoryCheck.requestedQuantity}, Available: ${inventoryCheck.availableQuantity})`,
          { duration: 6000, style: { maxWidth: '500px' } }
        );
        return;
      }
      
      // Confirm approval with inventory details
      const confirmMessage = 
        `Approve request for ${request.studentName}?\n\n` +
        `Equipment: ${request.equipmentName}\n` +
        `Quantity: ${request.quantity} units\n` +
        `Available in inventory: ${inventoryCheck.availableQuantity} units\n` +
        `Remaining after approval: ${inventoryCheck.availableQuantity - request.quantity} units`;
      
      if (!window.confirm(confirmMessage)) {
        return;
      }
      
      // Call the backend approve endpoint which handles all database changes
      await requestsAPI.approveRequest(request.id, currentUser.name);
      
      toast.success('Request approved and equipment issued successfully!');
      loadRequests();
    } catch (error) {
      console.error('Failed to approve request:', error);
      
      // Extract detailed error information
      const errorData = error.response?.data;
      
      if (errorData?.details) {
        // Display detailed error message with specific inventory information
        const details = errorData.details;
        
        if (details.message) {
          // Show the detailed message from backend
          toast.error(details.message, {
            duration: 6000,
            style: {
              maxWidth: '500px'
            }
          });
          
          // Also show alert for critical shortage information
          if (details.shortage) {
            alert(
              `⚠️ INSUFFICIENT INVENTORY\n\n` +
              `Equipment: ${details.equipmentName}\n` +
              `Requested Quantity: ${details.requestedQuantity} units\n` +
              `Available Quantity: ${details.availableQuantity} units\n` +
              `Shortage: ${details.shortage} units\n\n` +
              `Please ensure sufficient equipment is available in the used inventory before approving this request.`
            );
          }
        } else {
          toast.error(errorData.error || 'Failed to approve request. Please try again.');
        }
      } else {
        const errorMessage = errorData?.error || 'Failed to approve request. Please try again.';
        toast.error(errorMessage);
      }
    }
  };

  const handleDeny = async (request) => {
    // Check if the current manager is trying to deny their own request
    if (request.requester === currentUser.name) {
      toast.error('You cannot deny your own request!');
      return;
    }
    
    const reason = window.prompt(`Deny request for ${request.studentName || request.requester}?

Enter reason for denial (optional):`);
    
    if (reason === null) {
      // User cancelled
      return;
    }

    try {
      // Call the backend deny endpoint which handles all database changes
      await requestsAPI.denyRequest(request.id, currentUser.name, reason);

      toast.success('Request denied');
      loadRequests();
    } catch (error) {
      console.error('Failed to deny request:', error);
      const errorMessage = error.response?.data?.error || 'Failed to deny request. Please try again.';
      toast.error(errorMessage);
    }
  };

  const filteredRequests = requests.filter(request => {
    const matchesBranch = filterBranch === 'all' || request.branch === filterBranch;
    const matchesSearch = (request.studentName || request.requester || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (request.registrationNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         request.equipmentName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesBranch && matchesSearch;
  });

  const branches = [...new Set(requests.map(req => req.branch))];

  if (!currentUser) return null;

  return (
    <div className="min-h-screen pt-16 bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-7xl mx-auto px-4">
          <h1 className="text-2xl font-bold text-gray-800">Equipment Requests</h1>
          <p className="text-gray-600">Review and manage student equipment requests</p>
        </div>
      </div>

      {/* Filters and Stats */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-white rounded-lg shadow-md p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by student name, reg. number, or equipment..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Branch Filter */}
            <div className="w-full md:w-64">
              <select
                value={filterBranch}
                onChange={(e) => setFilterBranch(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">All Branches</option>
                {branches.map((branch) => (
                  <option key={branch} value={branch}>
                    {branch}
                  </option>
                ))}
              </select>
            </div>

            {/* Stats Badge */}
            <div className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg font-semibold">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002-2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              {filteredRequests.length} Pending
            </div>
          </div>
        </div>

        {/* Requests List */}
        {filteredRequests.length === 0 ? (
          <div className="bg-white rounded-lg shadow-md p-12 text-center">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-gray-500 text-lg">No pending requests</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRequests.map((request) => (
              <div key={request.id} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition">
                <div className="p-6">
                  <div className="flex flex-col lg:flex-row gap-6">
                    {/* Request Info */}
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="text-xl font-bold text-gray-800 mb-1">{request.equipmentName}</h3>
                          <p className="text-sm text-gray-600">{request.sportType} - {EQUIPMENT_TYPE_LABELS[request.equipmentType] || request.category || 'General'}</p>
                        </div>
                        <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-sm font-semibold">
                          Pending
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Requester</p>
                          <p className="font-semibold text-gray-800">{request.studentName || request.requester}</p>
                          {request.registrationNumber && (
                            <p className="text-sm text-gray-600">{request.registrationNumber}</p>
                          )}
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Branch & Quantity</p>
                          <p className="font-semibold text-gray-800">{request.branch}</p>
                          <p className="text-sm text-gray-600">Quantity: {request.quantity}</p>
                        </div>
                      </div>

                      <div className="mb-4">
                        <p className="text-sm text-gray-600 mb-1">Purpose</p>
                        <p className="text-gray-800">{request.purpose}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Requested:</span>
                          <p className="text-gray-800">{formatDate(request.requestTime)}</p>
                        </div>
                        {request.expectedReturnTime && (
                          <div>
                            <span className="text-gray-600">Expected Return:</span>
                            <p className="text-gray-800">{request.expectedReturnTime}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex lg:flex-col gap-3 lg:w-40">
                      {request.requester === currentUser.name ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center p-2 bg-gray-100 rounded-lg">
                          <svg className="w-6 h-6 text-gray-500 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                          <span className="text-sm text-gray-600">Cannot act on own request</span>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => handleApprove(request)}
                            className="flex-1 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Approve
                          </button>
                          <button
                            onClick={() => handleDeny(request)}
                            className="flex-1 bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            Deny
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ManagerRequests;
