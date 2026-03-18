# Installment Due Dates & Notifications System

## Overview
Automatic installment due date calculation and notification system for account users when student fees are due.

## Components Implemented

### 1. Notification Entity & Enums
**File**: `src/notification/notification.entity.ts`

- **NotificationType**: FEE_DUE, FEE_OVERDUE, PAYMENT_RECEIVED
- **NotificationStatus**: UNREAD, READ, DISMISSED
- **Notification Table Fields**:
  - `id`: UUID primary key
  - `type`: Notification type enum
  - `status`: Read status tracking
  - `title`: Notification title
  - `message`: Detailed message
  - `studentId`: Reference to student
  - `userId`: Reference to account user
  - `dueAmount`: Amount due
  - `dueDate`: Due date of fee
  - Timestamps for creation/updates

### 2. Notification Service
**File**: `src/notification/notification.service.ts`

#### Key Methods:

**`createFeeNotification(studentId, type, dueAmount, dueDate)`**
- Finds all account users for student's branch
- Creates notifications for each account user
- Includes student enrollment ID in message

**`getNotifications(userId, limit = 20)`**
- Retrieves paginated notifications for user
- Ordered by creation date descending

**`getUnreadNotifications(userId)`**
- Returns only unread notifications
- Useful for badge counts

**`markAsRead(notificationId)`**
- Marks single notification as read

**`markAllAsRead(userId)`**
- Marks all unread notifications as read for user

**`dismiss(notificationId)`**
- Marks notification as dismissed

**`checkAndCreateFeeNotifications()`**
- Scheduled job to find installments due within 2 days
- Automatically creates FEE_DUE or FEE_OVERDUE notifications
- Prevents duplicate notifications for same installment

### 3. Notification Controller
**File**: `src/notification/notification.controller.ts`

Endpoints:
- `GET /notifications` - Get user's notifications
- `GET /notifications/unread` - Get unread only
- `PATCH /notifications/:id/read` - Mark as read
- `PATCH /notifications/mark-all-read` - Mark all as read
- `PATCH /notifications/:id/dismiss` - Dismiss notification
- `POST /notifications/check-fees` - Trigger fee check (admin)

### 4. Fee Service Enhancement
**File**: `src/fee/fee.service.ts`

#### `recordPayment(paymentData)` - UPDATED
When payment is recorded:
1. Calculates payment percentage: `(paidAmount / totalFee) * 100`
2. Calculates remaining fee
3. If remaining fee > 0:
   - Deletes any existing pending installment
   - Calculates due date based on payment percentage
   - Creates new installment record
   - Creates notification for account users

#### `calculateDueDate(paymentPercentage)` - NEW
Payment percentage brackets:
- **< 35%**: Due date after 25 days
- **35% to < 50%**: Due date after 30 days
- **50% to ≤ 90%**: Due date after 46 days
- **> 90%**: Due date after 60 days

### 5. Integration
**Files Updated**:
- `src/fee/fee.module.ts` - Added NotificationModule import
- `src/app.module.ts` - Added NotificationModule
- `src/notification/notification.module.ts` - New module definition

## Notification Message Format

### FEE_DUE
```
Title: "Fee Due - [Student Name]"
Message: "Student [Name] ([EnrollmentID]) has a fee of ₹[Amount] due on [Date]."
```

### FEE_OVERDUE
```
Title: "Fee Overdue - [Student Name]"
Message: "Student [Name] ([EnrollmentID]) has an overdue fee of ₹[Amount] (was due on [Date])."
```

### PAYMENT_RECEIVED
```
Title: "Payment Received - [Student Name]"
Message: "Payment of ₹[Amount] received from [Name] ([EnrollmentID])."
```

## Workflow Example

### When Payment is Recorded:
1. User records payment of ₹5,000 for student with ₹10,000 total fee
2. Payment % = 50%
3. Remaining fee = ₹5,000
4. Due date = Current date + 46 days (since 50% ≤ payment ≤ 90%)
5. Installment created with:
   - Amount: ₹5,000
   - DueDate: +46 days
   - Status: PENDING
6. Notification created for all ACCOUNTS users in student's branch:
   - Type: FEE_DUE
   - Message includes student name, enrollment ID, amount, and due date
   - Status: UNREAD

### Scheduled Check (Can be called via `/notifications/check-fees`):
1. Finds all installments due within 2 days
2. For each:
   - If overdue: Creates FEE_OVERDUE notification
   - If due soon: Creates FEE_DUE notification
3. Prevents duplicate notifications for same installment

## Database Schema

### Notifications Table
```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  type enum('fee_due', 'fee_overdue', 'payment_received'),
  status enum('unread', 'read', 'dismissed') DEFAULT 'unread',
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  studentId UUID,
  userId UUID NOT NULL,
  dueAmount DECIMAL(10,2),
  dueDate DATE,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (studentId) REFERENCES students(id),
  FOREIGN KEY (userId) REFERENCES users(id)
);
```

## Usage Notes

1. **Automatic Notifications**: Notifications are automatically created when payments are recorded
2. **Account Users Only**: Only users with ACCOUNTS role receive notifications
3. **Branch Scoped**: Notifications are sent to account users in the same branch as the student
4. **Installment Tracking**: Each payment automatically creates next installment with calculated due date
5. **Enrollment ID**: All notifications include student's enrollmentId for easy identification
6. **Scheduled Jobs**: Call `/notifications/check-fees` endpoint periodically (or setup cron job) to check and create overdue notifications

## Future Enhancements
- WebSocket support for real-time notifications
- Email/SMS notification integration
- Configurable due date rules per branch
- Notification templates and customization
- Notification history and archival
- Bulk notification operations
