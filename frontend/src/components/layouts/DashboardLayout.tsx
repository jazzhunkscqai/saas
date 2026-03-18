import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  DollarSign,
  CheckCircle,
  Building2,
  UserCog,
  Package,
  Receipt,
  Menu,
  X,
  LogOut,
  Bell,
  AlertCircle,
  Clock,
  MessageSquare,
  MessageCircle,
  Settings,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuthStore, UserRole } from '@/stores/authStore';
import { hasPermission, getRoleLabel, getRoleBadgeColor } from '@/lib/permissions';
import { notificationsAPI, chatAPI, whatsappAPI } from '@/lib/api';

const logo = '/logo.png';

const getMenuItems = (userRole?: string) => [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/app/dashboard', permission: 'canViewDashboard' },
  { icon: Building2, label: 'Coaching Institutes', path: '/app/businesses', permission: 'canViewAllBusinesses' },
  { icon: UserPlus, label: 'Leads & Walk-ins', path: '/app/leads', permission: 'canViewLeads' },
  { icon: Users, label: 'Students', path: '/app/students', permission: 'canViewStudents' },
  { icon: DollarSign, label: 'Fees & Payments', path: '/app/fees', permission: 'canViewFees' },
  { icon: CheckCircle, label: 'Approvals', path: '/app/approvals', permission: 'canViewApprovals' },
  { icon: Building2, label: 'Branches', path: '/app/branches', permission: 'canViewBranches' },
  { icon: UserCog, label: userRole === 'master_admin' ? 'Super Admins' : 'Users', path: '/app/users', permission: 'canViewUsers' },
  { icon: Package, label: 'Materials', path: '/app/materials', permission: 'canViewMaterials' },
  { icon: Receipt, label: 'Expenses', path: '/app/expenses', permission: 'canViewExpenses' },
  { icon: Receipt, label: 'GST', path: '/app/gst', permission: 'canManageGST' },
  { icon: MessageCircle, label: 'WhatsApp', path: '/app/whatsapp', permission: 'canManageWhatsApp' },
  { icon: MessageSquare, label: 'Team Chat', path: '/app/chat', permission: 'canViewChat' },
];

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<any>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, limitedAccess } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const response = await notificationsAPI.getAll();
      return response.data;
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const unreadCount = notifications.filter((n: any) => n.status === 'unread').length;

  // Chat unread count
  const { data: chatUnreadData } = useQuery({
    queryKey: ['chat-unread-count'],
    queryFn: async () => {
      const response = await chatAPI.getUnreadCount();
      return response.data;
    },
    refetchInterval: 10000, // Refetch every 10 seconds
  });

  const chatUnreadCount = chatUnreadData?.count || 0;

  // WhatsApp connection status
  const canManageWhatsApp = hasPermission(user?.role as UserRole, 'canManageWhatsApp');
  const { data: whatsappStatus } = useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: async () => {
      try {
        const response = await whatsappAPI.getStatus();
        return response.data;
      } catch (err) {
        return { status: 'disconnected' };
      }
    },
    refetchInterval: 60000, // Check every minute
    staleTime: 30000,
    enabled: canManageWhatsApp, // Only fetch if user can manage WhatsApp
  });

  const isWhatsAppConnected = whatsappStatus?.status === 'connected';

  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => notificationsAPI.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: () => notificationsAPI.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const menuItems = getMenuItems(user?.role);
  
  // In limited access mode (expired validity), only show chat
  const filteredMenuItems = limitedAccess
    ? menuItems.filter((item) => item.path === '/app/chat')
    : menuItems.filter((item) =>
        hasPermission(user?.role as UserRole, item.permission as any)
      );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Limited Access Banner */}
      {limitedAccess && (
        <div className="fixed top-0 left-0 right-0 z-[60] bg-amber-500 text-white px-4 py-2 text-center text-sm font-medium">
          <AlertCircle className="inline-block w-4 h-4 mr-2" />
          Your subscription has expired. You have limited access. Please contact Master Admin via chat to renew your subscription.
        </div>
      )}
      
      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            transition={{ type: 'spring', damping: 20 }}
            className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 shadow-lg ${limitedAccess ? 'top-10' : ''}`}
          >
            <div className="flex flex-col h-full">
              {/* Logo */}
              <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-200">
                <img src={logo} alt="unifyed" className="w-40 h-auto" />
              </div>

              {/* Navigation */}
              <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {filteredMenuItems.map((item) => {
                  const isActive =
                    location.pathname === item.path ||
                    (item.path !== '/app/dashboard' && location.pathname.startsWith(item.path));
                  const Icon = item.icon;
                  const isWhatsAppItem = item.path === '/app/whatsapp';

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                        isActive
                          ? 'bg-primary-50 text-primary-700 font-semibold'
                          : 'text-dark-600 hover:bg-gray-100'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-sm flex-1">{item.label}</span>
                      {isWhatsAppItem && (
                        <span 
                          className={`flex items-center ${isWhatsAppConnected ? 'text-green-500' : 'text-gray-400'}`}
                          title={isWhatsAppConnected ? 'WhatsApp Connected' : 'WhatsApp Not Configured'}
                        >
                          {isWhatsAppConnected ? (
                            <Wifi className="w-4 h-4" />
                          ) : (
                            <WifiOff className="w-4 h-4" />
                          )}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* User Profile */}
              <div className="p-4 border-t border-gray-200">
                <Link
                  to="/app/profile"
                  className="flex items-center gap-3 mb-3 p-2 -m-2 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-shrink-0 w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-semibold text-primary-700">
                      {user?.name?.charAt(0)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-dark-900 truncate">
                      {user?.name}
                    </p>
                    <span
                      className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${getRoleBadgeColor(
                        user?.role as UserRole
                      )}`}
                    >
                      {getRoleLabel(user?.role as UserRole)}
                    </span>
                  </div>
                  <Settings className="w-4 h-4 text-gray-400" />
                </Link>
                <button
                  onClick={() => logout()}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className={`transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-0'} ${limitedAccess ? 'pt-10' : ''}`}>
        {/* Top Bar */}
        <header className={`sticky z-40 bg-white border-b border-gray-200 shadow-sm ${limitedAccess ? 'top-10' : 'top-0'}`}>
          <div className="flex items-center justify-between px-6 py-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 text-dark-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-4">
              {/* Chat Notification Bell */}
              <button
                onClick={() => navigate('/chat')}
                className="relative p-2 text-dark-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="Team Chat"
              >
                <MessageCircle className="w-5 h-5" />
                {chatUnreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-green-500 rounded-full text-white text-xs flex items-center justify-center">
                    {chatUnreadCount > 9 ? '9+' : chatUnreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Bell + Dropdown (relative wrapper) */}
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="relative p-2 text-dark-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <Bell
                    className={`w-5 h-5 transition-transform duration-500 ${
                      typeof window !== "undefined" &&
                      localStorage.getItem("newNotification") === "true"
                        ? "animate-bounce"
                        : ""
                    }`}
                  />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-white text-xs flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
                {/* Notifications Dropdown */}
                <AnimatePresence>
                  {notificationsOpen && (
                    <>
                      {/* Backdrop */}
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setNotificationsOpen(false)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 z-50 overflow-hidden"
                      >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
                          <h3 className="font-semibold text-dark-900">Notifications</h3>
                          {unreadCount > 0 && (
                            <button
                              onClick={() => markAllAsReadMutation.mutate()}
                              className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                            >
                              Mark all read
                            </button>
                          )}
                        </div>
                        <div className="max-h-96 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <div className="px-4 py-8 text-center text-dark-500">
                              <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                              <p className="text-sm">No notifications yet</p>
                            </div>
                          ) : (
                            notifications.slice(0, 10).map((notification: any) => (
                              <div
                                key={notification.id}
                                onClick={() => {
                                  if (notification.status === 'unread') {
                                    markAsReadMutation.mutate(notification.id);
                                  }
                                  setSelectedNotification(notification);
                                  setNotificationsOpen(false);
                                }}
                                className={`px-4 py-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                                  notification.status === 'unread' ? 'bg-blue-50' : ''
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`p-1.5 rounded-full ${
                                    notification.type === 'fee_due' 
                                      ? 'bg-amber-100' 
                                      : notification.type === 'payment' 
                                      ? 'bg-green-100'
                                      : 'bg-blue-100'
                                  }`}>
                                    {notification.type === 'fee_due' ? (
                                      <AlertCircle className="w-4 h-4 text-amber-600" />
                                    ) : notification.type === 'payment' ? (
                                      <DollarSign className="w-4 h-4 text-green-600" />
                                    ) : (
                                      <Bell className="w-4 h-4 text-blue-600" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-sm ${notification.status === 'unread' ? 'font-semibold text-dark-900' : 'text-dark-700'}`}>
                                      {notification.title}
                                    </p>
                                    <p className="text-xs text-dark-500 mt-0.5 truncate">
                                      {notification.message}
                                    </p>
                                    <div className="flex items-center gap-1 mt-1 text-xs text-dark-400">
                                      <Clock className="w-3 h-3" />
                                      {formatTimeAgo(notification.createdAt)}
                                    </div>
                                  </div>
                                  {notification.status === 'unread' && (
                                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                        {notifications.length > 10 && (
                          <div className="px-4 py-2 text-center border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-dark-500">
                              Showing 10 of {notifications.length} notifications
                            </span>
                          </div>
                        )}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Notification Detail Modal */}
      <AnimatePresence>
        {selectedNotification && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50"
              onClick={() => setSelectedNotification(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                {/* Modal Header */}
                <div className={`px-6 py-4 ${
                  selectedNotification.type === 'fee_due' 
                    ? 'bg-amber-50 border-b border-amber-100' 
                    : selectedNotification.type === 'payment' 
                    ? 'bg-green-50 border-b border-green-100'
                    : 'bg-blue-50 border-b border-blue-100'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${
                      selectedNotification.type === 'fee_due' 
                        ? 'bg-amber-100' 
                        : selectedNotification.type === 'payment' 
                        ? 'bg-green-100'
                        : 'bg-blue-100'
                    }`}>
                      {selectedNotification.type === 'fee_due' ? (
                        <AlertCircle className="w-6 h-6 text-amber-600" />
                      ) : selectedNotification.type === 'payment' ? (
                        <DollarSign className="w-6 h-6 text-green-600" />
                      ) : (
                        <Bell className="w-6 h-6 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-dark-900">{selectedNotification.title}</h3>
                      <div className="flex items-center gap-1 text-xs text-dark-500 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {formatTimeAgo(selectedNotification.createdAt)}
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedNotification(null)}
                      className="p-1 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                      <X className="w-5 h-5 text-dark-500" />
                    </button>
                  </div>
                </div>

                {/* Modal Body */}
                <div className="px-6 py-4">
                  <p className="text-dark-700 whitespace-pre-wrap">{selectedNotification.message}</p>
                  
                  {selectedNotification.metadata && (
                    <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs font-medium text-dark-500 mb-2">Details</p>
                      {selectedNotification.metadata.studentName && (
                        <p className="text-sm text-dark-700">
                          <span className="font-medium">Student:</span> {selectedNotification.metadata.studentName}
                        </p>
                      )}
                      {selectedNotification.metadata.amount && (
                        <p className="text-sm text-dark-700">
                          <span className="font-medium">Amount:</span> ₹{Number(selectedNotification.metadata.amount).toLocaleString('en-IN')}
                        </p>
                      )}
                      {selectedNotification.metadata.dueDate && (
                        <p className="text-sm text-dark-700">
                          <span className="font-medium">Due Date:</span> {new Date(selectedNotification.metadata.dueDate).toLocaleDateString('en-IN')}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex justify-end">
                  <button
                    onClick={() => setSelectedNotification(null)}
                    className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function formatTimeAgo(timestamp: string): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
