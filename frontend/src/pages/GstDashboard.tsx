import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, FileCheck2, Shield } from 'lucide-react';
import { gstAPI } from '@/lib/api';
import { useAuthStore, UserRole } from '@/stores/authStore';
import { motion } from 'framer-motion';

interface GstStatement {
  id: string;
  month: number;
  year: number;
  status: 'PENDING' | 'FILED';
  totalGST: string | number;
  totalTaxableAmount: string | number;
  totalCGST: string | number;
  totalSGST: string | number;
  totalIGST: string | number;
  filedDate?: string;
  filedByUserId?: string;
  acknowledgementNo?: string;
}

function monthLabel(month: number, year: number) {
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export default function GstDashboard() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [marking, setMarking] = useState<{ month: number; year: number } | null>(null);
  const [filePayload, setFilePayload] = useState({ filedDate: '', acknowledgementNo: '', attachmentUrl: '' });
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.MASTER_ADMIN;

  const { data, isLoading, error } = useQuery({
    queryKey: ['gst', 'statements'],
    queryFn: async () => {
      const res = await gstAPI.listStatements();
      return res.data as GstStatement[];
    },
    enabled: isSuperAdmin,
  });

  const markFiledMutation = useMutation({
    mutationFn: async () => {
      if (!marking) return;
      await gstAPI.markFiled(marking.year, marking.month, {
        filedDate: filePayload.filedDate || undefined,
        acknowledgementNo: filePayload.acknowledgementNo || undefined,
        attachmentUrl: filePayload.attachmentUrl || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gst', 'statements'] });
      setMarking(null);
      setFilePayload({ filedDate: '', acknowledgementNo: '', attachmentUrl: '' });
    },
  });

  const latestPending = useMemo(() => {
    if (!data || data.length === 0) return null;
    return data.find((d) => d.status === 'PENDING');
  }, [data]);

  const generateMutation = useMutation({
    mutationFn: async (params: { month: number; year: number }) => {
      await gstAPI.generateStatement(params.year, params.month);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gst', 'statements'] }),
  });

  const downloadFile = async (year: number, month: number, type: 'pdf' | 'xlsx') => {
    const res = type === 'pdf' ? await gstAPI.downloadPdf(year, month) : await gstAPI.downloadXlsx(year, month);
    const blob = new Blob([res.data], { type: type === 'pdf' ? 'text/html' : 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = type === 'pdf' ? `GST_Statement_${year}-${month}.pdf` : `GST_Statement_${year}-${month}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  if (!isSuperAdmin) {
    return (
      <div className="card p-6 text-center">
        <Shield className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <p className="text-lg font-semibold text-dark-900">Access restricted</p>
        <p className="text-sm text-dark-600 mt-2">GST dashboard is available only for Super Admin.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (error) {
    return <p className="text-red-600">Failed to load GST statements</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">GST Dashboard</h1>
          <p className="text-dark-600">Monthly GST statements & filing</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => generateMutation.mutate({ month: currentMonth, year: currentYear })}
            className="btn-primary"
            disabled={generateMutation.isPending}
          >
            {generateMutation.isPending ? 'Generating...' : `Generate ${monthLabel(currentMonth, currentYear)}`}
          </button>
        </div>
      </div>

      {latestPending && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg flex items-center gap-3">
          <AlertTriangle className="w-5 h-5" />
          <div>
            <p className="font-semibold">GST for {monthLabel(latestPending.month, latestPending.year)} is pending. Please file GST.</p>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">Month</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">Total GST</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-dark-600 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {data?.length ? (
                data.map((s) => (
                  <tr key={`${s.year}-${s.month}`} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold text-dark-900">{monthLabel(s.month, s.year)}</td>
                    <td className="px-4 py-3 text-dark-800 font-semibold">₹{Number(s.totalGST || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      {s.status === 'FILED' ? (
                        <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full flex items-center gap-1 w-fit">
                          <CheckCircle2 className="w-4 h-4" />
                          Filed
                        </span>
                      ) : (
                        <span className="px-2 py-1 text-xs font-medium bg-amber-100 text-amber-800 rounded-full">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => downloadFile(s.year, s.month, 'pdf')}
                          className="btn-secondary btn-sm inline-flex items-center gap-1"
                        >
                          <Download className="w-4 h-4" /> PDF
                        </button>
                        <button
                          onClick={() => downloadFile(s.year, s.month, 'xlsx')}
                          className="btn-secondary btn-sm inline-flex items-center gap-1"
                        >
                          <Download className="w-4 h-4" /> Excel
                        </button>
                        {s.status === 'PENDING' && (
                          <button
                            onClick={() => setMarking({ month: s.month, year: s.year })}
                            className="btn-primary btn-sm inline-flex items-center gap-1"
                          >
                            <FileCheck2 className="w-4 h-4" /> Mark as Filed
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-dark-600">
                    No GST statements yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {marking && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold">Mark as Filed</h3>
                <p className="text-sm text-dark-600">{monthLabel(marking.month, marking.year)}</p>
              </div>
              <button onClick={() => setMarking(null)} className="text-dark-400 hover:text-dark-600">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="label">Filed Date</label>
                <input
                  type="date"
                  className="input"
                  value={filePayload.filedDate}
                  onChange={(e) => setFilePayload({ ...filePayload, filedDate: e.target.value })}
                />
              </div>
              <div>
                <label className="label">ARN / Acknowledgement #</label>
                <input
                  type="text"
                  className="input"
                  value={filePayload.acknowledgementNo}
                  onChange={(e) => setFilePayload({ ...filePayload, acknowledgementNo: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="label">Attachment URL (PDF)</label>
                <input
                  type="text"
                  className="input"
                  value={filePayload.attachmentUrl}
                  onChange={(e) => setFilePayload({ ...filePayload, attachmentUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button className="btn-secondary flex-1" onClick={() => setMarking(null)}>
                Cancel
              </button>
              <button
                className="btn-primary flex-1"
                onClick={() => markFiledMutation.mutate()}
                disabled={markFiledMutation.isPending}
              >
                {markFiledMutation.isPending ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
