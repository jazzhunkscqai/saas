import { UserRole } from '@/stores/authStore';

export const ROLE_PERMISSIONS = {
  [UserRole.MASTER_ADMIN]: {
    // Platform Owner - SaaS Seller (Limited access - only manage clients)
    canViewAllBusinesses: true,      // Can see all coaching institutes
    canCreateBusiness: true,         // Can onboard new coaching institutes
    canUpdateBusiness: true,         // Can update coaching institutes (including validity)
    canViewBranches: false,          // Cannot view branches directly
    canCreateBranch: false,          // Cannot create branches
    canViewUsers: true,              // Can see Super Admin users only
    canCreateUser: true,             // Can create Super Admin users only
    canViewDashboard: true,          // Platform-level dashboard
    canViewStudents: false,          // Cannot see students
    canAddStudent: false,            // Cannot add students
    canViewLeads: false,             // Cannot see leads
    canAddLead: false,               // Cannot add leads
    canConvertLead: false,           // Cannot convert leads to students
    canViewFees: false,              // Cannot see financial data
    canRecordPayment: false,         // Cannot record payments
    canViewApprovals: false,         // Cannot see approvals
    canApprove: false,               // Cannot approve operations
    canViewMaterials: false,         // Cannot see materials
    canIssueMaterial: false,         // Cannot issue materials
    canViewExpenses: false,          // Cannot see expenses
    canAddExpense: false,            // Cannot add expenses
    canManageWhatsApp: false,        // Cannot manage WhatsApp (business feature)
    canManageGST: false,             // GST restricted to Super Admin only
    canViewChat: true,               // Can access team chat (for support)
  },
  [UserRole.SUPER_ADMIN]: {
    // Business Owner - Owner of coaching institute
    canViewAllBusinesses: false,     // Only sees own business
    canCreateBusiness: false,        // Cannot create business (already owns one)
    canUpdateBusiness: false,        // Cannot update business
    canViewBranches: true,           // Can see own branches
    canCreateBranch: true,           // Can create branches in own business
    canViewUsers: true,              // Can see users in own business
    canCreateUser: true,             // Can create users in own business
    canViewDashboard: true,          // Business-level dashboard
    canViewStudents: true,           // Can see all students in business
    canAddStudent: true,             // Can add students
    canViewLeads: true,              // Can see all leads
    canAddLead: true,                // Can add leads
    canConvertLead: true,            // Can convert leads to students
    canViewFees: true,               // Can see fees
    canRecordPayment: true,          // Can record payments
    canViewApprovals: true,          // Can see approvals
    canApprove: true,                // Can approve operations
    canViewMaterials: true,          // Can see materials
    canIssueMaterial: true,          // Can issue materials
    canViewExpenses: true,           // Can see expenses
    canAddExpense: true,             // Can add expenses
    canManageWhatsApp: true,         // Can manage WhatsApp connection
    canManageGST: true,              // Super Admin owns GST filings
    canViewChat: true,               // Can access team chat
  },
  [UserRole.BRANCH_MANAGER]: {
    // Branch Lead - Manager of a specific branch
    canViewAllBusinesses: false,     // Only sees own business
    canCreateBusiness: false,        // Cannot create business
    canUpdateBusiness: false,        // Cannot update business
    canViewBranches: false,          // Cannot see branches (Super Admin manages branches)
    canCreateBranch: false,          // Cannot create new branches
    canViewUsers: false,             // Cannot see users (Super Admin manages users)
    canCreateUser: false,            // Cannot create users (Super Admin does)
    canViewDashboard: true,          // Branch-level dashboard
    canViewStudents: true,           // Can see students in own branch
    canAddStudent: true,             // Can add students from leads
    canViewLeads: true,              // Can see all branch leads
    canAddLead: true,                // Can add leads
    canConvertLead: true,            // Can convert leads to students
    canViewFees: true,               // Can see fees
    canRecordPayment: true,          // Can record payments
    canViewApprovals: true,          // Can see approvals
    canApprove: true,                // Can approve requests
    canViewMaterials: true,          // Can see materials
    canIssueMaterial: true,          // Can issue materials
    canViewExpenses: true,           // Can see expenses
    canAddExpense: true,             // Can add expenses
    canManageWhatsApp: false,        // Cannot manage WhatsApp (Super Admin only)
    canManageGST: false,             // No GST access
    canViewChat: true,               // Can access team chat
  },
  [UserRole.COUNSELOR]: {
    // Student Advisor - Counsels students for enrollment (works with leads)
    canViewAllBusinesses: false,     // Only sees own business
    canCreateBusiness: false,        // Cannot create business
    canUpdateBusiness: false,        // Cannot update business
    canViewBranches: false,          // Cannot view branches section
    canManageGST: false,             // GST controls restricted to Super/Master
    canViewUsers: false,             // Cannot view users
    canCreateUser: false,            // Cannot create users
    canViewDashboard: true,          // Can see dashboard (leads-focused)
    canViewStudents: false,          // Cannot see students (only leads)
    canAddStudent: true,             // Can add students when converting leads
    canViewLeads: true,              // Main job - View and manage leads
    canAddLead: true,                // Main job - Add leads/walk-ins
    canConvertLead: true,            // Can convert leads (student stays in follow-up until payment)
    canViewFees: false,              // No financial access
    canRecordPayment: false,         // Cannot record payments
    canViewApprovals: false,         // Cannot view approvals
    canApprove: false,               // Cannot approve
    canViewMaterials: false,         // Cannot view materials
    canIssueMaterial: false,         // Cannot issue materials
    canViewExpenses: false,          // Cannot view expenses
    canAddExpense: false,            // Cannot add expenses
    canManageWhatsApp: false,        // Cannot manage WhatsApp
    canViewChat: true,               // Can access team chat
  },
  [UserRole.ACCOUNTS]: {
    // Finance Manager - Handles fees and payments
    canViewAllBusinesses: false,     // Only sees own business
    canCreateBusiness: false,        // Cannot create business
    canUpdateBusiness: false,        // Cannot update business
    canViewBranches: false,          // Cannot view branches section
    canCreateBranch: false,          // Cannot create branches
    canManageGST: false,             // No GST access (Super Admin only)
    canViewUsers: false,             // Cannot view users
    canCreateUser: false,            // Cannot create users
    canViewDashboard: true,          // Can see finance dashboard
    canViewStudents: true,           // Can see students (for fee tracking)
    canAddStudent: true,             // Can add students from leads
    canViewLeads: true,              // Can see leads to convert
    canAddLead: false,               // Cannot add leads (counselors do this)
    canConvertLead: true,            // Can convert leads to students
    canViewFees: true,               // Main job - View fees
    canRecordPayment: true,          // Main job - Record payments
    canViewApprovals: false,         // Cannot view approvals
    canApprove: false,               // Cannot approve
    canViewMaterials: false,         // Cannot view materials
    canIssueMaterial: false,         // Cannot issue materials
    canViewExpenses: true,           // Can see expenses (financial tracking)
    canAddExpense: true,             // Main job - Add expenses
    canManageWhatsApp: false,        // Cannot manage WhatsApp
    canViewChat: true,               // Can access team chat
  },
  [UserRole.LOGISTICS]: {
    // Materials Manager - Manages materials/inventory
    canViewAllBusinesses: false,     // Only sees own business
    canCreateBusiness: false,        // Cannot create business
    canUpdateBusiness: false,        // Cannot update business
    canViewBranches: false,          // Cannot view branches section
    canCreateBranch: false,          // Cannot create branches
        canManageGST: false,             // No GST controls
    canCreateUser: false,            // Cannot create users
    canViewDashboard: true,          // Can see materials dashboard
    canViewStudents: true,           // Can see students (for material issue tracking)
    canAddStudent: false,            // Cannot add students
    canViewLeads: false,             // Cannot see leads
    canAddLead: false,               // Cannot add leads
    canConvertLead: false,           // Cannot convert leads
    canViewFees: false,              // No financial access
    canRecordPayment: false,         // Cannot record payments
    canViewApprovals: false,         // Cannot view approvals
    canApprove: false,               // Cannot approve
    canViewMaterials: true,          // Main job - View materials
    canIssueMaterial: true,          // Main job - Issue materials
    canViewExpenses: false,          // Cannot view expenses
    canAddExpense: false,            // Cannot add expenses
    canManageWhatsApp: false,        // Cannot manage WhatsApp
    canViewChat: true,               // Can access team chat
  },
};

