# Testing Guide - Notification & Installment System

## Prerequisites
- Backend running on `http://localhost:3000`
- Database seeded with test data
- Valid JWT tokens obtained

## Test Flow Overview
```
1. Login as ACCOUNTS user → Get JWT token
2. Record payment at 30% of total fee → Installment due in 25 days
3. Record payment at 45% of total fee → Installment due in 30 days
4. Record payment at 70% of total fee → Installment due in 46 days
5. Record payment at 95% of total fee → Installment due in 60 days
6. Check notifications appear for ACCOUNTS users
7. Mark notifications as read/dismissed
8. Verify installment creation and due dates
```

---

## Step 1: Login and Get JWT Token

### Request
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "accounts@coaching.com",
    "password": "password123"
  }'
```

### Expected Response
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "email": "accounts@coaching.com",
    "name": "Accounts Manager",
    "role": "accounts"
  }
}
```

### Save Token
```bash
export ACCOUNTS_TOKEN="<accessToken_from_response>"
```

---

## Step 2: Get Student List

### Request
```bash
curl -X GET http://localhost:3000/students \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json"
```

### Expected Response
```json
[
  {
    "id": "uuid-student-1",
    "name": "John Doe",
    "enrollmentId": "STU-20260101-001",
    "totalFee": 50000,
    "paidAmount": 0,
    "branchId": "uuid",
    "branch": {
      "id": "uuid",
      "name": "Main Branch"
    }
  },
  ...
]
```

### Save Student ID
```bash
export STUDENT_ID="<id_from_response>"
```

---

## Step 3: Record Payment (30% of Total Fee)

### Calculation
```
Total Fee: 50,000
Payment: 15,000 (30%)
Expected Installment: Remaining 35,000 due in 25 days
```

### Request
```bash
curl -X POST http://localhost:3000/fees/payment \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "'$STUDENT_ID'",
    "amount": 15000,
    "paymentMode": "cash",
    "transactionId": "TXN20260114001",
    "remarks": "First installment - 30%"
  }'
```

### Expected Response
```json
{
  "id": "uuid",
  "receiptNumber": "RCP-000001",
  "studentId": "uuid",
  "amount": 15000,
  "paymentMode": "cash",
  "transactionId": "TXN20260114001",
  "remarks": "First installment - 30%",
  "createdAt": "2026-01-14T...",
  "updatedAt": "2026-01-14T..."
}
```

### Verify in Database
```bash
# Check if installment was created with +25 days
curl -X GET http://localhost:3000/students/$STUDENT_ID/installments \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN"
```

---

## Step 4: Check Notifications Created

### Request
```bash
curl -X GET http://localhost:3000/notifications \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json"
```

### Expected Response
```json
[
  {
    "id": "uuid-notif-1",
    "type": "fee_due",
    "status": "unread",
    "title": "Fee Due - John Doe",
    "message": "Student John Doe (STU-20260101-001) has a fee of ₹35000 due on Feb 08, 2026.",
    "studentId": "uuid",
    "userId": "accounts-user-uuid",
    "dueAmount": 35000,
    "dueDate": "2026-02-08",
    "createdAt": "2026-01-14T...",
    "updatedAt": "2026-01-14T..."
  }
]
```

### Verify
✅ Notification created for ACCOUNTS user  
✅ Notification has type "fee_due"  
✅ Notification has status "unread"  
✅ Due date is approximately 25 days from now  
✅ Due amount is ₹35,000 (remaining fee)

---

## Step 5: Record Payment (45% of Total Fee)

### Calculation
```
Total Fee: 50,000
Previous Paid: 15,000
This Payment: 15,000 (45% total)
Expected: Old installment deleted, new installment due in 30 days
```

### Request
```bash
curl -X POST http://localhost:3000/fees/payment \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "'$STUDENT_ID'",
    "amount": 15000,
    "paymentMode": "cheque",
    "transactionId": "CHQ-20260114-001",
    "remarks": "Second installment - 45% cumulative"
  }'
```

### Expected Behavior
- Old installment (₹35,000 due in 25 days) deleted
- New installment created: ₹20,000 due in 30 days
- New notification created to all ACCOUNTS users

### Verify Notifications
```bash
curl -X GET http://localhost:3000/notifications \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN"
```

Expected: Should now have 2 notifications (both "fee_due")

---

## Step 6: Record Payment (70% of Total Fee)

### Calculation
```
Total Fee: 50,000
Previous Paid: 30,000
This Payment: 20,000 (70% total)
Expected: Due date after 46 days, remaining ₹20,000
```

### Request
```bash
curl -X POST http://localhost:3000/fees/payment \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "'$STUDENT_ID'",
    "amount": 20000,
    "paymentMode": "bank_transfer",
    "transactionId": "BANK-20260114-001",
    "remarks": "Third installment - 70% cumulative"
  }'
```

### Verify
```bash
# Get updated installments
curl -X GET http://localhost:3000/students/$STUDENT_ID/installments \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN"
```

Expected:
- Remaining fee: ₹20,000
- Due date: 46 days from today (March 1, 2026)
- Status: PENDING

---

## Step 7: Record Payment (95% of Total Fee)

### Calculation
```
Total Fee: 50,000
Previous Paid: 50,000
This Payment: Doesn't matter - already paid
Expected: No new installment (payment >= 90%)
```

### Request
```bash
curl -X POST http://localhost:3000/fees/payment \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "'$STUDENT_ID'",
    "amount": 20000,
    "paymentMode": "cash",
    "transactionId": "TXN20260114002",
    "remarks": "Final payment - 100%"
  }'
```

