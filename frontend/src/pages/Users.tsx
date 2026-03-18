import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Search, Trash2, X, Mail, Badge, Edit2, Building2 } from 'lucide-react';
import { usersAPI, branchesAPI, businessAPI } from '@/lib/api';
import { useAuthStore, UserRole } from '@/stores/authStore';
import { hasPermission } from '@/lib/permissions';

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
  businessId: string;
  branchId: string;
  business?: { id: string; name: string };
  branch?: { id: string; name: string };
}

const ALL_ROLES = [
  { value: 'master_admin', label: 'Master Admin' },
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'branch_manager', label: 'Branch Manager' },
  { value: 'counselor', label: 'Counselor' },
  { value: 'accounts', label: 'Accounts' },
  { value: 'logistics', label: 'Logistics' },
];

// Roles that Master Admin can create (only Super Admin)
const MASTER_ADMIN_ROLES = [
  { value: 'super_admin', label: 'Super Admin' },
];

// Roles that Super Admin can create (all except Master Admin)
const SUPER_ADMIN_ROLES = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'branch_manager', label: 'Branch Manager' },
  { value: 'counselor', label: 'Counselor' },
  { value: 'accounts', label: 'Accounts' },
  { value: 'logistics', label: 'Logistics' },
];

const ROLE_COLORS: Record<string, string> = {
  master_admin: 'bg-red-100 text-red-800',
  super_admin: 'bg-purple-100 text-purple-800',
  branch_manager: 'bg-blue-100 text-blue-800',
  counselor: 'bg-green-100 text-green-800',
  accounts: 'bg-yellow-100 text-yellow-800',
  logistics: 'bg-orange-100 text-orange-800',
};

