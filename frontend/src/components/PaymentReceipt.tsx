import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { X, Printer, CheckCircle } from 'lucide-react';
import { feesAPI } from '@/lib/api';

interface PaymentReceiptProps {
  paymentId: string;
  onClose: () => void;
}

const PAYMENT_MODES: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
  cheque: 'Cheque',
};

// Indian state codes for display
const STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (Old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
};

export default function PaymentReceipt({ paymentId, onClose }: PaymentReceiptProps) {
  const { data: receipt, isLoading, error } = useQuery({
    queryKey: ['receipt', paymentId],
    queryFn: async () => {
      const response = await feesAPI.getReceipt(paymentId);
      return response.data;
    },
  });

  const formatCurrency = (amount: number | null | undefined) => {
    if (amount === null || amount === undefined) return '₹0.00';
    return `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (date: string | Date) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const formatDateTime = (date: string | Date) => {
    const d = new Date(date);
    return `${formatDate(d)} ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  };

  const handlePrint = () => {
    const content = document.getElementById('receipt-print-content');
    const printWindow = window.open('', '', 'width=600,height=800');
    if (printWindow && content) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Payment Receipt - ${receipt?.payment?.receiptNumber || ''}</title>
            <style>
              * { margin: 0; padding: 0; box-sizing: border-box; }
              body { 
                font-family: 'Segoe UI', Arial, sans-serif; 
                padding: 20px; 
                max-width: 500px; 
                margin: 0 auto;
                color: #111;
                line-height: 1.5;
              }
              .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 16px; margin-bottom: 16px; }
              .business-name { font-size: 18px; font-weight: bold; text-transform: uppercase; }
              .gst-number { font-size: 12px; color: #555; margin-top: 4px; }
              .branch-info { font-size: 11px; color: #555; margin-top: 8px; line-height: 1.4; }
              .receipt-title { 
                text-align: center; 
                background: #f5f5f5; 
                padding: 12px; 
                margin: 16px 0;
                border-radius: 4px;
              }
              .receipt-title h2 { font-size: 16px; font-weight: bold; }
              .receipt-title p { font-size: 11px; color: #666; margin-top: 2px; }
              .section { margin-bottom: 16px; }
              .section-title { 
                font-size: 11px; 
                font-weight: bold; 
                color: #666; 
                border-bottom: 1px dashed #ccc; 
                padding-bottom: 4px; 
                margin-bottom: 8px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
              }
              .row { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; }
              .row.highlight { background: #f9f9f9; padding: 6px 8px; margin: 4px -8px; border-radius: 4px; }
              .row .label { color: #555; }
              .row .value { font-weight: 500; text-align: right; }
              .row.total { font-weight: bold; font-size: 14px; border-top: 2px solid #000; padding-top: 8px; margin-top: 8px; }
              .row.total .value { color: #16a34a; }
              .gst-section { background: #fafafa; padding: 12px; border-radius: 4px; margin: 12px 0; }
              .installment-box { 
                background: #fef3c7; 
                border: 1px solid #f59e0b; 
                padding: 12px; 
                border-radius: 4px; 
                margin: 12px 0; 
              }
              .installment-box .title { font-weight: bold; font-size: 12px; color: #92400e; }
              .installment-box .details { font-size: 11px; color: #78350f; margin-top: 4px; }
              .footer { 
                border-top: 2px dashed #ccc; 
                padding-top: 16px; 
                margin-top: 20px; 
                text-align: center; 
                font-size: 10px; 
                color: #666;
                line-height: 1.6;
              }
              .footer .declaration { margin-bottom: 12px; }
              .footer .signature { 
                margin-top: 20px; 
                padding-top: 12px;
                border-top: 1px solid #ddd;
              }
              .branding {
                margin-top: 12px;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                font-size: 10px;
                color: #666;
              }
              .branding img {
                height: 16px;
                width: auto;
                opacity: 0.8;
              }
              /* Utility fallbacks to keep spacing/alignment consistent in print */
              .flex { display: flex; }
              .justify-between { justify-content: space-between; }
              .text-center { text-align: center; }
              .text-xs { font-size: 11px; }
              .text-sm { font-size: 12px; }
              .text-base { font-size: 14px; }
              .text-lg { font-size: 16px; }
              .font-medium { font-weight: 600; }
              .font-semibold { font-weight: 600; }
              .font-bold { font-weight: 700; }
              .uppercase { text-transform: uppercase; }
              .rounded-lg { border-radius: 8px; }
              .border { border: 1px solid #d1d5db; }
              .border-amber-400 { border-color: #fbbf24; }
              .border-dark-900 { border-color: #111827; }
              .bg-gray-50 { background: #f9fafb; }
              .bg-gray-100 { background: #f3f4f6; }
              .bg-amber-50 { background: #fffbeb; }
              .p-3 { padding: 12px; }
              .p-4 { padding: 16px; }
              .py-1 { padding-top: 4px; padding-bottom: 4px; }
              .py-2 { padding-top: 8px; padding-bottom: 8px; }
              .py-3 { padding-top: 12px; padding-bottom: 12px; }
              .py-4 { padding-top: 16px; padding-bottom: 16px; }
              .pb-4 { padding-bottom: 16px; }
              .pt-3 { padding-top: 12px; }
              .pt-4 { padding-top: 16px; }
              .mt-1 { margin-top: 4px; }
              .mt-2 { margin-top: 8px; }
              .mt-3 { margin-top: 12px; }
              .mt-4 { margin-top: 16px; }
              .mt-6 { margin-top: 24px; }
              .mb-2 { margin-bottom: 8px; }
              .mb-3 { margin-bottom: 12px; }
              .mb-4 { margin-bottom: 16px; }
              .text-dark-400 { color: #9ca3af; }
              .text-dark-500 { color: #6b7280; }
              .text-dark-600 { color: #4b5563; }
              .text-dark-900 { color: #111827; }
              .text-green-600 { color: #16a34a; }
              .text-amber-800 { color: #92400e; }
              .text-amber-900 { color: #78350f; }
              .mono { font-family: 'Courier New', monospace; }
              @media print {
                body { padding: 10px; }
                .no-print { display: none; }
              }
            </style>
          </head>
          <body>
            ${content.innerHTML}
          </body>
        </html>
      `);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  };

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500 mx-auto"></div>
          <p className="text-dark-600 mt-4">Loading receipt...</p>
        </div>
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8 max-w-md">
          <p className="text-red-600 mb-4">Failed to load receipt</p>
          <button onClick={onClose} className="btn-primary w-full">Close</button>
        </div>
      </div>
    );
  }

  const { business, branch, payment, student, nextInstallment } = receipt;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header with actions */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <span className="font-semibold text-dark-900">Payment Receipt</span>
          </div>
          <button onClick={onClose} className="text-dark-400 hover:text-dark-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable receipt content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div id="receipt-print-content">
            {/* Business Header */}
            <div className="header text-center border-b-2 border-dark-900 pb-4 mb-4">
              <div className="business-name text-lg font-bold uppercase">{business?.name || 'Business Name'}</div>
              {business?.gstNumber && (
                <div className="gst-number text-xs text-dark-500 mt-1">(GSTIN: {business.gstNumber})</div>
              )}
              {branch && (
                <div className="branch-info text-xs text-dark-500 mt-2 leading-relaxed">
                  <div className="font-medium">Branch: {branch.name}</div>
                  {branch.address && <div>{branch.address}</div>}
                  {(branch.city || branch.pincode) && (
                    <div>{[branch.city, branch.pincode].filter(Boolean).join(' – ')}</div>
                  )}
                  {branch.phone && <div>Contact: {branch.phone}</div>}
                </div>
              )}
            </div>

            {/* Receipt Title */}
            <div className="receipt-title bg-gray-100 text-center py-3 rounded-lg mb-4">
              <h2 className="text-base font-bold">PAYMENT RECEIPT</h2>
              <p className="text-xs text-dark-500">Fee Payment Confirmation</p>
            </div>

            {/* Receipt Details */}
            <div className="section mb-4">
              <div className="flex justify-between text-sm py-1">
                <span className="text-dark-500">Receipt Number:</span>
                <span className="font-semibold mono">{payment?.receiptNumber}</span>
              </div>
              <div className="flex justify-between text-sm py-1">
                <span className="text-dark-500">Student ID:</span>
                <span className="font-semibold mono text-xs">{student?.enrollmentId || 'N/A'}</span>
              </div>
              <div className="flex justify-between text-sm py-1">
                <span className="text-dark-500">Student Name:</span>
                <span className="font-semibold">{student?.name || 'N/A'}</span>
              </div>
              <div className="flex justify-between text-sm py-1">
                <span className="text-dark-500">Payment Date:</span>
                <span className="font-semibold">{formatDateTime(payment?.createdAt)}</span>
              </div>
              <div className="flex justify-between text-sm py-1">
                <span className="text-dark-500">Payment Mode:</span>
                <span className="font-semibold">{PAYMENT_MODES[payment?.paymentMode] || payment?.paymentMode}</span>
              </div>
              {payment?.transactionId && (
                <div className="flex justify-between text-sm py-1">
                  <span className="text-dark-500">Transaction ID:</span>
                  <span className="font-semibold mono text-xs">{payment.transactionId}</span>
                </div>
              )}
            </div>

            {/* Fee & Tax Details */}
            <div className="section mb-4">
              <div className="section-title text-xs font-bold text-dark-500 border-b border-dashed border-gray-300 pb-1 mb-2 uppercase tracking-wide">
                Fee & Tax Details
              </div>
              
              <div className="gst-section bg-gray-50 p-3 rounded-lg">
                {payment?.taxableAmount && (
                  <div className="flex justify-between text-sm py-1">
                    <span className="text-dark-500">Taxable Amount:</span>
                    <span className="font-medium">{formatCurrency(payment.taxableAmount)}</span>
                  </div>
                )}
                
                {payment?.isInterState ? (
                  // IGST for inter-state
                  payment?.igstAmount > 0 && (
                    <div className="flex justify-between text-sm py-1">
                      <span className="text-dark-500">IGST @ {payment.gstRate}%:</span>
                      <span className="font-medium">{formatCurrency(payment.igstAmount)}</span>
                    </div>
                  )
                ) : (
                  // CGST + SGST for intra-state
                  <>
                    {payment?.cgstAmount > 0 && (
                      <div className="flex justify-between text-sm py-1">
                        <span className="text-dark-500">CGST @ {(payment.gstRate || 18) / 2}%:</span>
                        <span className="font-medium">{formatCurrency(payment.cgstAmount)}</span>
                      </div>
                    )}
                    {payment?.sgstAmount > 0 && (
                      <div className="flex justify-between text-sm py-1">
                        <span className="text-dark-500">SGST @ {(payment.gstRate || 18) / 2}%:</span>
                        <span className="font-medium">{formatCurrency(payment.sgstAmount)}</span>
                      </div>
                    )}
                  </>
                )}

                {payment?.isInterState && payment?.placeOfSupply && (
                  <div className="flex justify-between text-xs py-1 mt-1 text-dark-400">
                    <span>Place of Supply:</span>
                    <span>{STATE_CODES[payment.placeOfSupply] || payment.placeOfSupply}</span>
                  </div>
                )}

                <div className="flex justify-between text-base py-2 mt-2 border-t-2 border-dark-900 font-bold">
                  <span>Total Amount Paid:</span>
                  <span className="text-green-600">{formatCurrency(payment?.amount)}</span>
                </div>
              </div>
            </div>

            {/* Installment Details (if partial payment) */}
            {payment?.isPartialPayment && (
              <div className="section mb-4">
                <div className="section-title text-xs font-bold text-dark-500 border-b border-dashed border-gray-300 pb-1 mb-2 uppercase tracking-wide">
                  Installment Details
                </div>
                
                <div className="installment-box bg-amber-50 border border-amber-400 p-3 rounded-lg">
                  <div className="flex justify-between text-sm py-1">
                    <span className="text-amber-800">Payment Type:</span>
                    <span className="font-semibold text-amber-900">{payment.paymentType}</span>
                  </div>
                  {nextInstallment && (
                    <div className="flex justify-between text-sm py-1">
                      <span className="text-amber-800">Next Installment Due:</span>
                      <span className="font-semibold text-amber-900">{formatDate(nextInstallment.dueDate)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm py-1">
                    <span className="text-amber-800">Pending Amount:</span>
                    <span className="font-bold text-amber-900">{formatCurrency(payment.pendingAmount)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Remarks */}
            {payment?.remarks && (
              <div className="section mb-4">
                <div className="section-title text-xs font-bold text-dark-500 border-b border-dashed border-gray-300 pb-1 mb-2 uppercase tracking-wide">
                  Remarks
                </div>
                <p className="text-sm text-dark-600">{payment.remarks}</p>
              </div>
            )}

            {/* Footer */}
            <div className="footer border-t-2 border-dashed border-gray-300 pt-4 mt-6 text-center text-xs text-dark-500">
              <div className="declaration mb-3">
                <p>This is a computer-generated receipt and does not</p>
                <p>require a physical signature.</p>
              </div>
              <div className="mb-3">
                <p className="font-medium">Thank you for your payment.</p>
                <p>Please keep this receipt for your records.</p>
              </div>
              <div className="signature mt-4 pt-3 border-t border-gray-200">
                <p className="italic">Authorized Signatory</p>
                <p className="font-medium">({business?.name || 'Institute Name'})</p>
              </div>
              <div className="branding mt-3 text-center text-[10px] text-dark-400 flex items-center justify-center gap-2">
                <span>Powered by</span>
                <img src="/logo.png" alt="unifyed" className="h-4 w-auto opacity-80" />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 px-6 py-4 border-t bg-gray-50">
          <button
            onClick={handlePrint}
            className="btn-primary flex-1 flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
          <button
            onClick={onClose}
            className="btn-secondary flex-1"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
