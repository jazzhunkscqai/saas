import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_URL = (import.meta as any).env.VITE_API_URL || 'http://localhost:3000';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  // Always read directly from localStorage to ensure we have the latest token
  const authStorage = localStorage.getItem('auth-storage');
  console.log('[API Interceptor] Checking auth storage:', authStorage ? 'found' : 'not found');
  
  if (authStorage) {
    try {
      const parsed = JSON.parse(authStorage);
      const token = parsed.state?.token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log('[API Interceptor] Authorization header set');
      } else {
        console.log('[API Interceptor] No token in auth-storage state');
      }
    } catch (e) {
      console.log('[API Interceptor] Error parsing auth-storage:', e);
    }
  } else {
    console.log('[API Interceptor] No auth-storage in localStorage');
  }
  return config;
});

// Handle 401 errors
api.interceptors.response.use(
  (response) => {
    console.log('[API Response] Success:', response.config.url);
    return response;
  },
  (error) => {
    console.log('[API Response] Error:', {
      url: error.config?.url,
      status: error.response?.status,
      message: error.response?.data?.message
    });
    
    if (error.response?.status === 401) {
      console.log('[API] 401 Unauthorized - clearing auth and redirecting');
      // Clear auth state and redirect to login
      localStorage.removeItem('auth-storage');
      console.log('[API] Cleared localStorage');
      useAuthStore.getState().logout();
      console.log('[API] Called logout on store');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
};

// Dashboard API
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getActivities: (limit?: number) => api.get('/dashboard/activities', { params: { limit } }),
};

// Students API
export const studentsAPI = {
  getAll: () => api.get('/students'),
  getOne: (id: string) => api.get(`/students/${id}`),
  create: (data: any) => api.post('/students', data),
  update: (id: string, data: any) => api.patch(`/students/${id}`, data),
  delete: (id: string) => api.post(`/students/${id}/delete`),
  requestDelete: (id: string) => api.post(`/students/${id}/request-delete`),
  getUnpaidConversions: () => api.get('/students/unpaid/conversions'),
  getOverdueUnpaid: () => api.get('/students/unpaid/overdue'),
  revertToHotLead: (id: string) => api.post(`/students/${id}/revert-to-lead`),
  processOverdueUnpaid: () => api.post('/students/unpaid/process-overdue'),
};

// Leads API
export const leadsAPI = {
  getAll: (status?: string) => api.get('/leads', { params: { status } }),
  getOne: (id: string) => api.get(`/leads/${id}`),
  create: (data: any) => api.post('/leads', data),
  update: (id: string, data: any) => api.patch(`/leads/${id}`, data),
  addFollowUp: (id: string, data: any) => api.post(`/leads/${id}/follow-up`, data),
  convert: (id: string, studentId: string) => api.post(`/leads/${id}/convert`, { studentId }),
  getStats: () => api.get('/leads/stats'),
  getFollowUpsDue: () => api.get('/leads/follow-ups-due'),
  getTodaysWalkIns: () => api.get('/leads/todays-walkins'),
};

// Fees API
export const feesAPI = {
  getPayments: () => api.get('/fees/payments'),
  recordPayment: (data: any) => api.post('/fees/payment', data),
  getReceipt: (paymentId: string) => api.get(`/fees/receipt/${paymentId}`),
  getInstallments: (studentId: string) => api.get(`/fees/installments/${studentId}`),
  createInstallments: (installments: any[]) =>
    api.post('/fees/installments', { installments }),
};

// GST API (Super Admin)
export const gstAPI = {
  listStatements: (year?: number) => api.get('/gst/statements', { params: { year } }),
  getStatement: (year: number, month: number) => api.get(`/gst/statements/${year}/${month}`),
  generateStatement: (year: number, month: number) => api.post(`/gst/statements/${year}/${month}/generate`),
  markFiled: (
    year: number,
    month: number,
    payload: { filedDate?: string; acknowledgementNo?: string; attachmentUrl?: string },
  ) => api.post(`/gst/statements/${year}/${month}/file`, payload),
  downloadPdf: (year: number, month: number) => api.get(`/gst/statements/${year}/${month}/download/pdf`, { responseType: 'blob' }),
  downloadXlsx: (year: number, month: number) => api.get(`/gst/statements/${year}/${month}/download/xlsx`, { responseType: 'blob' }),
};

// Approvals API
export const approvalsAPI = {
  getAll: (status?: string) => api.get('/approvals', { params: { status } }),
  getPending: () => api.get('/approvals/pending'),
  getOne: (id: string) => api.get(`/approvals/${id}`),
  getStats: () => api.get('/approvals/stats'),
  create: (data: any) => api.post('/approvals', data),
  approve: (id: string) => api.patch(`/approvals/${id}/approve`, {}),
  reject: (id: string, reason: string) =>
    api.patch(`/approvals/${id}/reject`, { reason }),
};

// Branches API
export const branchesAPI = {
  getAll: () => api.get('/branch'),
  getOne: (id: string) => api.get(`/branch/${id}`),
  create: (data: any) => api.post('/branch', data),
};

// Users API
export const usersAPI = {
  getAll: () => api.get('/users'),
  getOne: (id: string) => api.get(`/users/${id}`),
  create: (data: any) => api.post('/users', data),
  update: (id: string, data: any) => api.patch(`/users/${id}`, data),
  delete: (id: string) => api.delete(`/users/${id}`),
};

// Profile API
export const profileAPI = {
  getMyProfile: () => api.get('/users/profile/me'),
  updateProfile: (data: any) => api.patch('/users/profile/me', data),
  changePassword: (data: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    api.patch('/users/profile/change-password', data),
};

// Materials API
export const materialsAPI = {
  getAll: (studentId?: string, search?: string) =>
    api.get('/materials', { params: { studentId, search } }),
  getOne: (id: string) => api.get(`/materials/${id}`),
  getStats: () => api.get('/materials/stats'),
  getRecent: (limit?: number) => api.get('/materials/recent', { params: { limit } }),
  issue: (data: any) => api.post('/materials/issue', data),
};

// Expenses API
export const expensesAPI = {
  getAll: () => api.get('/expenses'),
  create: (data: any) => api.post('/expenses', data),
};

// Business API
export const businessAPI = {
  getAll: (status?: string) => api.get('/business', { params: { status } }),
  getOne: (id: string) => api.get(`/business/${id}`),
  create: (data: any) => api.post('/business', data),
  update: (id: string, data: any) => api.patch(`/business/${id}`, data),
  // Public registration (no auth required)
  register: (data: {
    businessName: string;
    businessEmail: string;
    businessPhone: string;
    businessAddress?: string;
    adminName: string;
    adminEmail: string;
    adminPhone?: string;
    password: string;
    plan: string;
  }) => api.post('/business/register', data),
  // Master admin endpoints
  getStats: () => api.get('/business/stats'),
  getPending: () => api.get('/business/pending'),
  approve: (id: string, customizations?: {
    plan?: string;
    validUntil?: string;
    customMaxStudents?: number;
    customMaxBranches?: number;
    customMaxStaff?: number;
    enabledFeatures?: string[];
  }) => api.patch(`/business/${id}/approve`, customizations || {}),
  reject: (id: string, reason: string) => api.patch(`/business/${id}/reject`, { reason }),
  suspend: (id: string, reason: string) => api.patch(`/business/${id}/suspend`, { reason }),
  reactivate: (id: string) => api.patch(`/business/${id}/reactivate`),
  updatePlan: (id: string, plan: string, validUntil?: string) => 
    api.patch(`/business/${id}/plan`, { plan, validUntil }),
  getLimits: (id: string) => api.get(`/business/${id}/limits`),
};

// Notifications API
export const notificationsAPI = {
  getAll: () => api.get('/notifications'),
  getUnread: () => api.get('/notifications/unread'),
  markAsRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllAsRead: () => api.patch('/notifications/mark-all-read'),
  dismiss: (id: string) => api.patch(`/notifications/${id}/dismiss`),
  create: (data: any) => api.post('/notifications', data),
};

// Chat API
export const chatAPI = {
  getBranchMessages: (limit?: number) => api.get('/chat/branch', { params: { limit } }),
  sendBranchMessage: (message: string) => api.post('/chat/branch', { message }),
  getDirectMessages: (userId: string, limit?: number) => 
    api.get(`/chat/direct/${userId}`, { params: { limit } }),
  sendDirectMessage: (userId: string, message: string) => 
    api.post(`/chat/direct/${userId}`, { message }),
  getConversations: () => api.get('/chat/conversations'),
  getMessagableUsers: () => api.get('/chat/users'),
  markAsRead: (messageIds: string[]) => api.post('/chat/read', { messageIds }),
  getUnreadCount: () => api.get('/chat/unread-count'),
  pollMessages: (since: string) => api.get('/chat/poll', { params: { since } }),
};

// WhatsApp Cloud API
export const whatsappAPI = {
  // Cloud API Configuration
  configure: (data: {
    phoneNumberId: string;
    wabaId: string;
    accessToken: string;
    webhookVerifyToken?: string;
    displayName?: string;
    phoneNumber?: string;
  }) => api.post('/whatsapp/configure', data),
  
  validateCredentials: (data: {
    phoneNumberId: string;
    accessToken: string;
  }) => api.post('/whatsapp/validate-credentials', data),
  
  // Connection management
  getStatus: () => api.get('/whatsapp/status'),
  checkHealth: () => api.get('/whatsapp/health'),
  disconnect: () => api.post('/whatsapp/disconnect'),
  resume: () => api.post('/whatsapp/resume'),
  
  // Templates
  getTemplates: (messageType?: string) => 
    api.get('/whatsapp/templates', { params: { messageType } }),
  createTemplate: (data: {
    name: string;
    description?: string;
    messageType: string;
    templateBody: string;
    variables?: string[];
    allowedRoles?: string[];
    externalTemplateName?: string;
    language?: string;
  }) => api.post('/whatsapp/templates', data),
  
  // Message sending
  sendFollowUp: (data: {
    leadId: string;
    leadName: string;
    leadPhone: string;
    course: string;
    templateId?: string;
    customMessage?: string;
  }) => api.post('/whatsapp/send/follow-up', data),
  
  sendBroadcast: (data: {
    recipients: Array<{ phone: string; name: string; id?: string; type?: string }>;
    message: string;
    branchId?: string;
  }) => api.post('/whatsapp/send/broadcast', data),
  
  sendCustom: (data: {
    recipientPhone: string;
    recipientName?: string;
    recipientId?: string;
    recipientType?: string;
    message: string;
    branchId?: string;
  }) => api.post('/whatsapp/send/custom', data),
  
  // Message logs
  getLogs: (params?: {
    branchId?: string;
    status?: string;
    messageType?: string;
    recipientPhone?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) => api.get('/whatsapp/logs', { params }),
  
  getStats: (branchId?: string) => 
    api.get('/whatsapp/stats', { params: { branchId } }),
  
  cancelMessage: (id: string) => api.delete(`/whatsapp/messages/${id}`),
  retryMessage: (id: string) => api.post(`/whatsapp/messages/${id}/retry`),
};
