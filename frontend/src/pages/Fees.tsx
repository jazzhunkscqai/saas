import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Search, X, DollarSign, Receipt, TrendingUp, Printer } from 'lucide-react';
import { feesAPI, studentsAPI } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { hasPermission } from '@/lib/permissions';
import { useSearchParams } from 'react-router-dom';
import PaymentReceipt from '@/components/PaymentReceipt';

const PAYMENT_MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
];

export default function Fees() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    studentId: '',
    amount: '',
    paymentMode: 'cash',
    transactionId: '',
    remarks: '',
  });
  const [error, setError] = useState('');
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Handle action query param from quick actions
  useEffect(() => {
    if (searchParams.get('action') === 'payment') {
      setShowPaymentModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => {
      const response = await feesAPI.getPayments();
      return response.data;
    },
  });

  const { data: students } = useQuery({
    queryKey: ['students'],
    queryFn: async () => {
      const response = await studentsAPI.getAll();
      return response.data;
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: (data: any) => {
      const payload = {
        studentId: data.studentId,
        amount: parseFloat(data.amount),
        paymentMode: data.paymentMode,
        transactionId: data.transactionId || undefined,
        remarks: data.remarks || undefined,
      };

      console.log('[RecordPayment] Sending payload:', payload);
      return feesAPI.recordPayment(payload);
    },
    onSuccess: (response: any) => {
      console.log('[RecordPayment] Success:', response.data);
      
      // Store the payment id for the receipt modal
      setSelectedPaymentId(response.data?.id);
      setShowReceiptModal(true);
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      
      // Close payment modal
      setShowPaymentModal(false);
      setFormData({
        studentId: '',
        amount: '',
        paymentMode: 'cash',
        transactionId: '',
        remarks: '',
      });
      setError('');
    },
    onError: (err: any) => {
      console.error('[RecordPayment] Error:', err);
      setError(err.response?.data?.message || 'Failed to record payment');
    },
  });

  const canRecordPayment = hasPermission(user?.role as any, 'canRecordPayment');

  const filteredPayments = payments?.filter((p: any) => {
    const student = students?.find((s: any) => s.id === p.studentId);
    return (
      student?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.receiptNumber.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const totalCollection = payments?.reduce((sum: number, p: any) => sum + Number(p.amount), 0) || 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Fees & Payments</h1>
          <p className="text-dark-600 mt-1">Manage fee collection and installments</p>
        </div>
        {canRecordPayment && (
          <button
            onClick={() => setShowPaymentModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Record Payment
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-dark-600 text-sm">Total Collection</p>
              <p className="text-2xl font-bold text-dark-900 mt-1">₹{Number(totalCollection).toLocaleString()}</p>
            </div>
            <DollarSign className="w-12 h-12 text-primary-500 opacity-20" />
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-dark-600 text-sm">Total Payments</p>
              <p className="text-2xl font-bold text-dark-900 mt-1">{payments?.length || 0}</p>
            </div>
            <Receipt className="w-12 h-12 text-green-500 opacity-20" />
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-dark-600 text-sm">Avg Payment</p>
              <p className="text-2xl font-bold text-dark-900 mt-1">
                ₹{payments?.length ? Math.round(totalCollection / payments.length).toLocaleString() : 0}
              </p>
            </div>
            <TrendingUp className="w-12 h-12 text-blue-500 opacity-20" />
          </div>
        </motion.div>
      </div>

      <div className="card mb-6">
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg">
          <Search className="w-5 h-5 text-dark-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by student name or receipt number..."
            className="flex-1 bg-transparent border-none focus:outline-none text-sm"
          />
        </div>
      </div>

      {paymentsLoading ? (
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
                    Receipt
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Student
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Mode
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredPayments?.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-dark-600">
                      No payments recorded
                    </td>
                  </tr>
                ) : (
                  filteredPayments?.map((p: any, index: number) => {
                    const student = students?.find((s: any) => s.id === p.studentId);
                    return (
                      <motion.tr
                        key={p.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-6 py-4">
                          <p className="text-sm font-semibold text-dark-900">{p.receiptNumber}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm text-dark-900">{student?.name}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-semibold text-green-600">₹{Number(p.amount).toLocaleString()}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                            {PAYMENT_MODES.find((m) => m.value === p.paymentMode)?.label || p.paymentMode}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm text-dark-600">
                            {new Date(p.createdAt).toLocaleDateString()}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => {
                              setSelectedPaymentId(p.id);
                              setShowReceiptModal(true);
                            }}
                            className="text-primary-600 hover:text-primary-700 text-sm font-medium flex items-center gap-1"
                          >
                            <Printer className="w-4 h-4" />
                            Print
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 w-full max-w-md"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Record Payment</h3>
              <button
                onClick={() => {
                  setShowPaymentModal(false);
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
                recordPaymentMutation.mutate(formData);
              }}
              className="space-y-4"
            >
              <div>
                <label className="label">Student *</label>
                <select
                  value={formData.studentId}
                  onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                  className="input"
                  required
                >
                  <option value="">Select a student</option>
                  {students?.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.enrollmentId})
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
                <label className="label">Payment Mode *</label>
                <select
                  value={formData.paymentMode}
                  onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                  className="input"
                  required
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Transaction ID (for online payments)</label>
                <input
                  type="text"
                  value={formData.transactionId}
                  onChange={(e) => setFormData({ ...formData, transactionId: e.target.value })}
                  className="input"
                  placeholder="Transaction ID"
                />
              </div>

              <div>
                <label className="label">Remarks</label>
                <textarea
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="input min-h-16 resize-none"
                  placeholder="Any additional notes..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowPaymentModal(false);
                    setError('');
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordPaymentMutation.isPending}
                  className="btn-primary flex-1"
                >
                  {recordPaymentMutation.isPending ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Receipt Modal */}
      {showReceiptModal && selectedPaymentId && (
        <PaymentReceipt
          paymentId={selectedPaymentId}
          onClose={() => {
            setShowReceiptModal(false);
            setSelectedPaymentId(null);
          }}
        />
      )}
    </div>
  );
}
