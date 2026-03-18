import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { 
  Plus, 
  Building2, 
  Users, 
  MapPin, 
  Edit2, 
  Calendar, 
  AlertCircle, 
  CheckCircle,
  XCircle,
  Clock,
  Ban,
  RefreshCw,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import { businessAPI } from '@/lib/api';

interface Business {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  gstNumber: string;
  isActive: boolean;
  validUntil: string | null;
  plan: 'starter' | 'professional' | 'enterprise';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  rejectionReason: string | null;
  pendingAdminName: string | null;
  pendingAdminEmail: string | null;
  trialEndsAt: string | null;
  customMaxStudents: number | null;
  customMaxBranches: number | null;
  customMaxStaff: number | null;
  enabledFeatures: string[] | null;
  branches: any[];
  users: any[];
  createdAt: string;
}

const planColors = {
  starter: 'bg-blue-100 text-blue-800',
  professional: 'bg-purple-100 text-purple-800',
  enterprise: 'bg-amber-100 text-amber-800',
};

const planLabels = {
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

const statusColors = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  suspended: 'bg-gray-100 text-gray-800',
};

const statusLabels = {
  pending: 'Pending Approval',
  approved: 'Active',
  rejected: 'Rejected',
  suspended: 'Suspended',
};

const tabs = [
  { id: 'all', label: 'All', icon: Building2 },
  { id: 'pending', label: 'Pending', icon: Clock },
  { id: 'approved', label: 'Active', icon: CheckCircle },
  { id: 'suspended', label: 'Suspended', icon: Ban },
  { id: 'rejected', label: 'Rejected', icon: XCircle },
];

export default function Businesses() {
  const [activeTab, setActiveTab] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    gstNumber: '',
    validUntil: '',
    plan: 'professional' as 'starter' | 'professional' | 'enterprise',
  });
  const [approveCustomizations, setApproveCustomizations] = useState({
    plan: 'professional' as 'starter' | 'professional' | 'enterprise',
    validUntil: '',
    customMaxStudents: '',
    customMaxBranches: '',
    customMaxStaff: '',
  });
  const queryClient = useQueryClient();

  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['business-stats'],
    queryFn: async () => {
      const response = await businessAPI.getStats();
      return response.data;
    },
  });

  // Fetch businesses based on active tab
  const { data: businesses, isLoading } = useQuery({
    queryKey: ['businesses', activeTab],
    queryFn: async () => {
      const status = activeTab === 'all' ? undefined : activeTab;
      const response = await businessAPI.getAll(status);
      return response.data;
    },
  });

  const createBusinessMutation = useMutation({
    mutationFn: businessAPI.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      queryClient.invalidateQueries({ queryKey: ['business-stats'] });
      setShowAddModal(false);
      resetForm();
    },
  });

  const updateBusinessMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => businessAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      setShowEditModal(false);
      setSelectedBusiness(null);
      resetForm();
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, customizations }: { id: string; customizations?: any }) => 
      businessAPI.approve(id, customizations),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      queryClient.invalidateQueries({ queryKey: ['business-stats'] });
      setShowApproveModal(false);
      setSelectedBusiness(null);
    },
    onError: (error: any) => {
      alert(error.response?.data?.message || 'Failed to approve business');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => 
      businessAPI.reject(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      queryClient.invalidateQueries({ queryKey: ['business-stats'] });
      setShowRejectModal(false);
      setSelectedBusiness(null);
      setRejectReason('');
    },
  });

  const suspendMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => 
      businessAPI.suspend(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      queryClient.invalidateQueries({ queryKey: ['business-stats'] });
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: string) => businessAPI.reactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      queryClient.invalidateQueries({ queryKey: ['business-stats'] });
    },
  });

  const resetForm = () => {
    setFormData({ name: '', email: '', phone: '', address: '', gstNumber: '', validUntil: '', plan: 'professional' });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      validUntil: formData.validUntil || null,
    };
    createBusinessMutation.mutate(submitData);
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusiness) return;
    const submitData = {
      ...formData,
      validUntil: formData.validUntil || null,
    };
    updateBusinessMutation.mutate({ id: selectedBusiness.id, data: submitData });
  };

  const openEditModal = (business: Business) => {
    setSelectedBusiness(business);
    setFormData({
      name: business.name || '',
      email: business.email || '',
      phone: business.phone || '',
      address: business.address || '',
      gstNumber: business.gstNumber || '',
      validUntil: business.validUntil ? business.validUntil.split('T')[0] : '',
      plan: business.plan || 'professional',
    });
    setShowEditModal(true);
  };

  const openApproveModal = (business: Business) => {
    setSelectedBusiness(business);
    // Set default trial period (14 days from now)
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + 14);
    setApproveCustomizations({
      plan: business.plan || 'professional',
      validUntil: trialEnd.toISOString().split('T')[0],
      customMaxStudents: '',
      customMaxBranches: '',
      customMaxStaff: '',
    });
    setShowApproveModal(true);
  };

  const handleApprove = () => {
    if (!selectedBusiness) return;
    
    const customizations: any = {
      plan: approveCustomizations.plan,
    };
    
    if (approveCustomizations.validUntil) {
      customizations.validUntil = approveCustomizations.validUntil;
    }
    if (approveCustomizations.customMaxStudents) {
      customizations.customMaxStudents = parseInt(approveCustomizations.customMaxStudents);
    }
    if (approveCustomizations.customMaxBranches) {
      customizations.customMaxBranches = parseInt(approveCustomizations.customMaxBranches);
    }
    if (approveCustomizations.customMaxStaff) {
      customizations.customMaxStaff = parseInt(approveCustomizations.customMaxStaff);
    }
    
    approveMutation.mutate({ id: selectedBusiness.id, customizations });
  };

  const handleReject = () => {
    if (!selectedBusiness || !rejectReason.trim()) return;
    rejectMutation.mutate({ id: selectedBusiness.id, reason: rejectReason });
  };

  const isValidityExpired = (validUntil: string | null) => {
    if (!validUntil) return false;
    return new Date(validUntil) < new Date();
  };

  const isValiditySoon = (validUntil: string | null) => {
    if (!validUntil) return false;
    const validDate = new Date(validUntil);
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    return validDate <= thirtyDaysFromNow && validDate >= new Date();
  };

  const getValidityStatus = (validUntil: string | null) => {
    if (!validUntil) {
      return { label: 'No Expiry', color: 'bg-gray-100 text-gray-800', icon: null };
    }
    if (isValidityExpired(validUntil)) {
      return { label: 'Expired', color: 'bg-red-100 text-red-800', icon: AlertCircle };
    }
    if (isValiditySoon(validUntil)) {
      return { label: 'Expiring Soon', color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle };
    }
    return { label: 'Valid', color: 'bg-green-100 text-green-800', icon: CheckCircle };
  };

  return (
    <div>
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="card p-4">
          <div className="text-2xl font-bold text-dark-900">{stats?.total || 0}</div>
          <div className="text-sm text-dark-600">Total</div>
        </div>
        <div className="card p-4 border-l-4 border-yellow-500">
          <div className="text-2xl font-bold text-yellow-600">{stats?.pending || 0}</div>
          <div className="text-sm text-dark-600">Pending</div>
        </div>
        <div className="card p-4 border-l-4 border-green-500">
          <div className="text-2xl font-bold text-green-600">{stats?.approved || 0}</div>
          <div className="text-sm text-dark-600">Active</div>
        </div>
        <div className="card p-4 border-l-4 border-gray-500">
          <div className="text-2xl font-bold text-gray-600">{stats?.suspended || 0}</div>
          <div className="text-sm text-dark-600">Suspended</div>
        </div>
        <div className="card p-4 border-l-4 border-red-500">
          <div className="text-2xl font-bold text-red-600">{stats?.rejected || 0}</div>
          <div className="text-sm text-dark-600">Rejected</div>
        </div>
      </div>

      {/* Plan Distribution */}
      {stats?.byPlan && (
        <div className="card p-4 mb-6">
          <h3 className="font-semibold text-dark-900 mb-3">Active Subscriptions by Plan</h3>
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 text-xs font-medium rounded bg-blue-100 text-blue-800">Starter</span>
              <span className="font-semibold">{stats.byPlan.starter || 0}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 text-xs font-medium rounded bg-purple-100 text-purple-800">Professional</span>
              <span className="font-semibold">{stats.byPlan.professional || 0}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 text-xs font-medium rounded bg-amber-100 text-amber-800">Enterprise</span>
              <span className="font-semibold">{stats.byPlan.enterprise || 0}</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Coaching Institutes</h1>
          <p className="text-dark-600 mt-1">
            Manage business registrations, subscriptions, and approvals
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Add Institute Manually
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const count = tab.id === 'all' 
            ? stats?.total 
            : stats?.[tab.id as keyof typeof stats];
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-dark-600 hover:bg-gray-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              {count !== undefined && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.id 
                    ? 'bg-white/20' 
                    : 'bg-gray-200'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
        </div>
      ) : businesses?.length === 0 ? (
        <div className="card text-center py-12">
          <Building2 className="w-16 h-16 text-dark-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-dark-900 mb-2">
            {activeTab === 'pending' 
              ? 'No Pending Registrations'
              : activeTab === 'all' 
                ? 'No Coaching Institutes Yet'
                : `No ${statusLabels[activeTab as keyof typeof statusLabels]} Institutes`
            }
          </h3>
          <p className="text-dark-600">
            {activeTab === 'pending'
              ? 'New business registrations will appear here for your approval'
              : 'Businesses that register through your landing page will appear here'
            }
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {businesses?.map((business: Business, index: number) => {
            const validityStatus = getValidityStatus(business.validUntil);
            const ValidityIcon = validityStatus.icon;
            const isPending = business.status === 'pending';
            
            return (
              <motion.div
                key={business.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`card ${
                  isPending ? 'border-yellow-200 bg-yellow-50/30' :
                  business.status === 'suspended' ? 'border-gray-200 bg-gray-50/30' :
                  business.status === 'rejected' ? 'border-red-200 bg-red-50/30' :
                  isValidityExpired(business.validUntil) ? 'border-red-200 bg-red-50/50' : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                  {/* Business Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        isPending ? 'bg-yellow-100' :
                        business.status === 'suspended' ? 'bg-gray-100' :
                        business.status === 'rejected' ? 'bg-red-100' :
                        'bg-primary-100'
                      }`}>
                        <Building2 className={`w-5 h-5 ${
                          isPending ? 'text-yellow-600' :
                          business.status === 'suspended' ? 'text-gray-600' :
                          business.status === 'rejected' ? 'text-red-600' :
                          'text-primary-600'
                        }`} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-dark-900">{business.name}</h3>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs px-2 py-0.5 rounded font-medium ${statusColors[business.status]}`}>
                            {statusLabels[business.status]}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded font-medium ${planColors[business.plan]}`}>
                            <Sparkles className="w-3 h-3 inline mr-1" />
                            {planLabels[business.plan]}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-dark-600">
                      <div className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        <span>{business.email}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        <span>{business.address || 'No address'}</span>
                      </div>
                      {business.validUntil && (
                        <div className={`flex items-center gap-1 ${validityStatus.color} px-2 py-0.5 rounded`}>
                          {ValidityIcon && <ValidityIcon className="w-4 h-4" />}
                          <Calendar className="w-4 h-4" />
                          <span className="text-xs">{new Date(business.validUntil).toLocaleDateString()}</span>
                        </div>
                      )}
                      <div className="text-xs">
                        Registered: {new Date(business.createdAt).toLocaleDateString()}
                      </div>
                    </div>

                    {/* Pending Admin Info */}
                    {isPending && business.pendingAdminEmail && (
                      <div className="mt-2 text-sm bg-white rounded-lg p-2 border">
                        <p className="font-medium text-dark-700">Requested By:</p>
                        <p className="text-dark-600">{business.pendingAdminName} ({business.pendingAdminEmail})</p>
                      </div>
                    )}

                    {/* Rejection Reason */}
                    {business.status === 'rejected' && business.rejectionReason && (
                      <div className="mt-2 text-sm bg-red-50 rounded-lg p-2 border border-red-200">
                        <p className="font-medium text-red-700">Rejection Reason:</p>
                        <p className="text-red-600">{business.rejectionReason}</p>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2">
                    {isPending && (
                      <>
                        <button
                          onClick={() => openApproveModal(business)}
                          className="btn-primary flex items-center gap-1 text-sm py-2"
                        >
                          <Check className="w-4 h-4" />
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setSelectedBusiness(business);
                            setShowRejectModal(true);
                          }}
                          className="btn-secondary flex items-center gap-1 text-sm py-2 text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <X className="w-4 h-4" />
                          Reject
                        </button>
                      </>
                    )}
                    
                    {business.status === 'approved' && (
                      <>
                        <button
                          onClick={() => openEditModal(business)}
                          className="btn-secondary flex items-center gap-1 text-sm py-2"
                        >
                          <Edit2 className="w-4 h-4" />
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            const reason = prompt('Enter reason for suspension:');
                            if (reason) {
                              suspendMutation.mutate({ id: business.id, reason });
                            }
                          }}
                          className="btn-secondary flex items-center gap-1 text-sm py-2 text-orange-600 border-orange-200 hover:bg-orange-50"
                        >
                          <Ban className="w-4 h-4" />
                          Suspend
                        </button>
                      </>
                    )}
                    
                    {business.status === 'suspended' && (
                      <button
                        onClick={() => reactivateMutation.mutate(business.id)}
                        disabled={reactivateMutation.isPending}
                        className="btn-primary flex items-center gap-1 text-sm py-2"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Reactivate
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add Business Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold mb-4">Add Coaching Institute Manually</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="label">Institute Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  placeholder="e.g., ABC Coaching Classes"
                  required
                />
              </div>

              <div>
                <label className="label">Subscription Plan</label>
                <select
                  value={formData.plan}
                  onChange={(e) => setFormData({ ...formData, plan: e.target.value as any })}
                  className="input"
                >
                  <option value="starter">Starter (₹2,999/month)</option>
                  <option value="professional">Professional (₹7,999/month)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
              </div>

              <div>
                <label className="label">Validity Until</label>
                <input
                  type="date"
                  value={formData.validUntil}
                  onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                  className="input"
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>

              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input"
                  placeholder="contact@institute.com"
                />
              </div>

              <div>
                <label className="label">Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="input"
                  placeholder="+1234567890"
                />
              </div>

              <div>
                <label className="label">Address</label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="input"
                  rows={2}
                  placeholder="Street address, City, State"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); resetForm(); }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createBusinessMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {createBusinessMutation.isPending ? 'Creating...' : 'Create Institute'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Approve Modal */}
      {showApproveModal && selectedBusiness && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold mb-2">Approve Business Registration</h3>
            <p className="text-dark-600 mb-4">
              Approving <strong>{selectedBusiness.name}</strong>
            </p>

            <div className="space-y-4">
              <div>
                <label className="label">Subscription Plan</label>
                <select
                  value={approveCustomizations.plan}
                  onChange={(e) => setApproveCustomizations({ 
                    ...approveCustomizations, 
                    plan: e.target.value as any 
                  })}
                  className="input"
                >
                  <option value="starter">Starter (₹2,999/month)</option>
                  <option value="professional">Professional (₹7,999/month)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
                <p className="text-xs text-dark-500 mt-1">
                  {approveCustomizations.plan === 'starter' && 'Limits: 100 students, 1 branch, 2 staff'}
                  {approveCustomizations.plan === 'professional' && 'Limits: 500 students, 3 branches, 10 staff'}
                  {approveCustomizations.plan === 'enterprise' && 'Unlimited students, branches, and staff'}
                </p>
              </div>

              <div>
                <label className="label">Subscription Valid Until</label>
                <input
                  type="date"
                  value={approveCustomizations.validUntil}
                  onChange={(e) => setApproveCustomizations({ 
                    ...approveCustomizations, 
                    validUntil: e.target.value 
                  })}
                  className="input"
                  min={new Date().toISOString().split('T')[0]}
                />
                <p className="text-xs text-dark-500 mt-1">
                  Leave as 14 days for free trial period
                </p>
              </div>

              {approveCustomizations.plan === 'enterprise' && (
                <>
                  <div className="border-t pt-4">
                    <p className="text-sm font-medium text-dark-700 mb-2">Custom Limits (Optional)</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="label text-xs">Max Students</label>
                      <input
                        type="number"
                        value={approveCustomizations.customMaxStudents}
                        onChange={(e) => setApproveCustomizations({ 
                          ...approveCustomizations, 
                          customMaxStudents: e.target.value 
                        })}
                        className="input text-sm"
                        placeholder="Unlimited"
                      />
                    </div>
                    <div>
                      <label className="label text-xs">Max Branches</label>
                      <input
                        type="number"
                        value={approveCustomizations.customMaxBranches}
                        onChange={(e) => setApproveCustomizations({ 
                          ...approveCustomizations, 
                          customMaxBranches: e.target.value 
                        })}
                        className="input text-sm"
                        placeholder="Unlimited"
                      />
                    </div>
                    <div>
                      <label className="label text-xs">Max Staff</label>
                      <input
                        type="number"
                        value={approveCustomizations.customMaxStaff}
                        onChange={(e) => setApproveCustomizations({ 
                          ...approveCustomizations, 
                          customMaxStaff: e.target.value 
                        })}
                        className="input text-sm"
                        placeholder="Unlimited"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="bg-blue-50 rounded-lg p-3 text-sm">
                <p className="text-blue-800">
                  <strong>Note:</strong> This will create the tenant database and admin user account for {selectedBusiness.pendingAdminEmail || 'the business'}.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowApproveModal(false); setSelectedBusiness(null); }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApprove}
                  disabled={approveMutation.isPending}
                  className="btn-primary flex-1 flex items-center justify-center gap-2"
                >
                  {approveMutation.isPending ? 'Approving...' : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Approve & Activate
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedBusiness && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md"
          >
            <h3 className="text-lg font-bold mb-2">Reject Business Registration</h3>
            <p className="text-dark-600 mb-4">
              Rejecting <strong>{selectedBusiness.name}</strong>
            </p>

            <div className="space-y-4">
              <div>
                <label className="label">Rejection Reason *</label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="input"
                  rows={3}
                  placeholder="Please provide a reason for rejection..."
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowRejectModal(false); setSelectedBusiness(null); setRejectReason(''); }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReject}
                  disabled={rejectMutation.isPending || !rejectReason.trim()}
                  className="btn-primary flex-1 bg-red-600 hover:bg-red-700 flex items-center justify-center gap-2"
                >
                  {rejectMutation.isPending ? 'Rejecting...' : (
                    <>
                      <XCircle className="w-4 h-4" />
                      Reject Registration
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Edit Business Modal */}
      {showEditModal && selectedBusiness && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold mb-4">Edit Coaching Institute</h3>
            
            {isValidityExpired(selectedBusiness.validUntil) && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                <div className="flex items-center gap-2 text-red-800">
                  <AlertCircle className="w-5 h-5" />
                  <span className="font-medium">Subscription Expired</span>
                </div>
                <p className="text-sm text-red-600 mt-1">
                  Extend the validity date to restore access.
                </p>
              </div>
            )}

            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="label">Institute Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  required
                />
              </div>

              <div>
                <label className="label">Subscription Plan</label>
                <select
                  value={formData.plan}
                  onChange={(e) => setFormData({ ...formData, plan: e.target.value as any })}
                  className="input"
                >
                  <option value="starter">Starter (₹2,999/month)</option>
                  <option value="professional">Professional (₹7,999/month)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
              </div>

              <div>
                <label className="label">Validity Until</label>
                <input
                  type="date"
                  value={formData.validUntil}
                  onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Address</label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="input"
                  rows={2}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setSelectedBusiness(null); resetForm(); }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateBusinessMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {updateBusinessMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
