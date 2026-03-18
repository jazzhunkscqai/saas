import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentsAPI, feesAPI } from '@/lib/api';
import PaymentReceipt from '@/components/PaymentReceipt';
import { ArrowLeft, User, Phone, Mail, Calendar, Plus, X, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useState } from 'react';

const PAYMENT_MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
];

export default function StudentDetails() {
  const { id } = useParams();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState('');
  const [formData, setFormData] = useState({
    amount: '',
    paymentMode: 'cash',
    transactionId: '',
    remarks: '',
  });
  const queryClient = useQueryClient();

  console.log('[StudentDetails] ID from params:', id);

  const { data: student, isLoading, error, isError } = useQuery({
    queryKey: ['student', id],
    queryFn: async () => {
      console.log('[StudentDetails] Fetching student with ID:', id);
      const response = await studentsAPI.getOne(id!);
      console.log('[StudentDetails] Response:', response.data);
      return response.data;
    },
    enabled: !!id,
  });

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ['studentPayments', id],
    queryFn: async () => {
      const response = await feesAPI.getPayments();
      // Filter payments for this specific student
      return response.data.filter((p: any) => p.studentId === id);
    },
    enabled: !!id,
  });

  const recordPaymentMutation = useMutation({
    mutationFn: (data: any) => {
      const payload = {
        studentId: id,
        amount: parseFloat(data.amount),
        paymentMode: data.paymentMode,
        transactionId: data.transactionId || undefined,
        remarks: data.remarks || undefined,
      };
      return feesAPI.recordPayment(payload);
    },
    onSuccess: (response: any) => {
      setSelectedPaymentId(response.data?.id);
      setShowReceiptModal(true);
      setShowPaymentModal(false);
      queryClient.invalidateQueries({ queryKey: ['student', id] });
      queryClient.invalidateQueries({ queryKey: ['studentPayments', id] });
      setFormData({
        amount: '',
        paymentMode: 'cash',
        transactionId: '',
        remarks: '',
      });
      setPaymentError('');
    },
    onError: (err: any) => {
      setPaymentError(err.response?.data?.message || 'Failed to record payment');
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600 mb-4">Failed to load student data</p>
        <p className="text-dark-600 text-sm mb-4">{(error as any)?.response?.data?.message || (error as any)?.message || 'Unknown error'}</p>
        <Link to="/app/students" className="btn-primary">
          Back to Students
        </Link>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="text-center py-12">
        <p className="text-dark-600 mb-4">Student not found</p>
        <Link to="/app/students" className="btn-primary">
          Back to Students
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Link to="/app/students" className="inline-flex items-center gap-2 text-primary-600 mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back to Students
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="card">
            <div className="text-center">
              <div className="w-20 h-20 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <User className="w-10 h-10 text-primary-600" />
              </div>
              <h2 className="text-xl font-bold text-dark-900">{student?.name}</h2>
              <p className="text-sm text-primary-600 font-mono font-semibold">{student?.enrollmentId}</p>
              <p className="text-sm text-dark-600 mt-1">{student?.class}</p>
            </div>
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <Phone className="w-4 h-4 text-dark-400" />
                <span className="text-dark-900">{student?.phone}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Mail className="w-4 h-4 text-dark-400" />
                <span className="text-dark-900">{student?.email || 'N/A'}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Calendar className="w-4 h-4 text-dark-400" />
                <span className="text-dark-900">
                  Enrolled: {new Date(student?.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
            
            {/* Payment Button */}
            <button
              onClick={() => setShowPaymentModal(true)}
              className="btn-primary w-full mt-6 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Record Payment
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="card">
            <h3 className="text-lg font-bold text-dark-900 mb-4">Fee Details</h3>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div>
                <p className="text-sm text-dark-600">Total Fee</p>
                <p className="text-2xl font-bold text-dark-900">
                  ₹{Number(student?.totalFee || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-dark-600">Paid Amount</p>
                <p className="text-2xl font-bold text-green-600">
                  ₹{Number(student?.paidAmount || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-dark-600">Remaining</p>
                <p className="text-2xl font-bold text-orange-600">
                  ₹{Number(Number(student?.totalFee || 0) - Number(student?.paidAmount || 0)).toLocaleString()}
                </p>
              </div>
            </div>
            
            {/* Progress Bar */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-dark-600">Payment Progress</span>
                <span className="text-sm font-semibold text-dark-900">
                  {Number(student?.totalFee || 0) > 0 
                    ? Math.round((Number(student?.paidAmount || 0) / Number(student?.totalFee || 1)) * 100)
                    : 0}%
                </span>
              </div>
              <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-green-500 to-green-600 rounded-full transition-all duration-300"
                  style={{
                    width: `${Number(student?.totalFee || 0) > 0 
                      ? Math.round((Number(student?.paidAmount || 0) / Number(student?.totalFee || 1)) * 100)
                      : 0}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>

          {/* Payment History */}
          <div className="card mt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-dark-900">Payment History</h3>
              {payments && payments.length > 0 && (
                <span className="text-xs font-medium px-2 py-1 bg-primary-100 text-primary-700 rounded-full">
                  {payments.length} payment{payments.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>

            {paymentsLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
              </div>
            ) : payments && payments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-dark-600 text-xs uppercase tracking-wider">
                        Receipt #
                      </th>
                      <th className="px-4 py-3 text-left font-semibold text-dark-600 text-xs uppercase tracking-wider">
                        Amount
                      </th>
                      <th className="px-4 py-3 text-left font-semibold text-dark-600 text-xs uppercase tracking-wider">
                        Mode
                      </th>
                      <th className="px-4 py-3 text-left font-semibold text-dark-600 text-xs uppercase tracking-wider">
                        Date
                      </th>
                      <th className="px-4 py-3 text-left font-semibold text-dark-600 text-xs uppercase tracking-wider">
                        Remarks
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {payments.map((payment: any, index: number) => (
                      <motion.tr
                        key={payment.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-4 py-3 font-semibold text-dark-900">
                          {payment.receiptNumber}
                        </td>
                        <td className="px-4 py-3 font-semibold text-green-600">
                          ₹{Number(payment.amount).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                            {PAYMENT_MODES.find((m) => m.value === payment.paymentMode)?.label || payment.paymentMode}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-dark-600">
                          {new Date(payment.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-dark-600 text-xs">
                          {payment.remarks || '-'}
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-dark-600 py-8 text-center">No payments recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Payment Modal */}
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
                  setPaymentError('');
                }}
                className="text-dark-400 hover:text-dark-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {paymentError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
                {paymentError}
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
                    setPaymentError('');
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
