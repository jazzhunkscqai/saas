import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Search, X, TrendingDown, FileText } from 'lucide-react';
import { expensesAPI } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { hasPermission } from '@/lib/permissions';
import { useSearchParams } from 'react-router-dom';

const EXPENSE_CATEGORIES = [
  { value: 'salary', label: 'Salary' },
  { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'materials', label: 'Materials' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'travel', label: 'Travel' },
  { value: 'miscellaneous', label: 'Miscellaneous' },
];

export default function Expenses() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    category: 'miscellaneous',
    amount: '',
    description: '',
    expenseDate: new Date().toISOString().split('T')[0],
    billNumber: '',
    vendorName: '',
  });
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Handle action query param from quick actions
  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setShowAddModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data: expenses, isLoading: expensesLoading } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => {
      const response = await expensesAPI.getAll();
      return response.data;
    },
  });

  // Note: branches query removed - not currently used

  const addExpenseMutation = useMutation({
    mutationFn: (data: any) => {
      const payload = {
        category: data.category,
        amount: parseFloat(data.amount),
        description: data.description || undefined,
        expenseDate: data.expenseDate,
        billNumber: data.billNumber || undefined,
        vendorName: data.vendorName || undefined,
      };

      console.log('[AddExpense] Sending payload:', payload);
      return expensesAPI.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      setShowAddModal(false);
      setFormData({
        category: 'miscellaneous',
        amount: '',
        description: '',
        expenseDate: new Date().toISOString().split('T')[0],
        billNumber: '',
        vendorName: '',
      });
      setError('');
    },
    onError: (err: any) => {
      console.error('[AddExpense] Error:', err);
      setError(err.response?.data?.message || 'Failed to add expense');
    },
  });

  const canAddExpense = hasPermission(user?.role as any, 'canAddExpense');

  const filteredExpenses = expenses?.filter((e: any) =>
    e.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.vendorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.billNumber?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalExpenses = expenses?.reduce((sum: number, e: any) => sum + Number(e.amount), 0) || 0;
  const categoryTotals = expenses?.reduce((acc: Record<string, number>, e: any) => {
    acc[e.category] = (acc[e.category] || 0) + Number(e.amount);
    return acc;
  }, {} as Record<string, number>) || {};

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Expenses</h1>
          <p className="text-dark-600 mt-1">Track and manage business expenses</p>
        </div>
        {canAddExpense && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Expense
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-dark-600 text-sm">Total Expenses</p>
              <p className="text-3xl font-bold text-dark-900 mt-1">₹{Number(totalExpenses).toLocaleString()}</p>
            </div>
            <TrendingDown className="w-12 h-12 text-red-500 opacity-20" />
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-dark-600 text-sm">Total Entries</p>
              <p className="text-3xl font-bold text-dark-900 mt-1">{expenses?.length || 0}</p>
            </div>
            <FileText className="w-12 h-12 text-blue-500 opacity-20" />
          </div>
        </motion.div>
      </div>

      {/* Category Breakdown */}
      {Object.keys(categoryTotals).length > 0 && (
        <div className="card mb-6">
          <h3 className="font-bold text-dark-900 mb-4">Expense by Category</h3>
          <div className="space-y-3">
            {Object.entries(categoryTotals).map(([category, total]) => {
              const categoryLabel = EXPENSE_CATEGORIES.find((c) => c.value === category)?.label || category;
              const percentage = (Number(total) / totalExpenses) * 100;
              return (
                <div key={category}>
                  <div className="flex justify-between mb-1">
                    <span className="text-sm font-semibold text-dark-900">{categoryLabel}</span>
                    <span className="text-sm font-semibold text-dark-600">₹{Number(total).toLocaleString()} ({Math.round(percentage)}%)</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card mb-6">
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg">
          <Search className="w-5 h-5 text-dark-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by category, vendor, or bill number..."
            className="flex-1 bg-transparent border-none focus:outline-none text-sm"
          />
        </div>
      </div>

      {expensesLoading ? (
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
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Vendor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Bill Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Description
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredExpenses?.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-dark-600">
                      No expenses recorded
                    </td>
                  </tr>
                ) : (
                  filteredExpenses?.map((e: any, index: number) => (
                    <motion.tr
                      key={e.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-medium bg-orange-100 text-orange-800 rounded">
                          {EXPENSE_CATEGORIES.find((c) => c.value === e.category)?.label || e.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-dark-900">{e.vendorName || '-'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-red-600">₹{Number(e.amount).toLocaleString()}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-dark-600">{e.billNumber || '-'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-dark-600">
                          {new Date(e.expenseDate).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-dark-600 truncate max-w-xs">{e.description || '-'}</p>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Add New Expense</h3>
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
                addExpenseMutation.mutate(formData);
              }}
              className="space-y-4"
            >
              <div>
                <label className="label">Category *</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="input"
                  required
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Amount (₹) *</label>
                <input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="input"
                  placeholder="0.00"
                  step="0.01"
                  required
                />
              </div>

              <div>
                <label className="label">Expense Date *</label>
                <input
                  type="date"
                  value={formData.expenseDate}
                  onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                  className="input"
                  required
                />
              </div>

              <div>
                <label className="label">Vendor Name</label>
                <input
                  type="text"
                  value={formData.vendorName}
                  onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                  className="input"
                  placeholder="Vendor or supplier name"
                />
              </div>

              <div>
                <label className="label">Bill Number</label>
                <input
                  type="text"
                  value={formData.billNumber}
                  onChange={(e) => setFormData({ ...formData, billNumber: e.target.value })}
                  className="input"
                  placeholder="Bill or invoice number"
                />
              </div>

              <div>
                <label className="label">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input min-h-16 resize-none"
                  placeholder="Additional details about this expense..."
                />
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
                  disabled={addExpenseMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {addExpenseMutation.isPending ? 'Adding...' : 'Add Expense'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
