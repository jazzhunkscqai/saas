import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle,
  XCircle,
  Clock,
  Search,
  DollarSign,
  FileText,
  User,
  Package,
  Calendar,
  ChevronDown,
  X,
  Receipt,
  RefreshCw,
  Eye,
  UserPlus,
} from 'lucide-react';
import { approvalsAPI } from '@/lib/api';
import { Approval, ApprovalStatus, ApprovalType } from '@/types';

const approvalTypeConfig: Record<ApprovalType, { label: string; icon: any; color: string; bgColor: string }> = {
  expense: { label: 'Expense', icon: Receipt, color: 'text-amber-600', bgColor: 'bg-amber-100' },
  refund: { label: 'Refund', icon: RefreshCw, color: 'text-red-600', bgColor: 'bg-red-100' },
  fee_update: { label: 'Fee Update', icon: DollarSign, color: 'text-green-600', bgColor: 'bg-green-100' },
  fee_correction: { label: 'Fee Correction', icon: FileText, color: 'text-blue-600', bgColor: 'bg-blue-100' },
  student_edit: { label: 'Student Edit', icon: User, color: 'text-purple-600', bgColor: 'bg-purple-100' },
  material_request: { label: 'Material Request', icon: Package, color: 'text-indigo-600', bgColor: 'bg-indigo-100' },
  leave_request: { label: 'Leave Request', icon: Calendar, color: 'text-teal-600', bgColor: 'bg-teal-100' },
  lead_conversion: { label: 'Lead Conversion', icon: UserPlus, color: 'text-emerald-600', bgColor: 'bg-emerald-100' },
};

const statusConfig: Record<ApprovalStatus, { label: string; color: string; bgColor: string }> = {
  pending: { label: 'Pending', color: 'text-amber-700', bgColor: 'bg-amber-100' },
  approved: { label: 'Approved', color: 'text-green-700', bgColor: 'bg-green-100' },
  rejected: { label: 'Rejected', color: 'text-red-700', bgColor: 'bg-red-100' },
};

