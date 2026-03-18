import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Plus,
  Search,
  Phone,
  Mail,
  Calendar,
  MessageSquare,
  UserPlus,
  Filter,
  ChevronDown,
  ChevronUp,
  Bell,
  Clock,
} from 'lucide-react';
import { leadsAPI, branchesAPI, studentsAPI, approvalsAPI } from '@/lib/api';
import { notificationsAPI } from '../lib/api';
import { useAuthStore, UserRole } from '@/stores/authStore';
import { hasPermission } from '@/lib/permissions';

enum LeadStatus {
  NEW = 'new',
  FOLLOW_UP = 'follow_up',
  PENDING_CONVERSION = 'pending_conversion',
  CONVERTED = 'converted',
  DROPPED = 'dropped',
  HOT = 'hot',
  ON_HOLD = 'on_hold',
}

enum LeadSource {
  WALK_IN = 'walk_in',
  PHONE_CALL = 'phone_call',
  REFERRAL = 'referral',
  WEBSITE = 'website',
  SOCIAL_MEDIA = 'social_media',
  ADVERTISEMENT = 'advertisement',
  OTHER = 'other',
}

const statusColors = {
  [LeadStatus.NEW]: 'bg-blue-100 text-blue-800',
  [LeadStatus.FOLLOW_UP]: 'bg-yellow-100 text-yellow-800',
  [LeadStatus.PENDING_CONVERSION]: 'bg-orange-100 text-orange-800',
  [LeadStatus.CONVERTED]: 'bg-green-100 text-green-800',
  [LeadStatus.DROPPED]: 'bg-red-100 text-red-800',
  [LeadStatus.HOT]: 'bg-red-100 text-red-800 ring-2 ring-red-500',
  [LeadStatus.ON_HOLD]: 'bg-gray-100 text-gray-800',
};

const statusLabels = {
  [LeadStatus.NEW]: 'New',
  [LeadStatus.FOLLOW_UP]: 'Follow Up',
  [LeadStatus.PENDING_CONVERSION]: 'Pending Approval',
  [LeadStatus.CONVERTED]: 'Converted',
  [LeadStatus.DROPPED]: 'Dropped',
  [LeadStatus.HOT]: '🔥 Hot Lead (Fee Not Paid)',
  [LeadStatus.ON_HOLD]: 'On Hold',
};

const sourceLabels = {
  [LeadSource.WALK_IN]: 'Walk-in',
  [LeadSource.PHONE_CALL]: 'Phone Call',
  [LeadSource.REFERRAL]: 'Referral',
  [LeadSource.WEBSITE]: 'Website',
  [LeadSource.SOCIAL_MEDIA]: 'Social Media',
  [LeadSource.ADVERTISEMENT]: 'Advertisement',
  [LeadSource.OTHER]: 'Other',
};

