# Notifications API - Quick Reference

## Base URL
```
http://localhost:3000
```

## Authentication
All endpoints require JWT Bearer token in Authorization header:
```
Authorization: Bearer <jwt_token>
```

## Endpoints

### 1. Get User Notifications
```http
GET /notifications
Content-Type: application/json
Authorization: Bearer <token>
```
**Response**:
```json
[
  {
    "id": "uuid",
    "type": "fee_due",
    "status": "unread",
    "title": "Fee Due - John Doe",
    "message": "Student John Doe (STU-20260114-12345) has a fee of ₹5000 due on Jan 20, 2026.",
    "studentId": "uuid",
    "userId": "uuid",
    "dueAmount": 5000,
    "dueDate": "2026-01-20",
    "createdAt": "2026-01-14T...",
    "updatedAt": "2026-01-14T..."
  }
]
```

### 2. Get Unread Notifications Only
```http
GET /notifications/unread
Content-Type: application/json
Authorization: Bearer <token>
```
**Returns**: Array of unread notifications only

### 3. Mark Single Notification as Read
```http
PATCH /notifications/{notificationId}/read
Content-Type: application/json
Authorization: Bearer <token>
```
**Response**:
```json
{
  "success": true
}
```

### 4. Mark All Notifications as Read
```http
PATCH /notifications/mark-all-read
Content-Type: application/json
Authorization: Bearer <token>
```
**Response**:
```json
{
  "success": true
}
```

### 5. Dismiss Notification
```http
PATCH /notifications/{notificationId}/dismiss
Content-Type: application/json
Authorization: Bearer <token>
```
**Response**:
```json
{
  "success": true
}
```

### 6. Check and Create Fee Notifications
```http
POST /notifications/check-fees
Content-Type: application/json
Authorization: Bearer <token>
```
**Response**:
```json
{
  "success": true,
  "message": "Fee notifications checked and created"
}
```
**Triggers**: Creates FEE_DUE/FEE_OVERDUE notifications for installments due within 2 days

---

## Payment Recording (Existing Endpoint)
When recording a payment via `/fees/payment`, the system automatically:
1. Creates/updates installment with calculated due date
2. Sends notifications to all account users in student's branch

```http
POST /fees/payment
Content-Type: application/json
Authorization: Bearer <token>

{
  "studentId": "uuid",
  "amount": 5000,
  "paymentMode": "cash",
  "transactionId": "TXN123",
  "remarks": "First installment"
}
```

**Response includes**:
- Receipt number (auto-generated)
- Payment confirmation
- Next installment details
- Notifications sent to account users

---

## Notification Types

### FEE_DUE
- **When**: Created when payment is recorded (if balance remaining)
- **When**: Also created by scheduled check for upcoming dues
- **Status**: Shows upcoming due date

### FEE_OVERDUE  
- **When**: Created by scheduled check for past due dates
- **Status**: Indicates overdue situation

### PAYMENT_RECEIVED
- **When**: Future use for payment confirmation notifications
- **Status**: Records successful payment

---

## Installment Due Date Rules

| Payment Percentage | Due Date Offset |
|-------------------|-----------------|
| < 35%             | +25 days        |
| 35% - 50%         | +30 days        |
| 50% - 90%         | +46 days        |
| > 90%             | +60 days        |

**Example**:
- Total Fee: ₹10,000
- Payment: ₹5,000 (50%)
- Remaining: ₹5,000
- Due Date: Current date + 46 days
- Notification sent to all ACCOUNTS users

---

## Notification Status Flow

```
UNREAD (initial)
    ↓
  [User reads notification]
    ↓
   READ
    ↓
[User dismisses/archives]
    ↓
DISMISSED
```

---

## Cron Job Setup (Recommended)

To periodically check for fees due:

```javascript
// In your scheduler service
@Cron('0 */6 * * *')  // Every 6 hours
async checkFeeDueDates() {
  await this.notificationService.checkAndCreateFeeNotifications();
}
```

Or call manually:
```bash
curl -X POST http://localhost:3000/notifications/check-fees \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json"
```

---

## Error Handling

| Status Code | Meaning |
|------------|---------|
| 200        | Success |
| 401        | Unauthorized (missing/invalid token) |
| 403        | Forbidden (insufficient permissions) |
| 404        | Notification not found |
| 500        | Server error |

---

## Response Format

All API responses follow standard format:
```json
{
  "success": true/false,
  "data": {...},
  "message": "string"
}
```

---

## Integration with Frontend

### React Example

```typescript
// Fetch notifications
const { data: notifications } = useQuery('notifications', async () => {
  const response = await api.get('/notifications');
  return response.data;
});

// Mark as read
const markAsRead = async (notificationId) => {
  await api.patch(`/notifications/${notificationId}/read`);
  queryClient.invalidateQueries('notifications');
};

// Get unread count
const unreadCount = notifications?.filter(n => n.status === 'unread').length || 0;
```

---

## Best Practices

1. **Poll for updates** (every 30-60 seconds):
   ```javascript
   setInterval(() => {
     fetchNotifications();
   }, 60000); // Every minute
   ```

2. **Mark as read** when user views notifications:
   ```javascript
   markAllAsRead(userId);
   ```

3. **Show badge** for unread count:
   ```jsx
   <Badge count={unreadCount}>
     <Bell />
   </Badge>
   ```

4. **Call check-fees endpoint** daily or on demand:
   ```bash
   # Daily at 6 AM via cron
   0 6 * * * curl -X POST ... /notifications/check-fees
   ```

5. **Filter by type** in UI:
   ```javascript
   const feeDueNotifications = notifications?.filter(
     n => n.type === 'fee_due'
   );
   ```

---

**Last Updated**: January 14, 2026
**Version**: 1.0
