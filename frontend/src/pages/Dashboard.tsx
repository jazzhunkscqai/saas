import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Receipt,
  Wallet,
  Building2,
  UserPlus,
  Clock,
  Package,
  Boxes,
  PackageCheck,
  PhoneCall,
  UserCheck,
  UserX,
  Calendar,
  Bell,
  X,
} from 'lucide-react';
import { dashboardAPI, businessAPI, materialsAPI, leadsAPI, studentsAPI } from '@/lib/api';
import { useAuthStore, UserRole } from '@/stores/authStore';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ComponentType<any>;
  color: string;
  trend?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  delay?: number;
}

function StatCard({ title, value, icon: Icon, color, trend, trendDirection = 'up', delay = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="card"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-dark-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-dark-900">{value}</p>
          {trend && (
            <p className={`text-xs mt-1 flex items-center gap-1 ${
              trendDirection === 'up' ? 'text-green-600' : 
              trendDirection === 'down' ? 'text-red-600' : 
              'text-gray-600'
            }`}>
              {trendDirection === 'up' ? (
                <TrendingUp className="w-3 h-3" />
              ) : trendDirection === 'down' ? (
                <TrendingUp className="w-3 h-3 rotate-180" />
              ) : null}
              {trend}
            </p>
          )}
        </div>
        <div className={`p-4 ${color} rounded-xl`}>
          <Icon className="w-7 h-7 text-white" />
        </div>
      </div>
    </motion.div>
  );
}