export default function Leads() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [expandedLead, setExpandedLead] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [convertingLead, setConvertingLead] = useState<any>(null);

  const canConvert = hasPermission(user?.role as UserRole, 'canConvertLead');

  // Fetch leads
  const { data: leads = [], isLoading } = useQuery({
    queryKey: ['leads', statusFilter],
    queryFn: async () => {
      const response = await leadsAPI.getAll(statusFilter || undefined);
      return response.data;
    },
  });

  // Fetch stats
  const { data: stats } = useQuery({
    queryKey: ['lead-stats'],
    queryFn: async () => {
      const response = await leadsAPI.getStats();
      return response.data;
    },
  });

  // Fetch follow-ups due
  const { data: followUpsDue = [] } = useQuery({
    queryKey: ['follow-ups-due'],
    queryFn: async () => {
      const response = await leadsAPI.getFollowUpsDue();
      return response.data;
    },
  });

  // Fetch branches for Super Admin
  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const response = await branchesAPI.getAll();
      return response.data;
    },
    enabled: user?.role === UserRole.SUPER_ADMIN,
  });

  // Create lead mutation
  const createLeadMutation = useMutation({
    mutationFn: async (data: any) => {
      // Convert empty string date fields to null to avoid backend errors
      const cleanData = {
        ...data,
        dob: data.dob === '' ? null : data.dob,
        nextFollowUpDate: data.nextFollowUpDate === '' ? null : data.nextFollowUpDate,
        nextFollowUpTime: data.nextFollowUpTime === '' ? null : data.nextFollowUpTime,
        source: !data.source || data.source === '' ? 'walk_in' : data.source, // fallback to 'walk_in' if not set
      };
      const res = await leadsAPI.create(cleanData);
      // If followUpPending, send notification
      if (cleanData.followUpPending) {
        try {
          await notificationsAPI.create({
            type: 'lead_followup_pending',
            leadId: res.data?.id,
            message: `Follow-up pending for new lead: ${cleanData.name || 'Unknown'}`,
          });
          // Animation trigger: set a flag in localStorage for notification bell
          localStorage.setItem('newNotification', 'true');
        } catch (err) {
          // Optionally log or handle notification error
        }
      }
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-stats'] });
      setShowAddModal(false);
    },
  });

  // Add follow-up mutation
  const addFollowUpMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => leadsAPI.addFollowUp(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-stats'] });
      queryClient.invalidateQueries({ queryKey: ['follow-ups-due'] });
      setShowFollowUpModal(false);
      setSelectedLead(null);
    },
  });

  // Filter leads by search
  const filteredLeads = leads.filter((lead: any) => {
    if (!searchQuery) return true;
    const search = searchQuery.toLowerCase();
    return (
      lead.name?.toLowerCase().includes(search) ||
      lead.phone?.includes(search) ||
      lead.email?.toLowerCase().includes(search) ||
      lead.interestedCourse?.toLowerCase().includes(search)
    );
  });

  const formatDate = (date: string) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString();
  };

  const isOverdue = (date: string) => {
    if (!date) return false;
    return new Date(date) < new Date(new Date().setHours(0, 0, 0, 0));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Leads Management</h1>
          <p className="text-gray-500">Manage walk-ins and follow-ups</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add New Lead
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">Total Leads</p>
          <p className="text-2xl font-bold text-dark-900">{stats?.totalLeads || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">Today's Walk-ins</p>
          <p className="text-2xl font-bold text-blue-600">{stats?.todaysWalkIns || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">New</p>
          <p className="text-2xl font-bold text-blue-600">{stats?.newLeads || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">Follow-ups</p>
          <p className="text-2xl font-bold text-yellow-600">{stats?.followUpLeads || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-lg shadow p-4 border-l-4 border-red-500"
        >
          <p className="text-sm text-gray-500">Follow-ups Due</p>
          <p className="text-2xl font-bold text-red-600">{stats?.followUpsDue || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">Pending Approval</p>
          <p className="text-2xl font-bold text-orange-600">{stats?.pendingConversion || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">Converted</p>
          <p className="text-2xl font-bold text-green-600">{stats?.convertedLeads || 0}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="bg-white rounded-lg shadow p-4"
        >
          <p className="text-sm text-gray-500">Conversion Rate</p>
          <p className="text-2xl font-bold text-primary-600">{stats?.conversionRate || 0}%</p>
        </motion.div>
      </div>

      {/* Follow-ups Due Alert */}
      {followUpsDue.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50 border border-amber-200 rounded-lg p-4"
        >
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-amber-800">Follow-ups Due Today/Overdue ({followUpsDue.length})</h3>
          </div>
          <div className="space-y-2">
            {followUpsDue.slice(0, 5).map((lead: any) => (
              <div
                key={lead.id}
                className="flex items-center justify-between bg-white rounded-lg p-3 border border-amber-100"
              >
                <div>
                  <p className="font-medium text-dark-900">{lead.name}</p>
                  <p className="text-sm text-gray-500">{lead.phone} • {lead.interestedCourse || 'No course specified'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-sm ${isOverdue(lead.nextFollowUpDate) ? 'text-red-600 font-medium' : 'text-amber-600'}`}>
                    {isOverdue(lead.nextFollowUpDate) ? 'Overdue' : 'Due Today'}
                  </span>
                  <button
                    onClick={() => {
                      setSelectedLead(lead);
                      setShowFollowUpModal(true);
                    }}
                    className="px-3 py-1 bg-amber-600 text-white text-sm rounded hover:bg-amber-700"
                  >
                    Add Follow-up
                  </button>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, phone, email, or course..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          >
            <option value="">All Status</option>
            <option value="hot">🔥 Hot Leads</option>
            <option value="new">New</option>
            <option value="follow_up">Follow Up</option>
            <option value="pending_conversion">Pending Approval</option>
            <option value="converted">Converted</option>
            <option value="on_hold">On Hold</option>
            <option value="dropped">Dropped</option>
          </select>
        </div>
      </div>

      {/* Leads List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No leads found</h3>
          <p className="text-gray-500">Add your first lead to get started</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredLeads.map((lead: any) => (
            <motion.div
              key={lead.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-lg shadow overflow-hidden"
            >
              {/* Lead Header */}
              <div
                className="p-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedLead(expandedLead === lead.id ? null : lead.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                      <span className="text-lg font-semibold text-primary-600">
                        {lead.name?.charAt(0)?.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-dark-900">{lead.name}</h3>
                        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusColors[lead.status as LeadStatus]}`}>
                          {statusLabels[lead.status as LeadStatus]}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                        <span className="flex items-center gap-1">
                          <Phone className="w-4 h-4" />
                          {lead.phone}
                        </span>
                        {lead.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-4 h-4" />
                            {lead.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm text-gray-500">
                        {lead.interestedCourse || 'No course'} • {lead.class || 'N/A'}
                      </p>
                      {lead.nextFollowUpDate && lead.status !== LeadStatus.CONVERTED && lead.status !== LeadStatus.DROPPED && (
                        <p className={`text-sm flex items-center gap-1 justify-end ${isOverdue(lead.nextFollowUpDate) ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                          <Calendar className="w-4 h-4" />
                          Follow-up: {formatDate(lead.nextFollowUpDate)}
                          {lead.nextFollowUpTime && ` at ${lead.nextFollowUpTime}`}
                        </p>
                      )}
                    </div>
                    {expandedLead === lead.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {expandedLead === lead.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-gray-200"
                  >
                    <div className="p-4">
                      {/* Lead Details */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                        <div>
                          <p className="text-sm text-gray-500">Source</p>
                          <p className="font-medium">{sourceLabels[lead.source as LeadSource] || lead.source}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Parent Name</p>
                          <p className="font-medium">{lead.parentName || '-'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Added On</p>
                          <p className="font-medium">{formatDate(lead.createdAt)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Counselor</p>
                          <p className="font-medium">{lead.counselorName || '-'}</p>
                        </div>
                      </div>

                      {lead.initialRemarks && (
                        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                          <p className="text-sm text-gray-500">Initial Remarks</p>
                          <p className="text-dark-900">{lead.initialRemarks}</p>
                        </div>
                      )}

                      {/* Follow-ups History */}
                      {lead.followUps && lead.followUps.length > 0 && (
                        <div className="mb-4">
                          <h4 className="font-medium text-dark-900 mb-2">Follow-up History</h4>
                          <div className="space-y-2 max-h-60 overflow-y-auto">
                            {lead.followUps.map((followUp: any) => (
                              <div key={followUp.id} className="p-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center justify-between mb-1">
                                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusColors[followUp.status as LeadStatus]}`}>
                                    {statusLabels[followUp.status as LeadStatus]}
                                  </span>
                                  <span className="text-sm text-gray-500">
                                    {formatDate(followUp.createdAt)} by {followUp.addedByName}
                                  </span>
                                </div>
                                <p className="text-dark-900">{followUp.remarks}</p>
                                {followUp.nextFollowUpDate && (
                                  <p className="text-sm text-gray-500 mt-1">
                                    Next: {formatDate(followUp.nextFollowUpDate)} {followUp.nextFollowUpTime && `at ${followUp.nextFollowUpTime}`}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2">
                        {lead.status !== LeadStatus.CONVERTED && lead.status !== LeadStatus.DROPPED && (
                          <button
                            onClick={() => {
                              setSelectedLead(lead);
                              setShowFollowUpModal(true);
                            }}
                            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                          >
                            <MessageSquare className="w-4 h-4" />
                            Add Follow-up
                          </button>
                        )}
                        {canConvert && lead.status !== LeadStatus.CONVERTED && lead.status !== LeadStatus.PENDING_CONVERSION ? (
                          <button
                            onClick={() => {
                              const canViewStudents = hasPermission(user?.role as UserRole, 'canViewStudents');
                              if (canViewStudents) {
                                navigate(`/app/students?convertLead=${lead.id}`);
                              } else {
                                setConvertingLead(lead);
                                setShowConvertModal(true);
                              }
                            }}
                            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                          >
                            <UserPlus className="w-4 h-4" />
                            Convert to Student
                          </button>
                        ) : null}
                        {lead.status === LeadStatus.PENDING_CONVERSION && (
                          <span className="flex items-center gap-2 px-4 py-2 bg-orange-100 text-orange-700 rounded-lg">
                            <Clock className="w-4 h-4" />
                            Pending Approval
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add Lead Modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddLeadModal
            onClose={() => setShowAddModal(false)}
            onSubmit={(data) => createLeadMutation.mutate(data)}
            isLoading={createLeadMutation.isPending}
            branches={branches}
            userRole={user?.role as UserRole}
          />
        )}
      </AnimatePresence>

      {/* Follow-up Modal */}
      <AnimatePresence>
        {showFollowUpModal && selectedLead && (
          <FollowUpModal
            lead={selectedLead}
            onClose={() => {
              setShowFollowUpModal(false);
              setSelectedLead(null);
            }}
            onSubmit={(data) => addFollowUpMutation.mutate({ id: selectedLead.id, data })}
            isLoading={addFollowUpMutation.isPending}
            canConvert={canConvert}
          />
        )}
      </AnimatePresence>

      {/* Convert Lead Modal (for Counselors) */}
      <AnimatePresence>
        {showConvertModal && convertingLead && (
          <ConvertLeadModal
            lead={convertingLead}
            onClose={() => {
              setShowConvertModal(false);
              setConvertingLead(null);
            }}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['leads'] });
              queryClient.invalidateQueries({ queryKey: ['lead-stats'] });
              queryClient.invalidateQueries({ queryKey: ['approvals'] });
              setShowConvertModal(false);
              setConvertingLead(null);
            }}
            userRole={user?.role as UserRole}
            userName={user?.name || ''}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Add Lead Modal Component
function AddLeadModal({
  onClose,
  onSubmit,
  isLoading,
  branches,
  userRole,
}: {
  onClose: () => void;
  onSubmit: (data: any) => void;
  isLoading: boolean;
  branches: any[];
  userRole: UserRole;
}) {
  const { user } = useAuthStore();
  const [formData, setFormData] = useState<FormData>({
    name: '',
    parentName: '',
    phone: '',
    email: '',
    address: '',
    class: '',
    interestedCourse: '',
    source: '',
    initialRemarks: '',
    nextFollowUpDate: '',
    nextFollowUpTime: '',
    branchId: null,
    counselorId: null,
    course: '',
    remarks: '',
    enrollmentDate: '',
    leadStatus: '',
    gender: '',
    dob: '',
    school: '',
    board: '',
    parentMobile: '',
    counselorName: user?.name || '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Attach counselorName at submit time in case user context changes
    const followUpPending = !formData.nextFollowUpDate || !formData.nextFollowUpTime;
    onSubmit({ ...formData, counselorName: user?.name || '', followUpPending });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-dark-900">Add New Lead / Walk-in</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* ...existing code for all fields except fee fields... */}
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Student name"
              />
            </div>
            {/* Parent Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Parent Name</label>
              <input
                type="text"
                value={formData.parentName}
                onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Parent/Guardian name"
              />
            </div>
            {/* Parent Mobile */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Parent Mobile</label>
              <input
                type="tel"
                value={formData.parentMobile}
                onChange={(e) => setFormData({ ...formData, parentMobile: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Parent/Guardian mobile"
              />
            </div>
            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Contact number"
              />
            </div>
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Email address"
              />
            </div>
            {/* DOB */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={formData.dob}
                onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="DOB"
              />
            </div>
            {/* Gender */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            {/* Class */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
              <input
                type="text"
                value={formData.class}
                onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="e.g., 10th, 12th"
              />
            </div>
            {/* School */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">School</label>
              <input
                type="text"
                value={formData.school}
                onChange={(e) => setFormData({ ...formData, school: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="School name"
              />
            </div>
            {/* Board */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Board</label>
              <input
                type="text"
                value={formData.board}
                onChange={(e) => setFormData({ ...formData, board: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Board (e.g., CBSE, JKBOSE)"
              />
            </div>
            {/* Interested Course */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Interested Course</label>
              <input
                type="text"
                value={formData.interestedCourse}
                onChange={(e) => setFormData({ ...formData, interestedCourse: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="e.g., JEE, NEET, Foundation"
              />
            </div>
            {/* Source */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Source *</label>
              <select
                required
                value={formData.source}
                onChange={(e) => setFormData({ ...formData, source: e.target.value as LeadSource })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                {Object.entries(sourceLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            {/* Branch (Super Admin only) */}
            {userRole === UserRole.SUPER_ADMIN && branches.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Branch *</label>
                <select
                  required
                  value={formData.branchId}
                  onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Select Branch</option>
                  {branches.map((branch: any) => (
                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              placeholder="Full address"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Initial Remarks</label>
            <textarea
              value={formData.initialRemarks}
              onChange={(e) => setFormData({ ...formData, initialRemarks: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              rows={3}
              placeholder="Any initial notes about the lead..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Next Follow-up Date</label>
              <input
                type="date"
                value={formData.nextFollowUpDate}
                onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Follow-up Time</label>
              <input
                type="time"
                value={formData.nextFollowUpTime}
                onChange={(e) => setFormData({ ...formData, nextFollowUpTime: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {isLoading ? 'Adding...' : 'Add Lead'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

// Follow-up Modal Component
function FollowUpModal({
  lead,
  onClose,
  onSubmit,
  isLoading,
  canConvert,
}: {
  lead: any;
  onClose: () => void;
  onSubmit: (data: any) => void;
  isLoading: boolean;
  canConvert: boolean;
}) {
  const [formData, setFormData] = useState({
    remarks: '',
    status: lead.status === LeadStatus.NEW ? LeadStatus.FOLLOW_UP : lead.status,
    nextFollowUpDate: '',
    nextFollowUpTime: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-xl shadow-xl w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-dark-900">Add Follow-up</h2>
          <p className="text-gray-500 mt-1">For: {lead.name} ({lead.phone})</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status *</label>
            <select
              required
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as LeadStatus })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value={LeadStatus.NEW}>New</option>
              <option value={LeadStatus.FOLLOW_UP}>Follow Up</option>
              {canConvert && <option value={LeadStatus.CONVERTED}>Converted</option>}
              <option value={LeadStatus.DROPPED}>Dropped</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Remarks *</label>
            <textarea
              required
              value={formData.remarks}
              onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              rows={4}
              placeholder="What was discussed? What's the outcome?"
            />
          </div>

          {formData.status !== LeadStatus.CONVERTED && formData.status !== LeadStatus.DROPPED && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Next Follow-up Date</label>
                <input
                  type="date"
                  value={formData.nextFollowUpDate}
                  onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Time</label>
                <input
                  type="time"
                  value={formData.nextFollowUpTime}
                  onChange={(e) => setFormData({ ...formData, nextFollowUpTime: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Save Follow-up'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

// Convert Lead Modal Component (for Counselors who don't have Students access)
function ConvertLeadModal({
  lead,
  onClose,
  onSuccess,
  userRole,
  userName,
}: {
  lead: any;
  onClose: () => void;
  onSuccess: () => void;
  userRole: UserRole;
  userName: string;
}) {
  const [formData, setFormData] = useState({
    name: lead.name || '',
    parentName: lead.parentName || '',
    phone: lead.phone || '',
    email: lead.email || '',
    class: lead.class || '',
    course: lead.interestedCourse || '',
    totalFee: lead.totalFee ? String(lead.totalFee) : '',
    remarks: lead.initialRemarks || '',
    enrollmentDate: new Date().toISOString().split('T')[0],
    discount: lead.discount || 0,
    gender: lead.gender || '',
    dob: lead.dob || '',
    school: lead.school || '',
    board: lead.board || '',
    counselorName: lead.counselorName || userName || '',
    isConversion: true,
  });
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <textarea
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Is Conversion</label>
                <select
                  value={formData.isConversion ? 'yes' : 'no'}
                  onChange={e => setFormData({ ...formData, isConversion: e.target.value === 'yes' })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
            </>
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isCounselor = userRole === UserRole.COUNSELOR;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    // Frontend validation for required fields
    if (!formData.course || !formData.course.trim()) {
      setError('Course is required.');
      setIsSubmitting(false);
      return;
    }
    if (!formData.totalFee || isNaN(Number(formData.totalFee))) {
      setError('Total Fee must be a valid number.');
      setIsSubmitting(false);
      return;
    }

    try {
      const payload: FormData = {
        ...formData,
        discount: Number(formData.discount) || 0,
        gender: formData.gender || '',
        dob: formData.dob || '',
        school: formData.school || '',
        board: formData.board || '',
        counselorName: formData.counselorName || userName || '',
        isConversion: formData.isConversion,
      };

      if (isCounselor) {
        // Counselors submit for approval
        // Ensure all required fields for Student entity are present and correctly typed

        const approvalPayload = {
          type: 'LEAD_CONVERSION',
          entityId: lead.id,
          branchId: lead.branchId,
          metadata: {
            name: payload.name,
            course: payload.course,
            totalFee: Number(payload.totalFee),
            discount: Number(payload.discount),
            counselorId: payload.counselorId || lead.counselorId,
            gender: payload.gender,
            dob: payload.dob,
            school: payload.school,
            board: payload.board,
          },
        };

        await approvalsAPI.create(approvalPayload);
        // Remove status property to avoid backend 400 error
        await leadsAPI.update(lead.id, {});

        alert('Lead conversion submitted for approval. The student will be created once approved by Branch Manager or Super Admin.');
      } else {
        // Non-counselor roles - create student directly
        const response = await studentsAPI.create(payload);
        if (response.data?.id) {
          await leadsAPI.convert(lead.id, response.data.id);
        }
      }

      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to convert lead');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-dark-900">
            {isCounselor ? 'Submit for Conversion' : 'Convert Lead to Student'}
          </h2>
          <p className="text-gray-500 mt-1">
            {isCounselor 
              ? 'This will be submitted for approval by Branch Manager' 
              : `Converting: ${lead.name}`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Parent Name *</label>
              <input
                type="text"
                required
                value={formData.parentName}
                onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Class *</label>
              <input
                type="text"
                required
                value={formData.class}
                onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Course *</label>
              <input
                type="text"
                required
                value={formData.course}
                onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Total Fee (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={formData.totalFee}
                onChange={(e) => setFormData({ ...formData, totalFee: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Enrollment Date *</label>
              <input
                type="date"
                required
                value={formData.enrollmentDate}
                onChange={(e) => setFormData({ ...formData, enrollmentDate: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
            <textarea
              value={formData.remarks}
              onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              rows={3}
            />
          </div>

          {isCounselor && (
            <div className="p-3 bg-amber-50 text-amber-800 rounded-lg text-sm">
              <strong>Note:</strong> As a counselor, this conversion will be submitted for approval. 
              The student will be created once approved by Branch Manager or Super Admin.
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {isSubmitting 
                ? 'Processing...' 
                : isCounselor 
                  ? 'Submit for Approval' 
                  : 'Convert to Student'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

// FormData interface - extended with missing properties
interface FormData {
    parentMobile?: string;
  name: any;
  parentName: any;
  phone: any;
  email: any;
  class: any;
  course: any;
  totalFee?: string;
  remarks?: any;
  enrollmentDate?: string;
  leadStatus?: string;
  branchId?: any;
  counselorId?: any;
  discount?: number;
  isConversion?: boolean;
  gender?: string;
  dob?: string;
  school?: string;
  board?: string;
  address?: string;
  interestedCourse?: string;
  source?: string;
  initialRemarks?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  counselorName?: string;
}
