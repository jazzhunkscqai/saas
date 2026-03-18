import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import {
  Package,
  Search,
  Plus,
  X,
  User,
  Calendar,
  Hash,
  FileText,
  Boxes,
  PackageCheck,
  TrendingUp,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { materialsAPI, studentsAPI } from '@/lib/api';

interface MaterialIssue {
  id: string;
  materialName: string;
  quantity: number;
  remarks: string;
  issueNumber: string;
  studentId: string;
  student?: {
    id: string;
    name: string;
    course?: string;
    studentId?: string;
  };
  issuer?: {
    id: string;
    name: string;
  };
  createdAt: string;
}

interface IssueFormData {
  studentId: string;
  materialName: string;
  quantity: number;
  remarks: string;
}

export default function Materials() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [showIssueModal, setShowIssueModal] = useState(searchParams.get('action') === 'issue');
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<MaterialIssue | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [formData, setFormData] = useState<IssueFormData>({
    studentId: '',
    materialName: '',
    quantity: 1,
    remarks: '',
  });

  const queryClient = useQueryClient();

  const showSuccess = (message: string) => {
    setSuccessMessage(message);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const showError = (message: string) => {
    setErrorMessage(message);
    setTimeout(() => setErrorMessage(''), 3000);
  };

  // Fetch material stats
  const { data: stats } = useQuery({
    queryKey: ['material-stats'],
    queryFn: async () => {
      const response = await materialsAPI.getStats();
      return response.data;
    },
  });

  // Fetch all material issues
  const { data: materials = [], isLoading } = useQuery({
    queryKey: ['materials', searchTerm],
    queryFn: async () => {
      const response = await materialsAPI.getAll(undefined, searchTerm);
      return response.data;
    },
  });

  // Fetch students for dropdown
  const { data: students = [] } = useQuery({
    queryKey: ['students-list'],
    queryFn: async () => {
      const response = await studentsAPI.getAll();
      return response.data;
    },
  });

  // Issue material mutation
  const issueMutation = useMutation({
    mutationFn: (data: IssueFormData) => materialsAPI.issue(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['materials'] });
      queryClient.invalidateQueries({ queryKey: ['material-stats'] });
      queryClient.invalidateQueries({ queryKey: ['recent-materials'] });
      showSuccess('Material issued successfully');
      setShowIssueModal(false);
      setSearchParams({});
      resetForm();
    },
    onError: (error: any) => {
      showError(error.response?.data?.message || 'Failed to issue material');
    },
  });

  const resetForm = () => {
    setFormData({
      studentId: '',
      materialName: '',
      quantity: 1,
      remarks: '',
    });
    setStudentSearch('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.studentId) {
      showError('Please select a student');
      return;
    }
    if (!formData.materialName.trim()) {
      showError('Please enter material name');
      return;
    }
    if (formData.quantity < 1) {
      showError('Quantity must be at least 1');
      return;
    }
    issueMutation.mutate(formData);
  };

  const handleViewDetails = (issue: MaterialIssue) => {
    setSelectedIssue(issue);
    setShowDetailModal(true);
  };

  const filteredStudents = students.filter((s: any) =>
    s.name?.toLowerCase().includes(studentSearch.toLowerCase()) ||
    s.studentId?.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Common materials for quick selection
  const commonMaterials = [
    'Books',
    'Notebooks',
    'Uniform',
    'ID Card',
    'Bag',
    'Pen Set',
    'Calculator',
    'Lab Coat',
  ];

  return (
    <div>
      {/* Toast Notifications */}
      <AnimatePresence>
        {successMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 bg-green-100 text-green-800 rounded-lg shadow-lg"
          >
            <CheckCircle className="w-5 h-5" />
            {successMessage}
          </motion.div>
        )}
        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 bg-red-100 text-red-800 rounded-lg shadow-lg"
          >
            <AlertCircle className="w-5 h-5" />
            {errorMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Materials & Logistics</h1>
          <p className="text-dark-600 mt-1">Track and manage material issuance to students</p>
        </div>
        <button
          onClick={() => {
            setShowIssueModal(true);
            setSearchParams({ action: 'issue' });
          }}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Issue Material
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0 }}
          className="card bg-primary-50 border border-primary-100"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary-500 rounded-xl">
              <Package className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-primary-700">Total Issues</p>
              <p className="text-2xl font-bold text-primary-900">{stats?.totalIssues || 0}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card bg-blue-50 border border-blue-100"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500 rounded-xl">
              <Boxes className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-blue-700">Total Quantity</p>
              <p className="text-2xl font-bold text-blue-900">{stats?.totalQuantity || 0}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card bg-green-50 border border-green-100"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-green-500 rounded-xl">
              <PackageCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-green-700">Today's Issues</p>
              <p className="text-2xl font-bold text-green-900">{stats?.todayIssues || 0}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card bg-purple-50 border border-purple-100"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-purple-500 rounded-xl">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-purple-700">This Month</p>
              <p className="text-2xl font-bold text-purple-900">{stats?.monthlyIssues || 0}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Search */}
      <div className="card mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by material name, issue number, or student..."
            className="input pl-10 w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Materials List */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="card"
      >
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500"></div>
          </div>
        ) : materials.length === 0 ? (
          <div className="text-center py-12">
            <Package className="w-12 h-12 text-dark-400 mx-auto mb-3" />
            <p className="text-dark-600">No material issues found</p>
            <p className="text-sm text-dark-500 mt-1">Issue materials to students to see them here</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Issue #</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Material</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Quantity</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Student</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Issued By</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Date</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-dark-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((issue: MaterialIssue) => (
                  <tr key={issue.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <span className="font-mono text-sm text-primary-600">{issue.issueNumber}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-dark-400" />
                        <span className="font-medium text-dark-900">{issue.materialName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                        x{issue.quantity}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="text-dark-900">{issue.student?.name || 'Unknown'}</p>
                        {issue.student?.studentId && (
                          <p className="text-xs text-dark-500">{issue.student.studentId}</p>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-dark-600">
                      {issue.issuer?.name || 'Unknown'}
                    </td>
                    <td className="py-3 px-4 text-sm text-dark-600">
                      {formatDate(issue.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleViewDetails(issue)}
                        className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Issue Material Modal */}
      <AnimatePresence>
        {showIssueModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setShowIssueModal(false);
              setSearchParams({});
              resetForm();
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-dark-900">Issue Material</h2>
                  <button
                    onClick={() => {
                      setShowIssueModal(false);
                      setSearchParams({});
                      resetForm();
                    }}
                    className="p-2 hover:bg-gray-100 rounded-full"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                {/* Student Selection */}
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-2">
                    Select Student *
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-3 text-dark-400 w-5 h-5" />
                    <input
                      type="text"
                      placeholder="Search student by name or ID..."
                      className="input pl-10 w-full"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                  </div>
                  {studentSearch && (
                    <div className="mt-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg">
                      {filteredStudents.length === 0 ? (
                        <p className="p-3 text-sm text-dark-500">No students found</p>
                      ) : (
                        filteredStudents.slice(0, 10).map((student: any) => (
                          <button
                            key={student.id}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, studentId: student.id });
                              setStudentSearch(student.name);
                            }}
                            className={`w-full p-3 text-left hover:bg-gray-50 border-b border-gray-100 last:border-0 ${
                              formData.studentId === student.id ? 'bg-primary-50' : ''
                            }`}
                          >
                            <p className="font-medium text-dark-900">{student.name}</p>
                            <p className="text-sm text-dark-500">{student.studentId} • {student.course}</p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  {formData.studentId && !studentSearch && (
                    <p className="mt-2 text-sm text-green-600">
                      ✓ Student selected
                    </p>
                  )}
                </div>

                {/* Material Name */}
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-2">
                    Material Name *
                  </label>
                  <input
                    type="text"
                    placeholder="Enter material name"
                    className="input w-full"
                    value={formData.materialName}
                    onChange={(e) => setFormData({ ...formData, materialName: e.target.value })}
                  />
                  <div className="flex flex-wrap gap-2 mt-2">
                    {commonMaterials.map((material) => (
                      <button
                        key={material}
                        type="button"
                        onClick={() => setFormData({ ...formData, materialName: material })}
                        className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                          formData.materialName === material
                            ? 'bg-primary-500 text-white border-primary-500'
                            : 'bg-gray-100 text-dark-600 border-gray-200 hover:border-primary-300'
                        }`}
                      >
                        {material}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quantity */}
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-2">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="input w-full"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                  />
                </div>

                {/* Remarks */}
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-2">
                    Remarks (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Any additional notes..."
                    className="input w-full resize-none"
                    value={formData.remarks}
                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowIssueModal(false);
                      setSearchParams({});
                      resetForm();
                    }}
                    className="btn-secondary flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={issueMutation.isPending}
                    className="btn-primary flex-1"
                  >
                    {issueMutation.isPending ? 'Issuing...' : 'Issue Material'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail Modal */}
      <AnimatePresence>
        {showDetailModal && selectedIssue && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setShowDetailModal(false);
              setSelectedIssue(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md"
            >
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-dark-900">Issue Details</h2>
                  <button
                    onClick={() => {
                      setShowDetailModal(false);
                      setSelectedIssue(null);
                    }}
                    className="p-2 hover:bg-gray-100 rounded-full"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-center gap-3 p-4 bg-primary-50 rounded-xl">
                  <div className="p-3 bg-primary-500 rounded-xl">
                    <Package className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-dark-900">{selectedIssue.materialName}</p>
                    <p className="text-sm text-primary-700">Quantity: {selectedIssue.quantity}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Hash className="w-5 h-5 text-dark-400" />
                    <div>
                      <p className="text-xs text-dark-500">Issue Number</p>
                      <p className="font-mono text-dark-900">{selectedIssue.issueNumber}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <User className="w-5 h-5 text-dark-400" />
                    <div>
                      <p className="text-xs text-dark-500">Student</p>
                      <p className="text-dark-900">{selectedIssue.student?.name || 'Unknown'}</p>
                      {selectedIssue.student?.studentId && (
                        <p className="text-xs text-dark-500">{selectedIssue.student.studentId}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <User className="w-5 h-5 text-dark-400" />
                    <div>
                      <p className="text-xs text-dark-500">Issued By</p>
                      <p className="text-dark-900">{selectedIssue.issuer?.name || 'Unknown'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-dark-400" />
                    <div>
                      <p className="text-xs text-dark-500">Issue Date</p>
                      <p className="text-dark-900">{formatDate(selectedIssue.createdAt)}</p>
                    </div>
                  </div>

                  {selectedIssue.remarks && (
                    <div className="flex items-start gap-3">
                      <FileText className="w-5 h-5 text-dark-400 mt-0.5" />
                      <div>
                        <p className="text-xs text-dark-500">Remarks</p>
                        <p className="text-dark-900">{selectedIssue.remarks}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