export default function Dashboard() {
  const { user, token } = useAuthStore();
  const navigate = useNavigate();
  const [showActivitiesModal, setShowActivitiesModal] = useState(false);
  const isMasterAdmin = user?.role === UserRole.MASTER_ADMIN;
  const isLogisticsUser = user?.role === UserRole.LOGISTICS;
  const isCounselor = user?.role === UserRole.COUNSELOR;
  
  console.log('[Dashboard] Rendered with:', { 
    user: user?.email, 
    role: user?.role,
    isMasterAdmin,
    isLogisticsUser,
    isCounselor,
    hasToken: !!token
  });

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching stats...');
      const response = await dashboardAPI.getStats();
      console.log('[Dashboard Query] Stats received:', response.data);
      return response.data;
    },
    enabled: !isMasterAdmin && !isLogisticsUser && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const { data: materialStats, isLoading: materialStatsLoading } = useQuery({
    queryKey: ['material-stats'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching material stats...');
      const response = await materialsAPI.getStats();
      console.log('[Dashboard Query] Material stats received:', response.data);
      return response.data;
    },
    enabled: isLogisticsUser && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const { data: recentMaterials, isLoading: recentMaterialsLoading } = useQuery({
    queryKey: ['recent-materials'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching recent materials...');
      const response = await materialsAPI.getRecent(10);
      console.log('[Dashboard Query] Recent materials received:', response.data);
      return response.data;
    },
    enabled: isLogisticsUser && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery({
    queryKey: ['dashboard-activities'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching activities...');
      const response = await dashboardAPI.getActivities(10);
      console.log('[Dashboard Query] Activities received:', response.data);
      return response.data;
    },
    enabled: !isMasterAdmin && !isLogisticsUser && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const { data: businesses, isLoading: businessesLoading } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching businesses...');
      const response = await businessAPI.getAll();
      console.log('[Dashboard Query] Businesses received:', response.data);
      return response.data;
    },
    enabled: isMasterAdmin && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  // Counselor-specific queries for leads management
  const { data: leadStats, isLoading: leadStatsLoading } = useQuery({
    queryKey: ['lead-stats'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching lead stats...');
      const response = await leadsAPI.getStats();
      console.log('[Dashboard Query] Lead stats received:', response.data);
      return response.data;
    },
    enabled: isCounselor && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const { data: followUpsDue, isLoading: followUpsDueLoading } = useQuery({
    queryKey: ['follow-ups-due'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching follow-ups due...');
      const response = await leadsAPI.getFollowUpsDue();
      console.log('[Dashboard Query] Follow-ups due received:', response.data);
      return response.data;
    },
    enabled: isCounselor && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const { data: todaysWalkIns, isLoading: todaysWalkInsLoading } = useQuery({
    queryKey: ['todays-walkins'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching todays walk-ins...');
      const response = await leadsAPI.getTodaysWalkIns();
      console.log('[Dashboard Query] Todays walk-ins received:', response.data);
      return response.data;
    },
    enabled: isCounselor && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  // Counselor: Students converted but not yet paid
  const { data: unpaidConversions } = useQuery({
    queryKey: ['unpaid-conversions'],
    queryFn: async () => {
      console.log('[Dashboard Query] Fetching unpaid conversions...');
      const response = await studentsAPI.getUnpaidConversions();
      console.log('[Dashboard Query] Unpaid conversions received:', response.data);
      return response.data;
    },
    enabled: isCounselor && !!token,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  if (isLoading || businessesLoading || materialStatsLoading || (isCounselor && leadStatsLoading)) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Master Admin Dashboard - Platform Level
  if (isMasterAdmin) {
    const totalBusinesses = businesses?.length || 0;
    const activeBusinesses = businesses?.filter((b: any) => b.isActive).length || 0;
    const totalBranches = businesses?.reduce((acc: number, b: any) => acc + (b.branches?.length || 0), 0) || 0;

    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-dark-900">Platform Dashboard</h1>
          <p className="text-dark-600 mt-1">
            SaaS Platform Overview - Your Coaching Institute Clients
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <StatCard
            title="Total Coaching Institutes"
            value={totalBusinesses}
            icon={Building2}
            color="bg-primary-500"
            delay={0.1}
          />
          <StatCard
            title="Active Clients"
            value={activeBusinesses}
            icon={TrendingUp}
            color="bg-green-500"
            delay={0.2}
          />
          <StatCard
            title="Total Branches"
            value={totalBranches}
            icon={Building2}
            color="bg-blue-500"
            delay={0.3}
          />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="card"
        >
          <h2 className="text-lg font-semibold text-dark-900 mb-4">
            Recent Coaching Institutes
          </h2>
          <div className="space-y-3">
            {businesses?.slice(0, 5).map((business: any, index: number) => (
              <motion.div
                key={business.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + index * 0.1 }}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-medium text-dark-900">{business.name}</p>
                    <p className="text-sm text-dark-600">
                      {business.branches?.length || 0} branches
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 text-xs font-medium rounded-full ${
                    business.isActive
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-200 text-gray-800'
                  }`}
                >
                  {business.isActive ? 'Active' : 'Inactive'}
                </span>
              </motion.div>
            ))}
            {totalBusinesses === 0 && (
              <p className="text-center text-dark-600 py-8">
                No coaching institutes onboarded yet. Start selling your SaaS!
              </p>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  // Logistics Dashboard - Material focused
  if (isLogisticsUser) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-dark-900">Logistics Dashboard</h1>
          <p className="text-dark-600 mt-1">
            Material issuance and inventory overview
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Issues"
            value={materialStats?.totalIssues || 0}
            icon={Package}
            color="bg-primary-500"
            delay={0}
          />
          <StatCard
            title="Total Quantity Issued"
            value={materialStats?.totalQuantity || 0}
            icon={Boxes}
            color="bg-blue-500"
            delay={0.1}
          />
          <StatCard
            title="Today's Issues"
            value={materialStats?.todayIssues || 0}
            icon={PackageCheck}
            color="bg-green-500"
            delay={0.2}
          />
          <StatCard
            title="Monthly Issues"
            value={materialStats?.monthlyIssues || 0}
            icon={TrendingUp}
            color="bg-purple-500"
            delay={0.3}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.4 }}
            className="card"
          >
            <h3 className="text-lg font-semibold text-dark-900 mb-4">
              Recent Material Issues
            </h3>
            <div className="space-y-3">
              {recentMaterialsLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                </div>
              ) : recentMaterials && recentMaterials.length > 0 ? (
                recentMaterials.map((issue: any) => (
                  <div
                    key={issue.id}
                    className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="w-8 h-8 rounded-full flex items-center justify-center bg-primary-100">
                      <Package className="w-4 h-4 text-primary-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-dark-900 truncate">
                        {issue.materialName} x{issue.quantity}
                      </p>
                      <p className="text-xs text-dark-600 truncate">
                        {issue.student?.name || 'Unknown'} • {issue.issueNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-dark-500">
                      <Clock className="w-3 h-3" />
                      {formatTimeAgo(issue.createdAt)}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-dark-600 py-4">No recent issues</p>
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.5 }}
            className="card"
          >
            <h3 className="text-lg font-semibold text-dark-900 mb-4">
              Top Materials
            </h3>
            <div className="space-y-3">
              {materialStats?.topMaterials?.length > 0 ? (
                materialStats.topMaterials.map((material: any, index: number) => (
                  <div
                    key={material.name}
                    className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="w-8 h-8 rounded-full flex items-center justify-center bg-blue-100">
                      <span className="text-sm font-bold text-blue-600">{index + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-dark-900">{material.name}</p>
                      <p className="text-xs text-dark-600">
                        {material.issuecount} issues
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-dark-900">{material.quantity}</p>
                      <p className="text-xs text-dark-600">units</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-dark-600 py-4">No material data</p>
              )}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.6 }}
          className="card mt-6"
        >
          <h3 className="text-lg font-semibold text-dark-900 mb-4">
            Quick Actions
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button 
              onClick={() => navigate('/materials?action=issue')}
              className="p-4 bg-primary-50 hover:bg-primary-100 rounded-lg text-left transition-colors"
            >
              <Package className="w-6 h-6 text-primary-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Issue Material</p>
            </button>
            <button 
              onClick={() => navigate('/materials')}
              className="p-4 bg-blue-50 hover:bg-blue-100 rounded-lg text-left transition-colors"
            >
              <Boxes className="w-6 h-6 text-blue-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">View All Issues</p>
            </button>
            <button 
              onClick={() => navigate('/students')}
              className="p-4 bg-green-50 hover:bg-green-100 rounded-lg text-left transition-colors"
            >
              <Users className="w-6 h-6 text-green-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Students</p>
            </button>
            <button 
              onClick={() => navigate('/approvals')}
              className="p-4 bg-purple-50 hover:bg-purple-100 rounded-lg text-left transition-colors"
            >
              <AlertCircle className="w-6 h-6 text-purple-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Approvals</p>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Counselor Dashboard - Leads & Walk-ins Focused
  if (isCounselor) {
    const overdueFollowUps = followUpsDue?.filter((lead: any) => {
      const followUpDate = new Date(lead.nextFollowUpDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return followUpDate < today;
    }) || [];

    const todayFollowUps = followUpsDue?.filter((lead: any) => {
      const followUpDate = new Date(lead.nextFollowUpDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      followUpDate.setHours(0, 0, 0, 0);
      return followUpDate.getTime() === today.getTime();
    }) || [];

    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-dark-900">Counselor Dashboard</h1>
          <p className="text-dark-600 mt-1">Manage your leads, walk-ins and follow-ups</p>
        </div>

        {/* Follow-ups Alert */}
        {(overdueFollowUps.length > 0 || todayFollowUps.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-xl mb-6 ${
              overdueFollowUps.length > 0 
                ? 'bg-red-50 border border-red-200' 
                : 'bg-amber-50 border border-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <Bell className={`w-6 h-6 ${overdueFollowUps.length > 0 ? 'text-red-600' : 'text-amber-600'}`} />
              <div className="flex-1">
                <h3 className={`font-semibold ${overdueFollowUps.length > 0 ? 'text-red-800' : 'text-amber-800'}`}>
                  {overdueFollowUps.length > 0 
                    ? `${overdueFollowUps.length} Overdue Follow-ups!` 
                    : `${todayFollowUps.length} Follow-ups Due Today`}
                </h3>
                <p className={`text-sm ${overdueFollowUps.length > 0 ? 'text-red-600' : 'text-amber-600'}`}>
                  {overdueFollowUps.length > 0 
                    ? 'You have pending follow-ups that need immediate attention' 
                    : 'Make sure to complete your scheduled follow-ups today'}
                </p>
              </div>
              <button
                onClick={() => navigate('/leads?filter=follow_up')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  overdueFollowUps.length > 0 
                    ? 'bg-red-600 text-white hover:bg-red-700' 
                    : 'bg-amber-600 text-white hover:bg-amber-700'
                }`}
              >
                View All
              </button>
            </div>
          </motion.div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            title="Total Leads"
            value={leadStats?.totalLeads || 0}
            icon={Users}
            color="bg-primary-500"
            delay={0}
          />
          <StatCard
            title="New Leads"
            value={leadStats?.newLeads || 0}
            icon={UserPlus}
            color="bg-blue-500"
            delay={0.1}
          />
          <StatCard
            title="Follow-up Required"
            value={leadStats?.followUpLeads || 0}
            icon={PhoneCall}
            color="bg-amber-500"
            delay={0.2}
          />
          <StatCard
            title="Converted"
            value={leadStats?.convertedLeads || 0}
            icon={UserCheck}
            color="bg-green-500"
            delay={0.3}
          />
          <StatCard
            title="Dropped"
            value={leadStats?.droppedLeads || 0}
            icon={UserX}
            color="bg-red-500"
            delay={0.4}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {/* Today's Walk-ins */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.5 }}
            className="card"
          >
            <h3 className="text-lg font-semibold text-dark-900 mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary-600" />
              Today's Walk-ins ({todaysWalkIns?.length || 0})
            </h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {todaysWalkInsLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                </div>
              ) : todaysWalkIns && todaysWalkIns.length > 0 ? (
                todaysWalkIns.map((lead: any) => (
                  <div
                    key={lead.id}
                    className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer"
                    onClick={() => navigate(`/leads?id=${lead.id}`)}
                  >
                    <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-sm font-semibold text-primary-600">
                        {lead.name?.charAt(0).toUpperCase() || 'L'}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-dark-900 truncate">{lead.name}</p>
                      <p className="text-xs text-dark-600">{lead.phone}</p>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        lead.status === 'new' ? 'bg-blue-100 text-blue-700' :
                        lead.status === 'follow_up' ? 'bg-amber-100 text-amber-700' :
                        lead.status === 'converted' ? 'bg-green-100 text-green-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {lead.status?.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-dark-600">
                  <UserPlus className="w-10 h-10 mx-auto mb-2 text-gray-400" />
                  <p>No walk-ins today</p>
                  <button
                    onClick={() => navigate('/leads?action=add')}
                    className="mt-2 text-sm text-primary-600 hover:text-primary-700"
                  >
                    Add your first walk-in
                  </button>
                </div>
              )}
            </div>
          </motion.div>

          {/* Follow-ups Due */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.6 }}
            className="card"
          >
            <h3 className="text-lg font-semibold text-dark-900 mb-4 flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-600" />
              Follow-ups Due ({followUpsDue?.length || 0})
            </h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {followUpsDueLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                </div>
              ) : followUpsDue && followUpsDue.length > 0 ? (
                followUpsDue.map((lead: any) => {
                  const followUpDate = new Date(lead.nextFollowUpDate);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const isOverdue = followUpDate < today;
                  const isToday = followUpDate.toDateString() === new Date().toDateString();

                  return (
                    <div
                      key={lead.id}
                      className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer ${
                        isOverdue ? 'bg-red-50 hover:bg-red-100' : 
                        isToday ? 'bg-amber-50 hover:bg-amber-100' : 
                        'bg-gray-50 hover:bg-gray-100'
                      }`}
                      onClick={() => navigate(`/leads?id=${lead.id}`)}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        isOverdue ? 'bg-red-100' : isToday ? 'bg-amber-100' : 'bg-primary-100'
                      }`}>
                        <PhoneCall className={`w-4 h-4 ${
                          isOverdue ? 'text-red-600' : isToday ? 'text-amber-600' : 'text-primary-600'
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-dark-900 truncate">{lead.name}</p>
                        <p className="text-xs text-dark-600">{lead.phone}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-xs font-medium ${
                          isOverdue ? 'text-red-600' : isToday ? 'text-amber-600' : 'text-dark-600'
                        }`}>
                          {isOverdue ? 'Overdue' : isToday ? 'Today' : followUpDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </span>
                        {lead.nextFollowUpTime && (
                          <p className="text-xs text-dark-500">{lead.nextFollowUpTime}</p>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-dark-600">
                  <Calendar className="w-10 h-10 mx-auto mb-2 text-gray-400" />
                  <p>No pending follow-ups</p>
                  <p className="text-sm mt-1">Great job staying on top of things!</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* Unpaid Conversions Alert */}
        {unpaidConversions && unpaidConversions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.65 }}
            className="mt-6"
          >
            <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl">
              <div className="flex items-center gap-3 mb-3">
                <DollarSign className="w-6 h-6 text-orange-600" />
                <div className="flex-1">
                  <h3 className="font-semibold text-orange-800">
                    {unpaidConversions.length} Converted but Not Yet Paid
                  </h3>
                  <p className="text-sm text-orange-600">
                    These students were approved but haven't made any payment yet
                  </p>
                </div>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {unpaidConversions.map((student: any) => {
                  const daysAgo = Math.floor((new Date().getTime() - new Date(student.createdAt).getTime()) / (1000 * 60 * 60 * 24));
                  const isOverdue = daysAgo >= 2;
                  
                  return (
                    <div
                      key={student.id}
                      className={`flex items-center gap-3 p-3 rounded-lg ${
                        isOverdue ? 'bg-red-50 border border-red-200' : 'bg-white'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        isOverdue ? 'bg-red-100' : 'bg-orange-100'
                      }`}>
                        <span className={`text-sm font-semibold ${isOverdue ? 'text-red-600' : 'text-orange-600'}`}>
                          {student.name?.charAt(0).toUpperCase() || 'S'}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-dark-900 truncate">{student.name}</p>
                        <p className="text-xs text-dark-600">
                          {student.course} • Fee: ₹{Number(student.totalFee || 0).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                          isOverdue ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
                        }`}>
                          {isOverdue ? `${daysAgo}d - Will revert` : `${daysAgo}d - Not Paid`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.7 }}
          className="card mt-6"
        >
          <h3 className="text-lg font-semibold text-dark-900 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button 
              onClick={() => navigate('/leads?action=add')}
              className="p-4 bg-primary-50 hover:bg-primary-100 rounded-lg text-left transition-colors"
            >
              <UserPlus className="w-6 h-6 text-primary-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Add Walk-in</p>
            </button>
            <button 
              onClick={() => navigate('/leads')}
              className="p-4 bg-blue-50 hover:bg-blue-100 rounded-lg text-left transition-colors"
            >
              <Users className="w-6 h-6 text-blue-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">View All Leads</p>
            </button>
            <button 
              onClick={() => navigate('/leads?filter=follow_up')}
              className="p-4 bg-amber-50 hover:bg-amber-100 rounded-lg text-left transition-colors"
            >
              <PhoneCall className="w-6 h-6 text-amber-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Follow-ups</p>
            </button>
            <button 
              onClick={() => navigate('/leads?filter=new')}
              className="p-4 bg-green-50 hover:bg-green-100 rounded-lg text-left transition-colors"
            >
              <UserCheck className="w-6 h-6 text-green-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">New Leads</p>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Regular roles dashboard - Business/Branch Level
  const isAccountsUser = user?.role === UserRole.ACCOUNTS;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-dark-900">Dashboard</h1>
        <p className="text-dark-600 mt-1">
          {isAccountsUser ? "Today's Activity Overview" : "Welcome back! Here's what's happening today."}
        </p>
      </div>

      {isAccountsUser ? (
        // ACCOUNTS role - Only show today's data
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <StatCard
            title="Today's Income"
            value={formatCurrency(stats?.todayCollection || 0)}
            icon={DollarSign}
            color="bg-green-500"
            delay={0}
          />
          <StatCard
            title="Today's Expenses"
            value={formatCurrency(stats?.todayExpenses || 0)}
            icon={Receipt}
            color="bg-red-500"
            delay={0.1}
          />
        </div>
      ) : (
        // Other roles - Show all data
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <StatCard
            title="Total Students"
            value={stats?.totalStudents || 0}
            icon={Users}
            color="bg-primary-500"
            delay={0}
          />
          <StatCard
            title="Today's Collection"
            value={formatCurrency(stats?.todayCollection || 0)}
            icon={DollarSign}
            color="bg-green-500"
            delay={0.1}
          />
          <StatCard
            title="Monthly Revenue"
            value={formatCurrency(stats?.monthlyRevenue || 0)}
            icon={TrendingUp}
            color="bg-blue-500"
            trend={(() => {
              const current = stats?.monthlyRevenue || 0;
              const last = stats?.lastMonthRevenue || 0;
              if (last === 0) return current > 0 ? 'New this month' : undefined;
              const change = ((current - last) / last) * 100;
              const sign = change >= 0 ? '+' : '';
              return `${sign}${change.toFixed(1)}% from last month`;
            })()}
            trendDirection={(() => {
              const current = stats?.monthlyRevenue || 0;
              const last = stats?.lastMonthRevenue || 0;
              if (last === 0) return current > 0 ? 'up' : 'neutral';
              return current >= last ? 'up' : 'down';
            })()}
            delay={0.2}
          />
          <StatCard
            title="Pending Dues"
            value={formatCurrency(stats?.pendingDues || 0)}
            icon={AlertCircle}
            color="bg-amber-500"
            delay={0.3}
          />
          <StatCard
            title="Monthly Expenses"
            value={formatCurrency(stats?.monthlyExpenses || 0)}
            icon={Receipt}
            color="bg-red-500"
            delay={0.4}
          />
          <StatCard
            title="Net Profit"
            value={formatCurrency(stats?.netProfit || 0)}
            icon={Wallet}
            color="bg-purple-500"
            delay={0.5}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.6 }}
          className="card"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-dark-900">
              Recent Activities
            </h3>
            {activities && activities.length > 3 && (
              <button
                onClick={() => setShowActivitiesModal(true)}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                View All ({activities.length})
              </button>
            )}
          </div>
          <div className="space-y-3">
            {activitiesLoading ? (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
              </div>
            ) : activities && activities.length > 0 ? (
              activities.slice(0, 3).map((activity: any) => (
                <div
                  key={activity.id}
                  className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    activity.type === 'student' 
                      ? 'bg-primary-100' 
                      : activity.type === 'payment' 
                      ? 'bg-green-100' 
                      : 'bg-red-100'
                  }`}>
                    {activity.type === 'student' ? (
                      <UserPlus className="w-4 h-4 text-primary-600" />
                    ) : activity.type === 'payment' ? (
                      <DollarSign className="w-4 h-4 text-green-600" />
                    ) : (
                      <Receipt className="w-4 h-4 text-red-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-dark-900 truncate">{activity.title}</p>
                    <p className="text-xs text-dark-600 truncate">{activity.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-dark-500">
                    <Clock className="w-3 h-3" />
                    {formatTimeAgo(activity.timestamp)}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-dark-600 py-4">No recent activities</p>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.7 }}
          className="card"
        >
          <h3 className="text-lg font-semibold text-dark-900 mb-4">
            Quick Actions
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <button 
              onClick={() => navigate('/students?action=add')}
              className="p-4 bg-primary-50 hover:bg-primary-100 rounded-lg text-left transition-colors"
            >
              <Users className="w-6 h-6 text-primary-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Add Student</p>
            </button>
            <button 
              onClick={() => navigate('/fees?action=payment')}
              className="p-4 bg-green-50 hover:bg-green-100 rounded-lg text-left transition-colors"
            >
              <DollarSign className="w-6 h-6 text-green-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Record Payment</p>
            </button>
            <button 
              onClick={() => navigate('/expenses?action=add')}
              className="p-4 bg-blue-50 hover:bg-blue-100 rounded-lg text-left transition-colors"
            >
              <Receipt className="w-6 h-6 text-blue-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">Add Expense</p>
            </button>
            <button 
              onClick={() => navigate('/approvals')}
              className="p-4 bg-purple-50 hover:bg-purple-100 rounded-lg text-left transition-colors"
            >
              <AlertCircle className="w-6 h-6 text-purple-600 mb-2" />
              <p className="text-sm font-semibold text-dark-900">View Approvals</p>
            </button>
          </div>
        </motion.div>
      </div>

      {/* Activities Modal */}
      <AnimatePresence>
        {showActivitiesModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setShowActivitiesModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-lg font-semibold text-dark-900">All Activities</h3>
                <button
                  onClick={() => setShowActivitiesModal(false)}
                  className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-dark-600" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[calc(80vh-60px)]">
                <div className="space-y-3">
                  {activities?.map((activity: any) => (
                    <div
                      key={activity.id}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        activity.type === 'student' 
                          ? 'bg-primary-100' 
                          : activity.type === 'payment' 
                          ? 'bg-green-100' 
                          : 'bg-red-100'
                      }`}>
                        {activity.type === 'student' ? (
                          <UserPlus className="w-4 h-4 text-primary-600" />
                        ) : activity.type === 'payment' ? (
                          <DollarSign className="w-4 h-4 text-green-600" />
                        ) : (
                          <Receipt className="w-4 h-4 text-red-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-dark-900 truncate">{activity.title}</p>
                        <p className="text-xs text-dark-600 truncate">{activity.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-dark-500">
                        <Clock className="w-3 h-3" />
                        {formatTimeAgo(activity.timestamp)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function formatTimeAgo(timestamp: string): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
