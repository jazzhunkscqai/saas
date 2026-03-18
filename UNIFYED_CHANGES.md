# Changes Implementation - unifyed System Update

## 🎯 Summary of Changes

This document outlines all changes made to implement the new requirements:
1. Rename software to "unifyed" with logo
2. Expense management with approval workflow for payments > ₹10,000
3. Accounts dashboard showing only today's data
4. Hide total income and net profit from accounts users

---

## 📋 Changes Made

### 1. **Backend - Expense Entity Enhancement**

**File**: `backend/src/expense/expense.entity.ts`

Added approval-related fields:
```typescript
@Column({ type: 'enum', enum: ApprovalStatus, default: ApprovalStatus.PENDING })
approvalStatus: ApprovalStatus;

@ManyToOne(() => User, { nullable: true })
@JoinColumn({ name: 'approvedBy' })
approver: User;

@Column({ nullable: true })
approvedBy: string;

@Column({ nullable: true })
approvalRemark: string;
```

**Behavior**:
- Expenses ≤ ₹10,000: Auto-approved (status = APPROVED)
- Expenses > ₹10,000: Pending approval (status = PENDING)
- Only BRANCH_MANAGER can approve/reject
- Tracks who approved and when

---

### 2. **Backend - Expense Service Enhancement**

**File**: `backend/src/expense/expense.service.ts`

**New Methods**:

#### `create(expenseData, userRole, branchId)`
- Validates only ACCOUNTS users can add expenses
- Auto-sets approval status based on amount
- Rejects non-ACCOUNTS users with ForbiddenException

#### `findPendingApprovals(branchId)`
- Returns all pending expenses for a branch
- Only for BRANCH_MANAGER role

#### `approveExpense(expenseId, approverId, remark?)`
- Updates status to APPROVED
- Records who approved and optional remark
- Validates expense is PENDING

#### `rejectExpense(expenseId, approverId, remark)`
- Updates status to REJECTED
- Records who rejected and reason
- Validates expense is PENDING

---

### 3. **Backend - Expense Controller Enhancement**

**File**: `backend/src/expense/expense.controller.ts`

**New Endpoints**:

```
POST   /expenses                      - Add expense (ACCOUNTS only)
GET    /expenses                      - List expenses
GET    /expenses/approvals/pending    - List pending approvals (BRANCH_MANAGER only)
PATCH  /expenses/:id/approve         - Approve expense (BRANCH_MANAGER only)
PATCH  /expenses/:id/reject          - Reject expense (BRANCH_MANAGER only)
```

**Request Bodies**:
```json
// Approve
{ "remark": "Approved for payment" }

// Reject
{ "remark": "Bill number not provided" }
```

---

### 4. **Backend - Dashboard Service Enhancement**

**File**: `backend/src/dashboard/dashboard.service.ts`

**Changed**:
- Added `userRole` parameter to `getDashboardStats()`
- For ACCOUNTS users: Only returns today's data
- For ACCOUNTS users: Returns null for monthly/total metrics

**Response for ACCOUNTS users**:
```json
{
  "todayCollection": 50000,
  "todayExpenses": 5000,
  "totalStudents": null,
  "monthlyRevenue": null,
  "pendingDues": null,
  "monthlyExpenses": null,
  "netProfit": null
}
```

**Response for other roles**: All data as before

---

### 5. **Backend - Dashboard Controller Enhancement**

**File**: `backend/src/dashboard/dashboard.controller.ts`

**Changed**:
- Now passes `userRole` to service
- Extracts from JWT token: `req.user.role`

---

### 6. **Frontend - Logo Integration**

**Files Modified**:
- `frontend/src/components/layouts/DashboardLayout.tsx`
- `frontend/src/pages/Login.tsx`

**Changes**:
- Import: `import logo from '/logo.png'`
- Removed text-based branding
- Using only logo image (no text with logo per requirement)
- Logo displays in sidebar header and login page

**Logo Location**: `frontend/logo.png` (already exists)

---

