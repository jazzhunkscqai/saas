import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Search, X, MapPin, Phone, Mail } from 'lucide-react';
import { branchesAPI } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { hasPermission } from '@/lib/permissions';

export default function Branches() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
    isActive: true,
  });
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: branches, isLoading } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const response = await branchesAPI.getAll();
      return response.data;
    },
  });

  const addBranchMutation = useMutation({
    mutationFn: (data: any) => {
      const payload = {
        ...data,
        businessId: user?.businessId,
      };

      console.log('[AddBranch] Sending payload:', payload);
      return branchesAPI.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches'] });
      setShowAddModal(false);
      setFormData({
        name: '',
        address: '',
        phone: '',
        email: '',
        isActive: true,
      });
      setError('');
    },
    onError: (err: any) => {
      console.error('[AddBranch] Error:', err);
      setError(err.response?.data?.message || 'Failed to add branch');
    },
  });

  const canAddBranch = hasPermission(user?.role as any, 'canCreateBranch');

  const filteredBranches = branches?.filter((branch: any) =>
    branch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    branch.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Branches</h1>
          <p className="text-dark-600 mt-1">Manage your coaching institute branches</p>
        </div>
        {canAddBranch && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Branch
          </button>
        )}
      </div>

      <div className="card mb-6">
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg">
          <Search className="w-5 h-5 text-dark-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search branches by name or location..."
            className="flex-1 bg-transparent border-none focus:outline-none text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBranches?.length === 0 ? (
            <div className="col-span-full text-center py-12">
              <p className="text-dark-600">No branches found</p>
            </div>
          ) : (
            filteredBranches?.map((branch: any, index: number) => (
              <motion.div
                key={branch.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="card hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-dark-900">{branch.name}</h3>
                    <div
                      className={`inline-block px-2 py-1 rounded text-xs font-medium mt-2 ${
                        branch.isActive
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-sm text-dark-600">
                  {branch.address && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary-500" />
                      <p>{branch.address}</p>
                    </div>
                  )}
                  {branch.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 flex-shrink-0 text-primary-500" />
                      <p>{branch.phone}</p>
                    </div>
                  )}
                  {branch.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 flex-shrink-0 text-primary-500" />
                      <p>{branch.email}</p>
                    </div>
                  )}
                </div>

                {branch.students && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <p className="text-xs text-dark-600">
                      <span className="font-semibold text-dark-900">{branch.students?.length || 0}</span> students enrolled
                    </p>
                  </div>
                )}
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Add Branch Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Add New Branch</h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setError('');
                }}
                className="text-dark-400 hover:text-dark-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
                {error}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addBranchMutation.mutate(formData);
              }}
              className="space-y-4"
            >
              <div>
                <label className="label">Branch Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  placeholder="e.g., Main Branch, North Branch"
                  required
                />
              </div>

              <div>
                <label className="label">Address</label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="input min-h-20 resize-none"
                  placeholder="Full address of the branch"
                />
              </div>

              <div>
                <label className="label">Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="input"
                  placeholder="+91 XXXXXXXXXX"
                />
              </div>

              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input"
                  placeholder="branch@example.com"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded"
                  />
                  <span className="text-sm text-dark-700">Active</span>
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setError('');
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addBranchMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {addBranchMutation.isPending ? 'Creating...' : 'Create Branch'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
