import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCurrentUser, hasRole } from '../utils/auth';
import { inventoryAPI, issuedAPI, logsAPI, requestsAPI, damagedAPI } from '../utils/api';

const ManagerDashboard = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [stats, setStats] = useState({
    totalEquipments: 0,
    currentlyIssued: 0,
    overdueCount: 0,
    logsCount: 0,
    pendingRequests: 0,
    mainInventoryCount: 0,
    usedInventoryCount: 0,
    damagedCount: 0,
  });

  useEffect(() => {
    // Check authentication and role
    const user = getCurrentUser();
    if (!user || !hasRole('manager')) {
      toast.error('Unauthorized access!');
      navigate('/login');
      return;
    }
    setCurrentUser(user);
    loadStats();
  }, [navigate]);

  const loadStats = async () => {
    try {
      // Fetch all data from backend APIs
      const [equipmentsRes, usedEquipmentsRes, damagedRes, issuedRes, logsRes, requestsRes] = await Promise.all([
        inventoryAPI.getAllEquipments(),
        inventoryAPI.getUsedEquipments(),
        damagedAPI.getAllDamaged(),
        issuedAPI.getAllIssued(),
        logsAPI.getAllLogs(),
        requestsAPI.getAllRequests()
      ]);

      // Handle both old format (array) and new format (object with data)
      const equipments = Array.isArray(equipmentsRes.data) 
        ? equipmentsRes.data 
        : (equipmentsRes.data?.data || []);
      
      const usedEquipments = Array.isArray(usedEquipmentsRes.data) 
        ? usedEquipmentsRes.data 
        : (usedEquipmentsRes.data?.data || []);
      
      const damagedEquipments = Array.isArray(damagedRes.data) 
        ? damagedRes.data 
        : (damagedRes.data?.data || []);
      
      const issued = Array.isArray(issuedRes.data) 
        ? issuedRes.data 
        : (issuedRes.data?.data || []);
      
      const logs = Array.isArray(logsRes.data) 
        ? logsRes.data 
        : (logsRes.data?.data || []);
      
      const requests = Array.isArray(requestsRes.data) 
        ? requestsRes.data 
        : (requestsRes.data?.data || []);
      
      const pendingRequests = requests.filter(req => req.status === 'pending').length;
      
      // Filter currently issued items (not returned)
      const notReturnedItems = issued.filter(item => item.status !== 'returned');
      
      // Calculate overdue count
      const now = new Date();
      const overdueItems = notReturnedItems.filter(item => {
        if (!item.expectedReturnTime) return false;
        
        // Handle both ISO date format and HH:MM time format
        if (item.expectedReturnTime.includes('T') || item.expectedReturnTime.includes('-')) {
          // ISO date format
          return new Date(item.expectedReturnTime) < now;
        } else {
          // HH:MM time format - check against issue date
          const issuedDate = new Date(item.issuedDate || item.issueTime);
          if (isNaN(issuedDate.getTime())) return false;
          
          const [hours, minutes] = item.expectedReturnTime.split(':');
          const parsedHours = parseInt(hours);
          const parsedMinutes = parseInt(minutes);
          if (isNaN(parsedHours) || isNaN(parsedMinutes)) return false;
          
          const expectedReturn = new Date(issuedDate);
          expectedReturn.setHours(parsedHours, parsedMinutes, 0, 0);
          
          return now > expectedReturn;
        }
      });
      
      setStats({
        totalEquipments: equipments.length,
        currentlyIssued: notReturnedItems.length,
        overdueCount: overdueItems.length,
        logsCount: logs.length,
        pendingRequests: pendingRequests,
        mainInventoryCount: equipments.length,
        usedInventoryCount: usedEquipments.length,
        damagedCount: damagedEquipments.length,
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
      toast.error('Failed to load dashboard statistics. Please try again.');
    }
  };

  if (!currentUser) return null;

  const renderStatCard = (card, index) => (
    <Link
      key={index}
      to={card.link}
      className="group relative bg-white rounded-2xl shadow-xl hover:shadow-2xl transition-all transform hover:-translate-y-2 overflow-hidden"
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-0 group-hover:opacity-10 transition-opacity`}></div>
      <div className="relative p-6">
        <div className="flex items-center justify-between mb-4">
          <div className={`p-3 rounded-xl bg-gradient-to-br ${card.gradient} text-white`}>
            {card.icon}
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold text-gray-800">
              {card.value}
            </div>
          </div>
        </div>
        <h3 className="text-lg font-semibold text-gray-800 mb-1">
          {card.title}
        </h3>
        <p className="text-sm text-gray-600">
          {card.subtext}
        </p>
      </div>
    </Link>
  );

  const renderActionCard = (card, index) => (
    <Link
      key={index}
      to={card.link}
      className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-all duration-200 ease-in-out transform hover:-translate-y-1 flex flex-col items-center text-center group"
    >
      <div className={`p-3 rounded-full mb-4 group-hover:${card.hoverColor} transition-colors duration-200 ${card.bgColor}`}>
        {card.icon}
      </div>
      <h3 className="font-bold text-lg text-gray-800 mb-2">{card.title}</h3>
      <p className="text-sm text-gray-600">{card.description}</p>
    </Link>
  );

  const statsCards = [
    {
      title: 'Pending Requests',
      value: stats.pendingRequests,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      subtext: 'Awaiting approval',
      gradient: 'from-yellow-500 to-yellow-700',
      link: '/manager-requests'
    },
    {
      title: 'Total Equipments',
      value: stats.totalEquipments,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
      subtext: 'Items in inventory',
      gradient: 'from-red-500 to-red-600',
      link: '/equipments'
    },
    {
      title: 'Currently Issued',
      value: stats.currentlyIssued,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      ),
      subtext: 'Items in use',
      gradient: 'from-orange-500 to-orange-700',
      link: '/issued'
    },
    {
      title: 'Overdue Items',
      value: stats.overdueCount,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      subtext: 'Past return time',
      gradient: 'from-red-500 to-red-700',
      link: '/overdue'
    },
    {
      title: 'Total Transactions',
      value: stats.logsCount,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 002 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
      subtext: 'Complete history',
      gradient: 'from-purple-500 to-purple-700',
      link: '/logs'
    }
  ];

  const actionCards = [
    {
      title: 'Review Requests',
      link: '/manager-requests',
      icon: (
        <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      bgColor: 'bg-amber-100',
      hoverColor: 'bg-amber-200',
      description: 'Approve/deny equipment requests'
    },
    {
      title: 'Manage Equipments',
      link: '/equipments',
      icon: (
        <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
      bgColor: 'bg-blue-100',
      hoverColor: 'bg-blue-200',
      description: 'Add, edit, view inventory'
    },
    {
      title: 'View Issued',
      link: '/issued',
      icon: (
        <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      ),
      bgColor: 'bg-orange-100',
      hoverColor: 'bg-orange-200',
      description: 'Track issued items'
    },
    {
      title: 'Overdue Items',
      link: '/overdue',
      icon: (
        <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      bgColor: 'bg-red-100',
      hoverColor: 'bg-red-200',
      description: 'Manage overdue returns'
    },
    {
      title: 'Damaged Equipment',
      link: '/damaged-equipment',
      icon: (
        <svg className="w-8 h-8 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
      bgColor: 'bg-amber-100',
      hoverColor: 'bg-amber-200',
      description: 'View damaged inventory'
    },
    {
      title: 'View Logs',
      link: '/logs',
      icon: (
        <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 002 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
      bgColor: 'bg-purple-100',
      hoverColor: 'bg-purple-200',
      description: 'Complete transaction history'
    },
    {
      title: 'Procurement List',
      link: '/procurement-list',
      icon: (
        <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      ),
      bgColor: 'bg-green-100',
      hoverColor: 'bg-green-200',
      description: 'Add new equipment to inventory'
    }
  ];

  return (
    <div className="min-h-screen pt-16 bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Manager Dashboard</h1>
              <p className="text-gray-600">Welcome back, {currentUser.name}</p>
            </div>
            <button
              onClick={loadStats}
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-4 mt-6 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
          {statsCards.map(renderStatCard)}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {actionCards.map(renderActionCard)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManagerDashboard;