export const hasPermission = (role: UserRole, permission: keyof typeof ROLE_PERMISSIONS[UserRole]) => {
  return ROLE_PERMISSIONS[role]?.[permission] || false;
};

export const getRoleLabel = (role: UserRole): string => {
  const labels = {
    [UserRole.MASTER_ADMIN]: 'Master Admin',
    [UserRole.SUPER_ADMIN]: 'Super Admin',
    [UserRole.BRANCH_MANAGER]: 'Branch Manager',
    [UserRole.COUNSELOR]: 'Counselor',
    [UserRole.ACCOUNTS]: 'Accounts',
    [UserRole.LOGISTICS]: 'Logistics',
  };
  return labels[role] || role;
};

export const getRoleBadgeColor = (role: UserRole): string => {
  const colors = {
    [UserRole.MASTER_ADMIN]: 'bg-purple-100 text-purple-800',
    [UserRole.SUPER_ADMIN]: 'bg-blue-100 text-blue-800',
    [UserRole.BRANCH_MANAGER]: 'bg-green-100 text-green-800',
    [UserRole.COUNSELOR]: 'bg-yellow-100 text-yellow-800',
    [UserRole.ACCOUNTS]: 'bg-pink-100 text-pink-800',
    [UserRole.LOGISTICS]: 'bg-orange-100 text-orange-800',
  };
  return colors[role] || 'bg-gray-100 text-gray-800';
};