export default function Users() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'super_admin',
    branchId: '',
    businessId: '',
  });
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  
  const isMasterAdmin = user?.role === UserRole.MASTER_ADMIN;

  // Get available roles based on current user's role
  const availableRoles = isMasterAdmin ? MASTER_ADMIN_ROLES : SUPER_ADMIN_ROLES;

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await usersAPI.getAll();
      return response.data;
    },
  });

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const response = await branchesAPI.getAll();
      return response.data;
    },
    enabled: !isMasterAdmin, // Only fetch branches if not master admin
  });

  // Fetch businesses for master admin to assign super admins
  const { data: businesses } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      const response = await businessAPI.getAll();
      return response.data;
    },
    enabled: isMasterAdmin, // Only fetch businesses if master admin
  });

  const addUserMutation = useMutation({
    mutationFn: (data: any) => {
      const payload: any = {
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role,
      };

      // For Master Admin creating Super Admin, use selected businessId
      if (isMasterAdmin) {
        payload.businessId = data.businessId;
      } else {
        // For Super Admin, use their own businessId
        payload.businessId = user?.businessId;
        if (data.branchId) {
          payload.branchId = data.branchId;
        }
      }

      console.log('[AddUser] Sending payload:', payload);
      return usersAPI.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowAddModal(false);
      resetForm();
      setError('');
    },
    onError: (err: any) => {
      console.error('[AddUser] Error:', err);
      setError(err.response?.data?.message || 'Failed to add user');
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => {
      return usersAPI.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowEditModal(false);
      setSelectedUser(null);
      resetForm();
      setError('');
    },
    onError: (err: any) => {
      console.error('[UpdateUser] Error:', err);
      setError(err.response?.data?.message || 'Failed to update user');
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: (userId: string) => {
      return usersAPI.delete(userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      console.error('[DeleteUser] Error:', err);
      alert(err.response?.data?.message || 'Failed to delete user');
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      password: '',
      role: 'super_admin',
      branchId: '',
      businessId: '',
    });
  };

  const openEditModal = (u: User) => {
    setSelectedUser(u);
    setFormData({
      name: u.name || '',
      email: u.email || '',
      phone: u.phone || '',
      password: '',
      role: u.role || 'counselor',
      branchId: u.branchId || '',
      businessId: u.businessId || '',
    });
    setShowEditModal(true);
    setError('');
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    
    const updateData: any = {
      name: formData.name,
      phone: formData.phone,
      isActive: true,
    };
    
    // Only include password if changed
    if (formData.password) {
      updateData.password = formData.password;
    }
    
    // For Master Admin editing Super Admin, allow business change
    if (isMasterAdmin && formData.businessId) {
      updateData.businessId = formData.businessId;
    }
    
    // For Super Admin, allow branch and role change
    if (!isMasterAdmin) {
      updateData.role = formData.role;
      updateData.branchId = formData.branchId || null;
    }
    
    updateUserMutation.mutate({ id: selectedUser.id, data: updateData });
  };

  const canCreateUser = hasPermission(user?.role as any, 'canCreateUser');

  const filteredUsers = users?.filter((u: User) =>
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleLabel = (role: string) => {
    return ALL_ROLES.find((r) => r.value === role)?.label || role;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">
            {isMasterAdmin ? 'Super Admin Management' : 'User Management'}
          </h1>
          <p className="text-dark-600 mt-1">
            {isMasterAdmin 
              ? 'Manage coaching institute owners (Super Admins)' 
              : 'Create and manage user accounts and roles'}
          </p>
        </div>
        {canCreateUser && (
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            {isMasterAdmin ? 'Add Super Admin' : 'Add User'}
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
            placeholder="Search by name or email..."
            className="flex-1 bg-transparent border-none focus:outline-none text-sm"
          />
        </div>
      </div>

      {usersLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Role
                  </th>
                  {isMasterAdmin && (
                    <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                      Business
                    </th>
                  )}
                  {!isMasterAdmin && (
                    <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                      Branch
                    </th>
                  )}
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredUsers?.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-dark-600">
                      No users found
                    </td>
                  </tr>
                ) : (
                  filteredUsers?.map((u: User, index: number) => (
                    <motion.tr
                      key={u.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-dark-900">{u.name}</p>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 text-sm text-dark-600">
                          <Mail className="w-4 h-4" />
                          {u.email}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                            ROLE_COLORS[u.role] || 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          <Badge className="w-3 h-3" />
                          {getRoleLabel(u.role)}
                        </span>
                      </td>
                      {isMasterAdmin && (
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1 text-sm text-dark-600">
                            <Building2 className="w-4 h-4" />
                            {u.business?.name || businesses?.find((b: any) => b.id === u.businessId)?.name || 'N/A'}
                          </div>
                        </td>
                      )}
                      {!isMasterAdmin && (
                        <td className="px-6 py-4">
                          <p className="text-sm text-dark-600">
                            {u.branch?.name || (u.branchId ? (branches?.find((b: any) => b.id === u.branchId)?.name || 'N/A') : '-')}
                          </p>
                        </td>
                      )}
                      <td className="px-6 py-4">
                        <div
                          className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                            u.isActive
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {canCreateUser && (
                            <>
                              <button
                                onClick={() => openEditModal(u)}
                                className="inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700 font-medium"
                              >
                                <Edit2 className="w-4 h-4" />
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm('Are you sure you want to delete this user?')) {
                                    deleteUserMutation.mutate(u.id);
                                  }
                                }}
                                disabled={deleteUserMutation.isPending}
                                className="inline-flex items-center gap-1 text-sm text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
                              >
                                <Trash2 className="w-4 h-4" />
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">
                {isMasterAdmin ? 'Add Super Admin' : 'Add New User'}
              </h3>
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
                addUserMutation.mutate(formData);
              }}
              className="space-y-4"
            >
              <div>
                <label className="label">Full Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  placeholder="John Doe"
                  required
                />
              </div>

              <div>
                <label className="label">Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input"
                  placeholder="john@example.com"
                  required
                />
              </div>

              <div>
                <label className="label">Password *</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="input"
                  placeholder="••••••••"
                  minLength={6}
                  required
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

              {/* Business selection for Master Admin */}
              {isMasterAdmin && (
                <div>
                  <label className="label">Coaching Institute *</label>
                  <select
                    value={formData.businessId}
                    onChange={(e) => setFormData({ ...formData, businessId: e.target.value })}
                    className="input"
                    required
                  >
                    <option value="">Select a coaching institute</option>
                    {businesses?.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-dark-500 mt-1">
                    Select which coaching institute this Super Admin will manage
                  </p>
                </div>
              )}

              <div>
                <label className="label">Role *</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="input"
                  required
                >
                  {availableRoles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                {isMasterAdmin && (
                  <p className="text-xs text-dark-500 mt-1">
                    As Master Admin, you can only create Super Admin users (Business Owners)
                  </p>
                )}
              </div>

              {/* Only show branch selection for branch-level roles */}
              {!isMasterAdmin && formData.role !== 'master_admin' && formData.role !== 'super_admin' && (
                <div>
                  <label className="label">Branch (Optional)</label>
                  <select
                    value={formData.branchId}
                    onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                    className="input"
                  >
                    <option value="">Select a branch</option>
                    {branches?.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                  disabled={addUserMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {addUserMutation.isPending ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">
                {isMasterAdmin ? 'Edit Super Admin' : 'Edit User'}
              </h3>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedUser(null);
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

            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="label">Full Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  placeholder="John Doe"
                  required
                />
              </div>

              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  className="input bg-gray-100"
                  disabled
                />
                <p className="text-xs text-dark-500 mt-1">Email cannot be changed</p>
              </div>

              <div>
                <label className="label">New Password (leave empty to keep current)</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="input"
                  placeholder="••••••••"
                  minLength={6}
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

              {/* Business selection for Master Admin editing Super Admin */}
              {isMasterAdmin && (
                <div>
                  <label className="label">Coaching Institute *</label>
                  <select
                    value={formData.businessId}
                    onChange={(e) => setFormData({ ...formData, businessId: e.target.value })}
                    className="input"
                    required
                  >
                    <option value="">Select a coaching institute</option>
                    {businesses?.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-dark-500 mt-1">
                    Change which coaching institute this Super Admin manages
                  </p>
                </div>
              )}

              {/* Role selection for Super Admin */}
              {!isMasterAdmin && (
                <div>
                  <label className="label">Role *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="input"
                    required
                  >
                    {availableRoles.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Branch selection for branch-level roles */}
              {!isMasterAdmin && formData.role !== 'master_admin' && formData.role !== 'super_admin' && (
                <div>
                  <label className="label">Branch</label>
                  <select
                    value={formData.branchId}
                    onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                    className="input"
                  >
                    <option value="">No branch assigned</option>
                    {branches?.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedUser(null);
                    setError('');
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateUserMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {updateUserMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