export default function Approvals() {
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | 'all'>('pending');
  const [typeFilter, setTypeFilter] = useState<ApprovalType | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const queryClient = useQueryClient();

  // Fetch all approvals based on status filter
  const { data: approvals = [], isLoading } = useQuery<Approval[]>({
    queryKey: ['approvals', statusFilter === 'all' ? undefined : statusFilter],
    queryFn: async () => {
      const response = statusFilter === 'all' || statusFilter === 'pending'
        ? await approvalsAPI.getAll(statusFilter === 'all' ? undefined : statusFilter)
        : await approvalsAPI.getAll(statusFilter);
      return response.data;
    },
  });

  // Fetch stats
  const { data: stats } = useQuery({
    queryKey: ['approval-stats'],
    queryFn: async () => {
      const response = await approvalsAPI.getStats();
      return response.data;
    },
  });

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: (id: string) => approvalsAPI.approve(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['approval-stats'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-stats'] });
      setSelectedApproval(null);
      alert('Approval successful!');
    },
    onError: (error: any) => {
      console.error('Approval error:', error);
      alert(`Failed to approve: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => approvalsAPI.reject(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['approval-stats'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-stats'] });
      setShowRejectModal(false);
      setRejectingId(null);
      setRejectReason('');
      setSelectedApproval(null);
      alert('Approval rejected.');
    },
    onError: (error: any) => {
      console.error('Rejection error:', error);
      alert(`Failed to reject: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  // Filter approvals
  const filteredApprovals = approvals.filter((approval: Approval) => {
    const matchesType = typeFilter === 'all' || approval.type === typeFilter;
    const matchesSearch = searchTerm === '' || 
      approval.reason?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      approval.requester?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      approval.type?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesSearch;
  });

  const handleReject = (id: string) => {
    setRejectingId(id);
    setShowRejectModal(true);
  };

  const confirmReject = () => {
    if (rejectingId && rejectReason.trim()) {
      rejectMutation.mutate({ id: rejectingId, reason: rejectReason });
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Approvals</h1>
          <p className="text-dark-600 mt-1">Review and manage approval requests</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-dark-500">Pending</p>
              <p className="text-2xl font-bold text-dark-900">{stats?.pending || 0}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card p-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-dark-500">Approved</p>
              <p className="text-2xl font-bold text-dark-900">{stats?.approved || 0}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card p-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-dark-500">Rejected</p>
              <p className="text-2xl font-bold text-dark-900">{stats?.rejected || 0}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card p-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-dark-500">Total</p>
              <p className="text-2xl font-bold text-dark-900">{stats?.total || 0}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
            <input
              type="text"
              placeholder="Search approvals..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-10 w-full"
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ApprovalStatus | 'all')}
              className="input pr-10 appearance-none cursor-pointer min-w-[150px]"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400 pointer-events-none" />
          </div>

          {/* Type Filter */}
          <div className="relative">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ApprovalType | 'all')}
              className="input pr-10 appearance-none cursor-pointer min-w-[180px]"
            >
              <option value="all">All Types</option>
              {Object.entries(approvalTypeConfig).map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Approvals List */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          </div>
        ) : filteredApprovals.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <p className="text-dark-600 font-medium">No approvals found</p>
            <p className="text-dark-500 text-sm mt-1">
              {statusFilter === 'pending' 
                ? 'All caught up! No pending approvals.'
                : 'No approvals match your filters.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredApprovals.map((approval: Approval, index: number) => {
              const typeConfig = approvalTypeConfig[approval.type as ApprovalType] || approvalTypeConfig.expense;
              const TypeIcon = typeConfig.icon;
              const status = statusConfig[approval.status as ApprovalStatus] || statusConfig.pending;

              return (
                <motion.div
                  key={approval.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    {/* Type Icon */}
                    <div className={`p-2.5 rounded-lg ${typeConfig.bgColor}`}>
                      <TypeIcon className={`w-5 h-5 ${typeConfig.color}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${typeConfig.bgColor} ${typeConfig.color}`}>
                              {typeConfig.label}
                            </span>
                            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${status.bgColor} ${status.color}`}>
                              {status.label}
                            </span>
                          </div>
                          <p className="font-medium text-dark-900 mt-1.5">{approval.reason || 'No reason provided'}</p>
                          <div className="flex items-center gap-4 mt-2 text-sm text-dark-500">
                            <span className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5" />
                              {approval.type === 'lead_conversion' 
                                ? (approval.requestData?.counselorName || 'Unknown Counselor')
                                : (approval.requester?.name || 'Unknown')}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDate(approval.createdAt)}
                            </span>
                          </div>
                        </div>

                        {/* Amount if applicable */}
                        {approval.requestData?.amount && (
                          <div className="text-right">
                            <p className="text-lg font-bold text-dark-900">
                              {formatCurrency(approval.requestData.amount)}
                            </p>
                            {approval.requestData?.category && (
                              <p className="text-sm text-dark-500">{approval.requestData.category}</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Request Data Details */}
                      {approval.requestData && Object.keys(approval.requestData).length > 0 && (
                        <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                            {/* Lead Conversion specific details */}
                            {approval.type === 'lead_conversion' && (
                              <>
                                <div>
                                  <p className="text-dark-500">Student Name</p>
                                  <p className="font-medium text-dark-700">{approval.requestData.name}</p>
                                </div>
                                <div>
                                  <p className="text-dark-500">Course</p>
                                  <p className="font-medium text-dark-700">{approval.requestData.course || 'N/A'}</p>
                                </div>
                                <div>
                                  <p className="text-dark-500">Total Fee</p>
                                  <p className="font-medium text-dark-700">{formatCurrency(approval.requestData.totalFee || 0)}</p>
                                </div>
                                <div>
                                  <p className="text-dark-500">Counselor</p>
                                  <p className="font-medium text-dark-700">{approval.requestData.counselorName || 'Unknown'}</p>
                                </div>
                                {approval.requestData.phone && (
                                  <div>
                                    <p className="text-dark-500">Phone</p>
                                    <p className="font-medium text-dark-700">{approval.requestData.phone}</p>
                                  </div>
                                )}
                                {approval.requestData.email && (
                                  <div>
                                    <p className="text-dark-500">Email</p>
                                    <p className="font-medium text-dark-700">{approval.requestData.email}</p>
                                  </div>
                                )}
                              </>
                            )}
                            {/* Generic details for other approval types */}
                            {approval.type !== 'lead_conversion' && (
                              <>
                                {approval.requestData.description && (
                                  <div className="col-span-2">
                                    <p className="text-dark-500">Description</p>
                                    <p className="font-medium text-dark-700">{approval.requestData.description}</p>
                                  </div>
                                )}
                                {approval.requestData.studentName && (
                                  <div>
                                    <p className="text-dark-500">Student</p>
                                    <p className="font-medium text-dark-700">{approval.requestData.studentName}</p>
                                  </div>
                                )}
                                {approval.requestData.vendor && (
                                  <div>
                                    <p className="text-dark-500">Vendor</p>
                                    <p className="font-medium text-dark-700">{approval.requestData.vendor}</p>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Rejection Reason */}
                      {approval.status === 'rejected' && approval.rejectionReason && (
                        <div className="mt-3 p-3 bg-red-50 border border-red-100 rounded-lg">
                          <p className="text-sm text-red-700">
                            <span className="font-medium">Rejection Reason:</span> {approval.rejectionReason}
                          </p>
                          {approval.approver && (
                            <p className="text-xs text-red-500 mt-1">
                              Rejected by {approval.approver.name}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Approval Info */}
                      {approval.status === 'approved' && approval.approver && (
                        <div className="mt-3 p-3 bg-green-50 border border-green-100 rounded-lg">
                          <p className="text-sm text-green-700">
                            <span className="font-medium">Approved by:</span> {approval.approver.name}
                          </p>
                        </div>
                      )}

                      {/* Actions for Pending */}
                      {approval.status === 'pending' && (
                        <div className="flex items-center gap-2 mt-4">
                          <button
                            onClick={() => approveMutation.mutate(approval.id)}
                            disabled={approveMutation.isPending}
                            className="btn-primary flex items-center gap-1.5 text-sm"
                          >
                            <CheckCircle className="w-4 h-4" />
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(approval.id)}
                            disabled={rejectMutation.isPending}
                            className="btn-secondary flex items-center gap-1.5 text-sm text-red-600 hover:bg-red-50"
                          >
                            <XCircle className="w-4 h-4" />
                            Reject
                          </button>
                          <button
                            onClick={() => setSelectedApproval(approval)}
                            className="btn-secondary flex items-center gap-1.5 text-sm"
                          >
                            <Eye className="w-4 h-4" />
                            View Details
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject Modal */}
      <AnimatePresence>
        {showRejectModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50"
              onClick={() => setShowRejectModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="px-6 py-4 border-b border-gray-200 bg-red-50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-red-100 rounded-full">
                      <XCircle className="w-5 h-5 text-red-600" />
                    </div>
                    <h3 className="font-semibold text-dark-900">Reject Approval Request</h3>
                  </div>
                </div>
                <div className="p-6">
                  <p className="text-dark-600 mb-4">
                    Please provide a reason for rejecting this request. This will be visible to the requester.
                  </p>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Enter rejection reason..."
                    className="input w-full h-32 resize-none"
                    autoFocus
                  />
                </div>
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
                  <button
                    onClick={() => {
                      setShowRejectModal(false);
                      setRejectingId(null);
                      setRejectReason('');
                    }}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmReject}
                    disabled={!rejectReason.trim() || rejectMutation.isPending}
                    className="btn-primary bg-red-600 hover:bg-red-700 disabled:bg-red-300"
                  >
                    {rejectMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedApproval && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50"
              onClick={() => setSelectedApproval(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {(() => {
                        const typeConfig = approvalTypeConfig[selectedApproval.type as ApprovalType] || approvalTypeConfig.expense;
                        const TypeIcon = typeConfig.icon;
                        return (
                          <div className={`p-2 rounded-lg ${typeConfig.bgColor}`}>
                            <TypeIcon className={`w-5 h-5 ${typeConfig.color}`} />
                          </div>
                        );
                      })()}
                      <div>
                        <h3 className="font-semibold text-dark-900">Approval Details</h3>
                        <p className="text-xs text-dark-500">ID: {selectedApproval.id.slice(0, 8)}...</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedApproval(null)}
                      className="p-1 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                      <X className="w-5 h-5 text-dark-500" />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-dark-500">Type</p>
                      <p className="font-medium text-dark-900">
                        {approvalTypeConfig[selectedApproval.type as ApprovalType]?.label || selectedApproval.type}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-dark-500">Status</p>
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                        statusConfig[selectedApproval.status as ApprovalStatus]?.bgColor
                      } ${statusConfig[selectedApproval.status as ApprovalStatus]?.color}`}>
                        {statusConfig[selectedApproval.status as ApprovalStatus]?.label || selectedApproval.status}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm text-dark-500">Requested By</p>
                      <p className="font-medium text-dark-900">{selectedApproval.requester?.name || 'Unknown'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-dark-500">Requested On</p>
                      <p className="font-medium text-dark-900">{formatDate(selectedApproval.createdAt)}</p>
                    </div>
                  </div>

                  {selectedApproval.reason && (
                    <div>
                      <p className="text-sm text-dark-500">Reason</p>
                      <p className="font-medium text-dark-900">{selectedApproval.reason}</p>
                    </div>
                  )}

                  {selectedApproval.requestData && Object.keys(selectedApproval.requestData).length > 0 && (
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm font-medium text-dark-700 mb-3">Request Details</p>
                      <div className="space-y-2">
                        {Object.entries(selectedApproval.requestData).map(([key, value]) => (
                          <div key={key} className="flex justify-between text-sm">
                            <span className="text-dark-500 capitalize">{key.replace(/_/g, ' ')}</span>
                            <span className="font-medium text-dark-900">
                              {key === 'amount' 
                                ? formatCurrency(value as number)
                                : String(value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedApproval.approver && (
                    <div className={`p-4 rounded-lg ${selectedApproval.status === 'approved' ? 'bg-green-50' : 'bg-red-50'}`}>
                      <p className={`text-sm font-medium ${selectedApproval.status === 'approved' ? 'text-green-700' : 'text-red-700'}`}>
                        {selectedApproval.status === 'approved' ? 'Approved' : 'Rejected'} by {selectedApproval.approver.name}
                      </p>
                      {selectedApproval.rejectionReason && (
                        <p className="text-sm text-red-600 mt-1">{selectedApproval.rejectionReason}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
                  {selectedApproval.status === 'pending' && (
                    <>
                      <button
                        onClick={() => handleReject(selectedApproval.id)}
                        className="btn-secondary text-red-600 hover:bg-red-50"
                      >
                        <XCircle className="w-4 h-4 mr-1.5" />
                        Reject
                      </button>
                      <button
                        onClick={() => approveMutation.mutate(selectedApproval.id)}
                        disabled={approveMutation.isPending}
                        className="btn-primary"
                      >
                        <CheckCircle className="w-4 h-4 mr-1.5" />
                        Approve
                      </button>
                    </>
                  )}
                  {selectedApproval.status !== 'pending' && (
                    <button
                      onClick={() => setSelectedApproval(null)}
                      className="btn-primary"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