// ===== SUBSCRIPTION PLAN FEATURE GATING =====

export type SubscriptionPlan = 'starter' | 'professional' | 'enterprise';

export const PLAN_LIMITS = {
  starter: {
    maxStudents: 100,
    maxBranches: 1,
    maxStaff: 2,
    features: ['student_management', 'fee_management', 'basic_analytics', 'email_support'],
  },
  professional: {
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
  enterprise: {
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

// Feature labels for UI display
export const FEATURE_LABELS: Record<string, string> = {
  student_management: 'Student Management',
  fee_management: 'Fee Management',
  lead_management: 'Lead & Walk-in Management',
  basic_analytics: 'Basic Analytics',
  advanced_analytics: 'Advanced Analytics',
  material_management: 'Material Management',
  expense_tracking: 'Expense Tracking',
  team_chat: 'Team Chat',
  approval_workflows: 'Approval Workflows',
  custom_integrations: 'Custom Integrations',
  email_support: 'Email Support',
  priority_support: 'Priority Support',
  dedicated_support: 'Dedicated Support',
  api_access: 'API Access',
};

// Check if a plan has access to a feature
export const planHasFeature = (plan: SubscriptionPlan, feature: string): boolean => {
  const planConfig = PLAN_LIMITS[plan];
  if (!planConfig) return false;
  return planConfig.features.includes(feature);
};

// Get plan limits
export const getPlanLimits = (plan: SubscriptionPlan, customLimits?: {
  customMaxStudents?: number;
  customMaxBranches?: number;
  customMaxStaff?: number;
}) => {
  const baseLimits = PLAN_LIMITS[plan];
  return {
    maxStudents: customLimits?.customMaxStudents ?? baseLimits.maxStudents,
    maxBranches: customLimits?.customMaxBranches ?? baseLimits.maxBranches,
    maxStaff: customLimits?.customMaxStaff ?? baseLimits.maxStaff,
    features: baseLimits.features,
  };
};

// Check if limit is reached (-1 means unlimited)
export const isLimitReached = (current: number, max: number): boolean => {
  if (max === -1) return false; // Unlimited
  return current >= max;
};

// Get plan display info
export const getPlanDisplayInfo = (plan: SubscriptionPlan) => {
  const info = {
    starter: {
      name: 'Starter',
      price: '₹2,999',
      period: '/month',
      color: 'bg-blue-100 text-blue-800',
      borderColor: 'border-blue-500',
    },
    professional: {
      name: 'Professional',
      price: '₹7,999',
      period: '/month',
      color: 'bg-purple-100 text-purple-800',
      borderColor: 'border-purple-500',
    },
    enterprise: {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      color: 'bg-amber-100 text-amber-800',
      borderColor: 'border-amber-500',
    },
  };
  return info[plan] || info.starter;
};

// Map features to menu permissions
export const featureToMenuPermission: Record<string, string[]> = {
  student_management: ['canViewStudents', 'canAddStudent'],
  fee_management: ['canViewFees', 'canRecordPayment'],
  lead_management: ['canViewLeads', 'canAddLead', 'canConvertLead'],
  material_management: ['canViewMaterials', 'canIssueMaterial'],
  expense_tracking: ['canViewExpenses', 'canAddExpense'],
  team_chat: ['canViewChat'],
  approval_workflows: ['canViewApprovals', 'canApprove'],
};

// Check if a menu item should be visible based on plan
export const menuAllowedByPlan = (plan: SubscriptionPlan, menuFeature: string): boolean => {
  // Map menu paths to required features
  const menuToFeature: Record<string, string> = {
    '/app/students': 'student_management',
    '/app/fees': 'fee_management',
    '/app/leads': 'lead_management',
    '/app/materials': 'material_management',
    '/app/expenses': 'expense_tracking',
    '/app/chat': 'team_chat',
    '/app/approvals': 'approval_workflows',
    '/app/dashboard': 'student_management', // Dashboard always available
    '/app/branches': 'student_management', // Branches available in all plans
    '/app/users': 'student_management', // Users management always available
    '/app/businesses': 'student_management', // Only for master admin
  };
  
  const requiredFeature = menuToFeature[menuFeature];
  if (!requiredFeature) return true; // Unknown menus are allowed
  
  return planHasFeature(plan, requiredFeature);
};
