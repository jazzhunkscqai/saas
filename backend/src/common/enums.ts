export enum UserRole {
  MASTER_ADMIN = 'master_admin',
  SUPER_ADMIN = 'super_admin',
  BRANCH_MANAGER = 'branch_manager',
  COUNSELOR = 'counselor',
  ACCOUNTS = 'accounts',
  LOGISTICS = 'logistics',
}

export enum ApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum ApprovalType {
  FEE_UPDATE = 'fee_update',
  REFUND = 'refund',
  STUDENT_EDIT = 'student_edit',
  FEE_CORRECTION = 'fee_correction',
  EXPENSE = 'expense',
  MATERIAL_REQUEST = 'material_request',
  LEAVE_REQUEST = 'leave_request',
  LEAD_CONVERSION = 'lead_conversion',
  BACKDATED_PAYMENT = 'backdated_payment',
  STUDENT_DELETE = 'student_delete',
}

export enum LeadStatus {
  NEW = 'new',
  FOLLOW_UP = 'follow_up',
  PENDING_CONVERSION = 'pending_conversion',
  CONVERTED = 'converted',
  DROPPED = 'dropped',
  HOT = 'hot',
  ON_HOLD = 'on_hold',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  PARTIAL = 'partial',
  OVERDUE = 'overdue',
}

export enum PaymentMode {
  CASH = 'cash',
  CARD = 'card',
  UPI = 'upi',
  BANK_TRANSFER = 'bank_transfer',
  CHEQUE = 'cheque',
}

export enum SubscriptionPlan {
  STARTER = 'starter',
  PROFESSIONAL = 'professional',
  ENTERPRISE = 'enterprise',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  TRIALING = 'trialing',
  PAST_DUE = 'past_due',
  CANCELED = 'canceled',
}

export enum InvoiceStatus {
  DUE = 'due',
  PAID = 'paid',
  FAILED = 'failed',
}

export enum UsageMetric {
  WHATSAPP_MESSAGES = 'whatsapp_messages',
}

export enum BusinessStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  SUSPENDED = 'suspended',
}

export enum NotificationType {
  FEE_DUE = 'fee_due',
  FEE_OVERDUE = 'fee_overdue',
  PAYMENT_RECEIVED = 'payment_received',
  GST_PENDING = 'gst_pending',
  // New types
  APPROVAL_REQUEST = 'approval_request',
  APPROVAL_STATUS_CHANGED = 'approval_status_changed',
  LOW_MATERIAL_STOCK = 'low_material_stock',
  NEW_LEAD_ASSIGNED = 'new_lead_assigned',
}

export enum NotificationStatus {
  UNREAD = 'unread',
  READ = 'read',
  DISMISSED = 'dismissed',
}

// Plan limits configuration
export const PLAN_LIMITS = {
  [SubscriptionPlan.STARTER]: {
    maxStudents: 100,
    maxBranches: 1,
    maxStaff: 2,
    features: ['student_management', 'fee_management', 'basic_analytics', 'email_support'],
  },
  [SubscriptionPlan.PROFESSIONAL]: {
    maxStudents: 500,
    maxBranches: 3,
    maxStaff: 10,
    features: [
      'student_management',
      'fee_management',
      'lead_management',
      'advanced_analytics',
      'material_management',
      'expense_tracking',
      'team_chat',
      'priority_support',
    ],
  },
  [SubscriptionPlan.ENTERPRISE]: {
    maxStudents: -1, // Unlimited
    maxBranches: -1,
    maxStaff: -1,
    features: [
      'student_management',
      'fee_management',
      'lead_management',
      'advanced_analytics',
      'material_management',
      'expense_tracking',
      'team_chat',
      'approval_workflows',
      'custom_integrations',
      'dedicated_support',
      'api_access',
    ],
  },
};

// Plan pricing (in paise for INR)
export const PLAN_PRICING = {
  [SubscriptionPlan.STARTER]: {
    monthly: 299900, // ₹2,999
    yearly: 2999000, // ₹29,990 (₹2,499/month)
  },
  [SubscriptionPlan.PROFESSIONAL]: {
    monthly: 799900, // ₹7,999
    yearly: 7999000, // ₹79,990 (₹6,666/month)
  },
  [SubscriptionPlan.ENTERPRISE]: {
    monthly: 0, // Custom
    yearly: 0,
  },
};
