# Quick Reference - Notification & Installment System

## 🎯 What This System Does

**Automatic installment scheduling + account user notifications**

When a payment is recorded:
1. System calculates payment percentage
2. Calculates next installment due date (25/30/46/60 days)
3. Creates installment record
4. **Automatically notifies all ACCOUNTS users in that branch**

---

## 📦 System Components

| Component | Location | Purpose |
|-----------|----------|---------|
| Entity | `src/notification/notification.entity.ts` | Data model |
| Service | `src/notification/notification.service.ts` | Business logic |
| Controller | `src/notification/notification.controller.ts` | API endpoints |
| Module | `src/notification/notification.module.ts` | DI setup |

---

## 🔄 Due Date Calculation Rules

```
Payment %  │  Due Date
═══════════╪════════════════
  < 35%    │  Today + 25 days
35% - 50%  │  Today + 30 days  
50% - 90%  │  Today + 46 days
  > 90%    │  Today + 60 days
```

---

## 🔌 API Quick Reference

| Endpoint | Method | What It Does |
|----------|--------|------------|
| `/notifications` | GET | Get all notifications |
| `/notifications/unread` | GET | Get unread only |
| `/notifications/:id/read` | PATCH | Mark as read |
| `/notifications/mark-all-read` | PATCH | Mark all as read |
| `/notifications/:id/dismiss` | PATCH | Dismiss/archive |
| `/notifications/check-fees` | POST | Trigger fee check job |

---

## 💡 Example Workflow

```
Student: John (Total Fee: ₹50,000)
├─ Payment 1: ₹15,000 (30% paid)
│  ├─ Remaining: ₹35,000
│  ├─ Due Date: +25 days
│  └─ Notifications: Sent to all ACCOUNTS users ✓
├─ Payment 2: ₹15,000 (45% paid total)
│  ├─ Old installment deleted
│  ├─ Remaining: ₹20,000
│  ├─ Due Date: +30 days
│  └─ New Notifications: Sent ✓
└─ Payment 3: ₹20,000 (70% paid total)
   ├─ Old installment deleted
   ├─ Remaining: ₹15,000
   ├─ Due Date: +46 days
   └─ New Notifications: Sent ✓
```

---

## 🗂️ Database Tables

### notifications
```
id (UUID) | type | status | title | message | student_id | user_id | due_amount | due_date | created_at
```

### installments (updated)
```
id | student_id | amount | due_date | status | created_at
```

---

## 🚀 How Payment Flow Works

```
1. POST /fees/payment
   ↓
2. FeeService.recordPayment()
   ├─ Generate receipt
   ├─ Save payment
   ├─ Update student.paidAmount
   └─ Calculate percentage
   ↓
3. Delete old pending installment
   ↓
4. Calculate due date (25/30/46/60 days)
   ↓
5. Create new installment with due date
   ↓
6. NotificationService.createFeeNotification()
   ├─ Get student + branch
   ├─ Find all ACCOUNTS users in branch
   └─ Create notifications for each user
   ↓
7. Return payment receipt + confirmation
```

---

## 📋 Notification Status Lifecycle

```
UNREAD (default)
  ↓ [User reads]
READ
  ↓ [User dismisses]
DISMISSED
```

**Note**: Only UNREAD and READ are typical. DISMISSED is for archiving.

---

## 🔐 Authorization

- All endpoints require **JWT token**
- Only **authenticated users** can access
- Users can only see **their own** notifications
- **ACCOUNTS role** receives fee notifications

---

## ⚙️ Code Integration Points

### In FeeService
```typescript
// After saving payment:
const paymentPercentage = (student.paidAmount / student.totalFee) * 100;
const dueDate = this.calculateDueDate(paymentPercentage);

// Delete old installment:
await this.installmentRepository.delete({
  studentId: student.id,
  status: PaymentStatus.PENDING,
});

// Create new installment:
const installment = this.installmentRepository.create({
  studentId, amount: remainingFee, dueDate, status: PaymentStatus.PENDING,
});

// Notify account users:
await this.notificationService.createFeeNotification(
  student.id, NotificationType.FEE_DUE, remainingFee, dueDate
);
```

---

## 🧪 Quick Test Sequence

```bash
# 1. Login as ACCOUNTS user
curl -X POST localhost:3000/auth/login

# 2. Record payment (30% of total)
curl -X POST localhost:3000/fees/payment \
  -H "Authorization: Bearer TOKEN" \
  -d '{"studentId":"...", "amount":15000}'

# 3. Check notifications created
curl -X GET localhost:3000/notifications \
  -H "Authorization: Bearer TOKEN"

# Expected: Notification shows due date +25 days
```

---

## 🐛 Debugging Tips

**Notification not created?**
- Check student exists in database
- Verify student has a branch
- Confirm ACCOUNTS users exist in that branch
- Check fee.service logs for error

**Wrong due date?**
- Verify payment percentage calculation
- Check calculateDueDate logic
- Confirm old installment was deleted

**Duplicate notifications?**
- Check if old installment deletion failed
- Verify notification creation only on new payment
- Review timestamps in database

---

## 📊 Key Files to Know

| File | What's There | Key Methods |
|------|-------------|------------|
| `notification.service.ts` | Notification logic | createFeeNotification, checkAndCreateFeeNotifications |
| `fee.service.ts` | Payment logic | recordPayment, calculateDueDate |
| `notification.controller.ts` | API endpoints | get, getUnread, markAsRead, dismiss, checkFees |

---

## 🎯 Success Indicators

✅ Notification created after payment  
✅ Due date is correct (25/30/46/60 days)  
✅ All ACCOUNTS users notified  
✅ Old installment deleted  
✅ API endpoints respond correctly  
✅ Status updates work  

---

## 📞 Common Questions

**Q: How often should I call `/check-fees`?**  
A: Daily or when needed. Best with scheduled cron job.

**Q: Can notifications be disabled?**  
A: Currently no, they always create. Can add preferences later.

**Q: What if payment equals total fee?**  
A: No installment created (remainingFee = 0).

**Q: Multiple ACCOUNTS users, all get notified?**  
A: Yes, system sends to all in the same branch.

**Q: Can I modify due date rules?**  
A: Yes, update `calculateDueDate()` method in fee.service.ts

---

## 🔗 Related Files

- Database migrations: `src/config/typeorm.config.ts`
- Student entity: `src/student/student.entity.ts`
- User entity: `src/users/user.entity.ts`
- Enums: `src/common/enums.ts`

---

## 📚 Full Documentation

- **System Overview**: NOTIFICATION_SYSTEM.md
- **API Guide**: NOTIFICATIONS_API_GUIDE.md
- **Testing**: TESTING_GUIDE.md
- **Implementation Details**: FINAL_IMPLEMENTATION_SUMMARY.md

---

**Quick Help**: Use `grep -r "createFeeNotification\|calculateDueDate" src/` to find related code.