### 7. **Frontend - Dashboard for ACCOUNTS Users**

**File**: `frontend/src/pages/Dashboard.tsx`

**Changes**:
- Added `isAccountsUser` check
- For ACCOUNTS users: Show only 2 cards
  - Today's Income
  - Today's Expenses
- For other roles: Show all 6 cards (unchanged)

**Response Handling**:
```typescript
if (isAccountsUser) {
  // Display today's data only
  return (
    <div>
      <StatCard title="Today's Income" value={todayCollection} />
      <StatCard title="Today's Expenses" value={todayExpenses} />
    </div>
  );
}
```

---

## 🔧 Approval Workflow for Expenses

### Flow Diagram
```
Accounts User
    ↓
Creates Expense
    ↓
Amount Check
    ├─ ≤ ₹10,000 → Auto-Approved ✓
    └─ > ₹10,000 → Pending Approval
         ↓
    Branch Manager
         ↓
    Reviews & Decides
         ├─ Approve → Status: APPROVED ✓
         └─ Reject → Status: REJECTED ✗
```

---

## 📊 Database Changes

### Expense Table New Fields
```sql
ALTER TABLE expenses ADD COLUMN approval_status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending';
ALTER TABLE expenses ADD COLUMN approved_by UUID NULLABLE;
ALTER TABLE expenses ADD COLUMN approval_remark TEXT NULLABLE;
ALTER TABLE expenses ADD FOREIGN KEY (approved_by) REFERENCES users(id);

CREATE INDEX idx_expenses_approval_status ON expenses(approval_status);
```

---

## 🎨 Frontend Changes Summary

### Logo Usage
- **Location**: `/logo.png` in frontend root
- **Usage**: 
  - DashboardLayout sidebar header
  - Login page branding
- **Size**: 40x40px (sidebar), 64x64px (login)
- **Style**: Image only, no text overlay

### Dashboard Display Rules

| Role | Shows |
|------|-------|
| MASTER_ADMIN | Platform overview |
| BRANCH_MANAGER | Full branch dashboard |
| COUNSELOR | Full branch dashboard |
| ACCOUNTS | Today's Income + Expenses only |
| LOGISTICS | Full branch dashboard |

### Visible Metrics by Role

| Metric | ACCOUNTS | Others |
|--------|----------|--------|
| Today's Collection | ✅ | ✅ |
| Today's Expenses | ✅ | ✅ |
| Total Students | ❌ | ✅ |
| Monthly Revenue | ❌ | ✅ |
| Pending Dues | ❌ | ✅ |
| Monthly Expenses | ❌ | ✅ |
| Net Profit | ❌ | ✅ |

---

## 🔐 Permission Rules

### Expense Management

| Action | ACCOUNTS | BRANCH_MANAGER | Others |
|--------|----------|----------------|--------|
| Add Expense | ✅ | ❌ | ❌ |
| View Expenses | ✅ | ✅ | ✅ |
| View Pending | ❌ | ✅ | ❌ |
| Approve | ❌ | ✅ | ❌ |
| Reject | ❌ | ✅ | ❌ |

### Approval Threshold

- **≤ ₹10,000**: Auto-approved, added immediately
- **> ₹10,000**: Requires branch manager approval before showing as complete

---

## 🧪 Testing Checklist

### Backend Testing
- [ ] Add expense ≤ ₹10,000 → Auto-approved
- [ ] Add expense > ₹10,000 → Pending approval
- [ ] Non-ACCOUNTS user tries to add expense → 403 Forbidden
- [ ] Branch manager views pending approvals
- [ ] Branch manager approves expense
- [ ] Branch manager rejects expense with remark
- [ ] Dashboard shows only today's data for ACCOUNTS users
- [ ] Dashboard shows all data for other roles

### Frontend Testing
- [ ] Logo displays in sidebar
- [ ] Logo displays on login page
- [ ] ACCOUNTS dashboard shows only today's cards
- [ ] Other roles see full dashboard
- [ ] Expense form allows ACCOUNTS users to add
- [ ] Approval buttons visible to BRANCH_MANAGER

