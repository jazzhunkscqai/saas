# unifyed - Quick Reference Card

## 🎯 What Was Done

✅ **Renamed system to "unifyed"** with logo-only branding  
✅ **Expense management** - ACCOUNTS users can add expenses  
✅ **Smart approval** - Auto-approve ≤₹10K, manual >₹10K  
✅ **Branch manager workflow** - Approve/reject large expenses  
✅ **Accounts dashboard** - Today's data only, hides totals  

---

## 🔄 How It Works

### Adding an Expense

**Accounts Staff:**
```
1. Click "Add Expense"
2. Enter amount
3. If ≤ ₹10,000 → Auto-Approved ✓
4. If > ₹10,000 → Pending (awaiting manager)
```

**Branch Manager:**
```
1. View "Pending Approvals"
2. Review expense details
3. Approve (with optional note)
4. Or reject (with mandatory reason)
```

---

## 📊 Dashboard View

### ACCOUNTS User Sees:
```
┌─────────────────────────────────┐
│ Today's Income:      ₹50,000    │
├─────────────────────────────────┤
│ Today's Expenses:     ₹5,000    │
└─────────────────────────────────┘
```

### Other Users See:
```
┌─────────────────────────────────┐
│ Total Students:          150    │
├─────────────────────────────────┤
│ Today's Income:      ₹50,000    │
│ Monthly Revenue:    ₹500,000    │
│ Pending Dues:       ₹100,000    │
│ Monthly Expenses:    ₹50,000    │
│ Net Profit:         ₹450,000    │
└─────────────────────────────────┘
```

---

## 🔐 Who Can Do What

| Action | ACCOUNTS | BRANCH_MGR | Others |
|--------|----------|-----------|--------|
| Add Expense | ✅ | ❌ | ❌ |
| View Expenses | ✅ | ✅ | ✅ |
| Approve | ❌ | ✅ | ❌ |
| See Monthly Data | ❌ | ✅ | ✅ |

---

## 💰 The ₹10,000 Rule

```
₹5,000 expense  →  Auto-approved ✓  (Same day)
₹50,000 expense →  Needs approval ⏳  (Manager reviews)
```

---

## 🔌 API Endpoints

```bash
# Add Expense (ACCOUNTS only)
POST /expenses
{ "amount": 50000, "category": "salary", ... }

# View Pending (BRANCH_MANAGER only)
GET /expenses/approvals/pending

# Approve (BRANCH_MANAGER only)
PATCH /expenses/:id/approve
{ "remark": "Approved" }

# Reject (BRANCH_MANAGER only)
PATCH /expenses/:id/reject
{ "remark": "Missing bill number" }

# Dashboard Stats (role-filtered)
GET /dashboard/stats
```

---

## 📁 Files Changed

**Backend:**
- expense.entity.ts (added approval fields)
- expense.service.ts (added approval logic)
- expense.controller.ts (added endpoints)
- dashboard.service.ts (role-based filtering)

**Frontend:**
- DashboardLayout.tsx (logo)
- Login.tsx (logo)
- Dashboard.tsx (role-based view)

---

## 🎨 Logo

**File:** `frontend/logo.png`  
**Usage:** Sidebar + Login page  
**Style:** Image only, no text  

---

## ✨ Key Features

| Feature | How It Works |
|---------|--------------|
| **Logo Branding** | unifyed logo appears in sidebar & login |
| **Expense Workflow** | Smart approval based on amount |
| **Accounts Privacy** | Today's data only, hides monthly totals |
| **Audit Trail** | Tracks who approved and why |
| **Permission Control** | Role-based restrictions enforced |

---

## 🧪 Quick Test

### As ACCOUNTS User:
```
1. Add expense ₹5,000
   → Auto-approved ✓
   
2. Add expense ₹50,000
   → Shows as "Pending" ⏳

3. View dashboard
   → Shows Today's Income & Expenses only
   → No total profit/revenue
```

### As BRANCH_MANAGER:
```
1. View pending approvals
   → See ₹50,000 pending expense
   
2. Click "Approve"
   → Enter remark (optional)
   → Status changes to "Approved" ✓
```

---

## 🚀 Deployment

1. **Backend**: Code ready, compiles clean
2. **Frontend**: Components updated, logo in place
3. **Database**: New columns added to expenses table
4. **Permissions**: Role-based rules in place

**Status:** ✅ Ready to deploy

---

## 📞 Support

### ACCOUNTS User Questions:
- "Why is my expense pending?" → Amount > ₹10K, needs manager approval
- "Why can't I see monthly profit?" → Privacy feature, accounts users see today only
- "How do I add expense?" → Click "Add Expense" button

### BRANCH_MANAGER Questions:
- "Where are pending approvals?" → /expenses/approvals/pending
- "How do I approve?" → Click "Approve" button, add optional remark
- "Can I see full dashboard?" → Yes, all metrics visible

---

## 💡 Pro Tips

1. **For ACCOUNTS staff:**
   - Add expenses ≤₹10K anytime (auto-approved)
   - Large expenses need manager review (plan ahead)

2. **For BRANCH_MANAGER:**
   - Check pending approvals daily
   - Add remarks for audit trail
   - Approvals take <1 minute usually

3. **For Admins:**
   - Logo customizable (replace logo.png)
   - Approval threshold customizable (₹10K)
   - Dashboard filtering by role (data privacy)

---

## 🎊 Summary

**unifyed** system is now:
- ✅ Professionally branded with logo
- ✅ Expense management with smart approval
- ✅ Role-based dashboard access
- ✅ Production ready

**Go live!** 🚀

---

**Quick Reference | Version 2.0 | Jan 14, 2026**