### Expected Behavior
- Payment saved successfully
- No new installment created (all fees paid)
- Payment status shows PAID
- Student paidAmount equals totalFee

---

## Step 8: Test Notification Status Updates

### Mark Single Notification as Read
```bash
curl -X PATCH http://localhost:3000/notifications/uuid-notif-1/read \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json"
```

### Verify
```bash
curl -X GET http://localhost:3000/notifications \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN"
```

The notification status should change from "unread" to "read"

### Get Unread Only
```bash
curl -X GET http://localhost:3000/notifications/unread \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN"
```

Should not include the read notification

### Mark All as Read
```bash
curl -X PATCH http://localhost:3000/notifications/mark-all-read \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json"
```

### Dismiss Notification
```bash
curl -X PATCH http://localhost:3000/notifications/uuid-notif-1/dismiss \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json"
```

---

## Step 9: Test Scheduled Fee Check

### Request
```bash
curl -X POST http://localhost:3000/notifications/check-fees \
  -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
  -H "Content-Type: application/json"
```

### Expected Response
```json
{
  "success": true,
  "message": "Fee notifications checked and created"
}
```

### This Should
- Check all unpaid installments
- Find ones due within 2 days or already overdue
- Create FEE_DUE notifications for upcoming fees
- Create FEE_OVERDUE notifications for past due dates
- Prevent duplicate notifications

---

## Verification Checklist

### Payment Recording ✅
- [ ] Receipt number generated correctly (sequential)
- [ ] Student paidAmount updated
- [ ] Payment saved in database

### Installment Creation ✅
- [ ] Old pending installment deleted before creating new one
- [ ] Due date calculated correctly based on payment percentage:
  - [ ] < 35% → +25 days
  - [ ] 35%-50% → +30 days
  - [ ] 50%-90% → +46 days
  - [ ] > 90% → +60 days
- [ ] Remaining fee amount calculated correctly

### Notification System ✅
- [ ] Notifications created automatically after payment
- [ ] Notifications sent to ALL ACCOUNTS users in same branch
- [ ] Notification includes correct:
  - [ ] Student name
  - [ ] Student enrollment ID
  - [ ] Due amount
  - [ ] Due date
  - [ ] Notification type (FEE_DUE)
- [ ] Status updates work (read, dismiss, mark-all-read)
- [ ] Unread filter works correctly

### API Endpoints ✅
- [ ] GET /notifications - returns user's notifications
- [ ] GET /notifications/unread - returns only unread
- [ ] PATCH /notifications/{id}/read - marks single as read
- [ ] PATCH /notifications/mark-all-read - marks all as read
- [ ] PATCH /notifications/{id}/dismiss - dismisses notification
- [ ] POST /notifications/check-fees - triggers fee check job

### Error Handling ✅
- [ ] Payment with invalid student ID returns 404
- [ ] Negative payment amounts rejected
- [ ] Authorization errors return 401
- [ ] Missing fields return 400

---

## Database Verification

### Check Notifications Table
```sql
-- View all fee notifications
SELECT 
  n.id, n.type, n.status, n.title, 
  u.email, s.name as student_name, 
  n.due_amount, n.due_date, n.created_at
FROM notifications n
JOIN users u ON n.user_id = u.id
JOIN students s ON n.student_id = s.id
WHERE n.type = 'fee_due'
ORDER BY n.created_at DESC;

-- Count notifications by type
SELECT type, COUNT(*) as count
FROM notifications
GROUP BY type;

-- Find unread notifications
SELECT * FROM notifications
WHERE status = 'unread'
ORDER BY created_at DESC;
```

### Check Installments Table
```sql
-- View all installments
SELECT 
  i.id, i.amount, i.due_date, i.status,
  s.name as student_name, s.total_fee, s.paid_amount
FROM installments i
JOIN students s ON i.student_id = s.id
ORDER BY i.due_date;

-- Calculate remaining fees
SELECT 
  s.name, 
  s.total_fee - s.paid_amount as remaining,
  i.amount as installment_amount,
  i.due_date
FROM students s
LEFT JOIN installments i ON s.id = i.student_id
WHERE s.total_fee > s.paid_amount;
```

---

## Troubleshooting

### Notifications Not Creating
1. Check student is in database with valid branchId
2. Verify ACCOUNTS users exist in that branch
3. Check fee.service.ts logs for payment percentage calculation
4. Verify notificationService.createFeeNotification is called

### Wrong Due Date
1. Verify paymentPercentage is calculated correctly
2. Check if old installment is being deleted
3. Verify calculateDueDate logic matches requirements
4. Check database timezone settings

### Notifications Not Visible
1. Verify token is from ACCOUNTS user
2. Check notifications belong to correct userId
3. Verify authorization middleware passes ACCOUNTS role

### Duplicate Notifications
1. Check if old installment deletion works
2. Verify checkAndCreateFeeNotifications has duplicate prevention
3. Review notification creation timestamps

---

## Performance Testing

### Load Test Multiple Payments
```bash
for i in {1..100}; do
  curl -X POST http://localhost:3000/fees/payment \
    -H "Authorization: Bearer $ACCOUNTS_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"studentId":"...", "amount":5000}'
done
```

Monitor:
- Database query times
- Notification creation latency
- Server memory usage

---

## Success Criteria

✅ All tests pass  
✅ Notifications created automatically on payment  
✅ Due dates calculated correctly per percentage rules  
✅ All ACCOUNTS users in branch receive notifications  
✅ Notification status updates work correctly  
✅ API endpoints return proper responses  
✅ No duplicate notifications  
✅ Database consistency maintained

---

**Last Updated**: January 14, 2026  
**Version**: 1.0
