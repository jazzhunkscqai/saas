import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  MessageCircle,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Send,
  Pause,
  Phone,
  Loader2,
  BarChart3,
  History,
  Settings,
  XCircle,
  Key,
  Shield,
  ExternalLink,
  Eye,
  EyeOff,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { whatsappAPI } from '@/lib/api';

type ConnectionStatus = 'disconnected' | 'connected' | 'failed';

interface WhatsAppStatus {
  status: ConnectionStatus;
  phoneNumber?: string;
  displayName?: string;
  lastConnectedAt?: string;
  messagesSentToday?: number;
  dailyMessageLimit?: number;
  isPaused?: boolean;
  pauseReason?: string;
  provider?: string;
  webhookVerifyToken?: string;
  phoneNumberId?: string;
  wabaId?: string;
}

interface MessageStats {
  totalSent: number;
  totalFailed: number;
  totalPending: number;
  todaySent: number;
  byType: Record<string, number>;
}

interface CloudApiCredentials {
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
  webhookVerifyToken?: string;
  displayName?: string;
  phoneNumber?: string;
}

export default function WhatsAppSettings() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'connection' | 'stats' | 'logs'>('connection');
  const [showAccessToken, setShowAccessToken] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  
  // Form state for Cloud API credentials
  const [credentials, setCredentials] = useState<CloudApiCredentials>({
    phoneNumberId: '',
    wabaId: '',
    accessToken: '',
    webhookVerifyToken: '',
    displayName: '',
    phoneNumber: '',
  });

  // Fetch connection status
  const { data: statusData } = useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: async () => {
      const res = await whatsappAPI.getStatus();
      return res.data as WhatsAppStatus;
    },
    refetchInterval: 30000, // Check status every 30 seconds
  });

  // Fetch message stats
  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['whatsapp-stats'],
    queryFn: async () => {
      const res = await whatsappAPI.getStats();
      return res.data.data as MessageStats;
    },
    enabled: activeTab === 'stats',
  });

  // Fetch message logs
  const [logsPage, setLogsPage] = useState(1);
  const [logsFilter, setLogsFilter] = useState<{
    status?: string;
    messageType?: string;
  }>({});

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['whatsapp-logs', logsPage, logsFilter],
    queryFn: async () => {
      const res = await whatsappAPI.getLogs({
        page: logsPage,
        limit: 20,
        ...logsFilter,
      });
      return res.data;
    },
    enabled: activeTab === 'logs',
  });

  // Configure Cloud API mutation
  const configureMutation = useMutation({
    mutationFn: (data: CloudApiCredentials) => whatsappAPI.configure(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-status'] });
      // Reset form
      setCredentials({
        phoneNumberId: '',
        wabaId: '',
        accessToken: '',
        webhookVerifyToken: '',
        displayName: '',
        phoneNumber: '',
      });
    },
  });

  // Validate credentials mutation
  const validateMutation = useMutation({
    mutationFn: (data: { phoneNumberId: string; accessToken: string }) =>
      whatsappAPI.validateCredentials(data),
  });

  // Disconnect mutation
  const disconnectMutation = useMutation({
    mutationFn: () => whatsappAPI.disconnect(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-status'] });
    },
  });

  // Resume mutation
  const resumeMutation = useMutation({
    mutationFn: () => whatsappAPI.resume(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-status'] });
    },
  });

  // Check health mutation
  const healthMutation = useMutation({
    mutationFn: () => whatsappAPI.checkHealth(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-status'] });
    },
  });

  const handleCopyToken = () => {
    if (statusData?.webhookVerifyToken) {
      navigator.clipboard.writeText(statusData.webhookVerifyToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  const handleValidate = async () => {
    if (!credentials.phoneNumberId || !credentials.accessToken) {
      return;
    }
    await validateMutation.mutateAsync({
      phoneNumberId: credentials.phoneNumberId,
      accessToken: credentials.accessToken,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credentials.phoneNumberId || !credentials.wabaId || !credentials.accessToken) {
      return;
    }
    await configureMutation.mutateAsync(credentials);
  };

  const getStatusColor = (status: ConnectionStatus) => {
    switch (status) {
      case 'connected':
        return 'text-green-500';
      case 'failed':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  const getStatusIcon = (status: ConnectionStatus) => {
    switch (status) {
      case 'connected':
        return <CheckCircle2 className="w-6 h-6 text-green-500" />;
      case 'failed':
        return <XCircle className="w-6 h-6 text-red-500" />;
      default:
        return <WifiOff className="w-6 h-6 text-gray-500" />;
    }
  };

  const getStatusText = (status: ConnectionStatus) => {
    switch (status) {
      case 'connected':
        return 'Connected';
      case 'failed':
        return 'Connection Failed';
      default:
        return 'Not Configured';
    }
  };

  const renderConnectionTab = () => (
    <div className="space-y-6">
      {/* Status Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <MessageCircle className="w-8 h-8 text-green-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-dark-900">
                WhatsApp Cloud API
              </h2>
              <p className="text-sm text-dark-600">
                Connect using Meta's official WhatsApp Business Cloud API
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {getStatusIcon(statusData?.status || 'disconnected')}
            <span className={`font-medium ${getStatusColor(statusData?.status || 'disconnected')}`}>
              {getStatusText(statusData?.status || 'disconnected')}
            </span>
          </div>
        </div>

        {/* Connected Info */}
        {statusData?.status === 'connected' && (
          <>
            <div className="bg-green-50 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-4">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Phone className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-dark-600">Connected Number</p>
                  <p className="font-semibold text-dark-900">
                    {statusData.phoneNumber ? `+${statusData.phoneNumber}` : 'N/A'}
                  </p>
                </div>
                {statusData.displayName && (
                  <div className="ml-6">
                    <p className="text-sm text-dark-600">Display Name</p>
                    <p className="font-semibold text-dark-900">
                      {statusData.displayName}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Webhook Info */}
            <div className="bg-blue-50 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Webhook Configuration
              </h4>
              <p className="text-sm text-blue-700 mb-3">
                Configure this webhook URL in your Meta Developer Console to receive message status updates.
              </p>
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-blue-600">Webhook URL</label>
                  <div className="flex items-center gap-2 bg-white rounded px-3 py-2 border border-blue-200">
                    <code className="text-sm text-dark-900 flex-1 font-mono">
                      {window.location.origin}/api/whatsapp/webhook
                    </code>
                    <button
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/api/whatsapp/webhook`)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-blue-600">Verify Token</label>
                  <div className="flex items-center gap-2 bg-white rounded px-3 py-2 border border-blue-200">
                    <code className="text-sm text-dark-900 flex-1 font-mono">
                      {statusData.webhookVerifyToken || 'Not set'}
                    </code>
                    <button
                      onClick={handleCopyToken}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      {copiedToken ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Rate Limit Info */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Send className="w-4 h-4 text-dark-500" />
                  <span className="text-sm text-dark-600">Messages Today</span>
                </div>
                <p className="text-2xl font-bold text-dark-900">
                  {statusData.messagesSentToday || 0}
                  <span className="text-sm font-normal text-dark-500">
                    {' '}/ {statusData.dailyMessageLimit || 1000}
                  </span>
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Settings className="w-4 h-4 text-dark-500" />
                  <span className="text-sm text-dark-600">Phone Number ID</span>
                </div>
                <p className="text-sm font-mono text-dark-900 truncate">
                  {statusData.phoneNumberId || 'N/A'}
                </p>
              </div>
            </div>

            {/* Action Buttons for Connected State */}
            <div className="flex gap-4">
              <button
                onClick={() => healthMutation.mutate()}
                disabled={healthMutation.isPending}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {healthMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                Check Health
              </button>
              <button
                onClick={() => disconnectMutation.mutate()}
                disabled={disconnectMutation.isPending}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {disconnectMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <WifiOff className="w-4 h-4" />
                )}
                Disconnect
              </button>
            </div>
          </>
        )}

        {/* Paused Warning */}
        {statusData?.isPaused && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-3">
              <Pause className="w-5 h-5 text-yellow-600" />
              <div className="flex-1">
                <p className="font-medium text-yellow-800">
                  Message Sending Paused
                </p>
                <p className="text-sm text-yellow-700">
                  {statusData.pauseReason || 'Sending was paused due to consecutive failures.'}
                </p>
              </div>
              <button
                onClick={() => resumeMutation.mutate()}
                disabled={resumeMutation.isPending}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50"
              >
                {resumeMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Resume'
                )}
              </button>
            </div>
          </div>
        )}

        {/* Configuration Form (when not connected) */}
        {(statusData?.status === 'disconnected' || statusData?.status === 'failed') && (
          <div className="border-t pt-6">
            <div className="flex items-start gap-2 bg-blue-50 rounded-lg p-4 mb-6">
              <AlertTriangle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-blue-800">
                <p className="font-medium mb-2">Prerequisites:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Create a Meta Developer account at{' '}
                    <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="underline inline-flex items-center gap-1">
                      developers.facebook.com <ExternalLink className="w-3 h-3" />
                    </a>
                  </li>
                  <li>Set up WhatsApp Business Account in Meta Business Manager</li>
                  <li>Create a System User with <code className="bg-blue-100 px-1 rounded">whatsapp_business_messaging</code> permission</li>
                  <li>Generate a permanent access token</li>
                </ol>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Phone Number ID *
                  </label>
                  <input
                    type="text"
                    value={credentials.phoneNumberId}
                    onChange={(e) => setCredentials(prev => ({ ...prev, phoneNumberId: e.target.value }))}
                    placeholder="e.g., 123456789012345"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  />
                  <p className="text-xs text-dark-500 mt-1">Found in WhatsApp Manager → Phone Numbers</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    WABA ID *
                  </label>
                  <input
                    type="text"
                    value={credentials.wabaId}
                    onChange={(e) => setCredentials(prev => ({ ...prev, wabaId: e.target.value }))}
                    placeholder="e.g., 123456789012345"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  />
                  <p className="text-xs text-dark-500 mt-1">WhatsApp Business Account ID</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-1">
                  Access Token *
                </label>
                <div className="relative">
                  <input
                    type={showAccessToken ? 'text' : 'password'}
                    value={credentials.accessToken}
                    onChange={(e) => setCredentials(prev => ({ ...prev, accessToken: e.target.value }))}
                    placeholder="Paste your permanent access token"
                    className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowAccessToken(!showAccessToken)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-dark-500 hover:text-dark-700"
                  >
                    {showAccessToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-dark-500 mt-1">System User permanent token with whatsapp_business_messaging permission</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Display Name (optional)
                  </label>
                  <input
                    type="text"
                    value={credentials.displayName}
                    onChange={(e) => setCredentials(prev => ({ ...prev, displayName: e.target.value }))}
                    placeholder="Your business name"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Phone Number (optional)
                  </label>
                  <input
                    type="text"
                    value={credentials.phoneNumber}
                    onChange={(e) => setCredentials(prev => ({ ...prev, phoneNumber: e.target.value }))}
                    placeholder="e.g., 919876543210"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Validation Result */}
              {validateMutation.data?.data && (
                <div className={`rounded-lg p-4 ${validateMutation.data.data.success ? 'bg-green-50' : 'bg-red-50'}`}>
                  <div className="flex items-center gap-2">
                    {validateMutation.data.data.success ? (
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600" />
                    )}
                    <span className={validateMutation.data.data.success ? 'text-green-800' : 'text-red-800'}>
                      {validateMutation.data.data.success ? 'Credentials are valid!' : 'Invalid credentials'}
                    </span>
                  </div>
                  {validateMutation.data.data.data?.phoneNumber && (
                    <p className="text-sm text-green-700 mt-2">
                      Phone: {validateMutation.data.data.data.phoneNumber} ({validateMutation.data.data.data.displayName})
                    </p>
                  )}
                </div>
              )}

              {/* Error Display */}
              {configureMutation.error && (
                <div className="bg-red-50 rounded-lg p-4">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-red-600" />
                    <span className="text-red-800">
                      {(configureMutation.error as any)?.response?.data?.message || 'Failed to configure WhatsApp'}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={handleValidate}
                  disabled={validateMutation.isPending || !credentials.phoneNumberId || !credentials.accessToken}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {validateMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Shield className="w-4 h-4" />
                  )}
                  Validate Credentials
                </button>

                <button
                  type="submit"
                  disabled={configureMutation.isPending || !credentials.phoneNumberId || !credentials.wabaId || !credentials.accessToken}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium"
                >
                  {configureMutation.isPending ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Key className="w-5 h-5" />
                  )}
                  Configure WhatsApp Cloud API
                </button>
              </div>
            </form>
          </div>
        )}
      </motion.div>
    </div>
  );

  const renderStatsTab = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card"
    >
      <h3 className="text-lg font-semibold text-dark-900 mb-6">Message Statistics</h3>
      
      {statsLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : statsData ? (
        <div className="space-y-6">
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-green-50 rounded-lg p-4">
              <p className="text-sm text-dark-600 mb-1">Total Sent</p>
              <p className="text-2xl font-bold text-green-600">{statsData.totalSent}</p>
            </div>
            <div className="bg-red-50 rounded-lg p-4">
              <p className="text-sm text-dark-600 mb-1">Total Failed</p>
              <p className="text-2xl font-bold text-red-600">{statsData.totalFailed}</p>
            </div>
            <div className="bg-yellow-50 rounded-lg p-4">
              <p className="text-sm text-dark-600 mb-1">Pending</p>
              <p className="text-2xl font-bold text-yellow-600">{statsData.totalPending}</p>
            </div>
            <div className="bg-blue-50 rounded-lg p-4">
              <p className="text-sm text-dark-600 mb-1">Sent Today</p>
              <p className="text-2xl font-bold text-blue-600">{statsData.todaySent}</p>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-medium text-dark-700 mb-3">Messages by Type</h4>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(statsData.byType).map(([type, count]) => (
                <div key={type} className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2">
                  <span className="text-sm text-dark-600 capitalize">
                    {type.replace(/_/g, ' ')}
                  </span>
                  <span className="font-semibold text-dark-900">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-center text-dark-500 py-8">No statistics available</p>
      )}
    </motion.div>
  );

  const renderLogsTab = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-dark-900">Message Logs</h3>
        
        <div className="flex gap-3">
          <select
            value={logsFilter.status || ''}
            onChange={(e) => setLogsFilter(prev => ({ ...prev, status: e.target.value || undefined }))}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">All Status</option>
            <option value="queued">Queued</option>
            <option value="pending">Pending</option>
            <option value="sent">Sent</option>
            <option value="delivered">Delivered</option>
            <option value="read">Read</option>
            <option value="failed">Failed</option>
          </select>
          
          <select
            value={logsFilter.messageType || ''}
            onChange={(e) => setLogsFilter(prev => ({ ...prev, messageType: e.target.value || undefined }))}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">All Types</option>
            <option value="fee_received">Fee Received</option>
            <option value="admission_confirmed">Admission Confirmed</option>
            <option value="follow_up">Follow Up</option>
            <option value="broadcast">Broadcast</option>
            <option value="custom">Custom</option>
          </select>
        </div>
      </div>

      {logsLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : logsData?.data?.length > 0 ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Recipient</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Message</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Sent At</th>
                </tr>
              </thead>
              <tbody>
                {logsData.data.map((log: any) => (
                  <tr key={log.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium text-dark-900">{log.recipientName || 'Unknown'}</p>
                        <p className="text-xs text-dark-500">{log.recipientPhone}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="capitalize text-dark-700">{log.messageType?.replace(/_/g, ' ')}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        log.status === 'sent' || log.status === 'delivered' || log.status === 'read'
                          ? 'bg-green-100 text-green-800'
                          : log.status === 'failed'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-dark-600">
                      {log.messageBody?.substring(0, 50)}...
                    </td>
                    <td className="py-3 px-4 text-dark-500">
                      {log.sentAt ? new Date(log.sentAt).toLocaleString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-4 pt-4 border-t">
            <p className="text-sm text-dark-500">
              Showing {(logsPage - 1) * 20 + 1} to {Math.min(logsPage * 20, logsData.total)} of {logsData.total}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setLogsPage(p => Math.max(1, p - 1))}
                disabled={logsPage === 1}
                className="px-3 py-1 border rounded disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setLogsPage(p => p + 1)}
                disabled={logsPage * 20 >= logsData.total}
                className="px-3 py-1 border rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      ) : (
        <p className="text-center text-dark-500 py-8">No message logs found</p>
      )}
    </motion.div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">WhatsApp Settings</h1>
          <p className="text-dark-600">Configure and manage WhatsApp Cloud API integration</p>
        </div>
      </div>

      {/* Not Configured Warning Banner */}
      {statusData?.status !== 'connected' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-amber-800">WhatsApp Not Configured</h3>
            <p className="text-sm text-amber-700 mt-1">
              Automated messages (fee receipts, admission confirmations, follow-up reminders) will not be sent 
              until WhatsApp Cloud API is configured. Please set up your credentials below to enable messaging features.
            </p>
          </div>
        </motion.div>
      )}

      {/* Tabs */}
      <div className="flex gap-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('connection')}
          className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
            activeTab === 'connection'
              ? 'border-green-600 text-green-600'
              : 'border-transparent text-dark-600 hover:text-dark-900'
          }`}
        >
          <Settings className="w-4 h-4" />
          Connection
        </button>
        <button
          onClick={() => statusData?.status === 'connected' && setActiveTab('stats')}
          disabled={statusData?.status !== 'connected'}
          className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
            activeTab === 'stats'
              ? 'border-green-600 text-green-600'
              : statusData?.status !== 'connected'
                ? 'border-transparent text-gray-400 cursor-not-allowed'
                : 'border-transparent text-dark-600 hover:text-dark-900'
          }`}
          title={statusData?.status !== 'connected' ? 'Configure WhatsApp first to view statistics' : ''}
        >
          <BarChart3 className="w-4 h-4" />
          Statistics
          {statusData?.status !== 'connected' && <WifiOff className="w-3 h-3 ml-1" />}
        </button>
        <button
          onClick={() => statusData?.status === 'connected' && setActiveTab('logs')}
          disabled={statusData?.status !== 'connected'}
          className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
            activeTab === 'logs'
              ? 'border-green-600 text-green-600'
              : statusData?.status !== 'connected'
                ? 'border-transparent text-gray-400 cursor-not-allowed'
                : 'border-transparent text-dark-600 hover:text-dark-900'
          }`}
          title={statusData?.status !== 'connected' ? 'Configure WhatsApp first to view message logs' : ''}
        >
          <History className="w-4 h-4" />
          Message Logs
          {statusData?.status !== 'connected' && <WifiOff className="w-3 h-3 ml-1" />}
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'connection' && renderConnectionTab()}
      {activeTab === 'stats' && renderStatsTab()}
      {activeTab === 'logs' && renderLogsTab()}
    </div>
  );
}