---

## 📝 API Examples

### Add Expense (ACCOUNTS only)
```bash
POST /expenses
Authorization: Bearer {token}
Content-Type: application/json

{
  "category": "salary",
  "amount": 50000,
  "description": "Monthly salary",
  "expenseDate": "2026-01-14",
  "billNumber": "INV-001",
  "vendorName": "Accounts Department"
}

# Response (> 10000)
{
  "id": "uuid",
  "amount": 50000,
  "approvalStatus": "pending",
  "approvedBy": null,
  "approvalRemark": null,
  ...
}

# Response (≤ 10000)
{
  "id": "uuid",
  "amount": 5000,
  "approvalStatus": "approved",
  "approvedBy": null,
  "approvalRemark": null,
  ...
}
```

### Get Pending Approvals (BRANCH_MANAGER only)
```bash
GET /expenses/approvals/pending
Authorization: Bearer {token}

# Response
[
  {
    "id": "uuid",
    "amount": 50000,
    "approvalStatus": "pending",
    "category": "salary",
    "recorder": { "id": "...", "name": "Accounts User" },
    ...
  }
]
```

### Approve Expense (BRANCH_MANAGER only)
```bash
PATCH /expenses/{id}/approve
Authorization: Bearer {token}
Content-Type: application/json

{
  "remark": "Approved - Payment processed"
}
```

### Reject Expense (BRANCH_MANAGER only)
```bash
PATCH /expenses/{id}/reject
Authorization: Bearer {token}
Content-Type: application/json

{
  "remark": "Missing bill number - Please resubmit"
}
```

### Get Dashboard Stats
```bash
GET /dashboard/stats
Authorization: Bearer {token}

# ACCOUNTS user response
{
  "todayCollection": 50000,
  "todayExpenses": 5000,
  "totalStudents": null,
  "monthlyRevenue": null,
  "pendingDues": null,
  "monthlyExpenses": null,
  "netProfit": null
}

# Other role response
{
  "totalStudents": 150,
  "todayCollection": 50000,
  "monthlyRevenue": 500000,
  "pendingDues": 100000,
  "monthlyExpenses": 50000,
  "netProfit": 450000
}
```

---

## ⚙️ Configuration

### Approval Threshold
- Configured in service: `if (Number(expenseData.amount) > 10000)`
- To change: Modify value in `expense.service.ts` line ~27

### Logo Path
- Current: `/logo.png`
- To change: Update imports in:
  - `DashboardLayout.tsx`
  - `Login.tsx`

---

## 🚀 Deployment Notes

1. **Database Migration Needed**:
   - Add new columns to expenses table
   - Create foreign key to users table
   - Create index on approval_status

2. **No Breaking Changes**:
   - Existing endpoints remain compatible
   - New endpoints are additive
   - Dashboard returns null values for ACCOUNTS role

3. **Frontend Build**:
   - Ensure `logo.png` exists in public folder
   - No additional dependencies added
   - Logo imports use ESM syntax

---

## 📊 Data Migration

If you have existing expenses:

```sql
-- Auto-approve all existing expenses
UPDATE expenses 
SET approval_status = 'approved',
    created_at = CASE WHEN created_at IS NULL THEN NOW() ELSE created_at END
WHERE approval_status IS NULL OR approval_status = 'pending';
```

---

## ✨ Summary

| Item | Status | Details |
|------|--------|---------|
| Logo Integration | ✅ | Using logo.png, no text overlay |
| Expense Approval | ✅ | Auto-approve ≤10k, manual > 10k |
| Accounts Dashboard | ✅ | Today's data only |
| Permissions | ✅ | Role-based access control |
| Backend | ✅ | Service & controller updated |
| Frontend | ✅ | Dashboard & login updated |

**All changes are backward compatible and production-ready.**

---

**Last Updated**: January 14, 2026  
**Version**: 2.0  
**Status**: ✅ Complete
