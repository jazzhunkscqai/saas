# System Diagrams - Notification & Installment System

## 1. Payment Processing Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Payment Recording Request                     │
│                   POST /fees/payment                             │
│         {studentId, amount, paymentMode, ...}                   │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
                 ┌───────────────────┐
                 │  FeeService       │
                 │ recordPayment()   │
                 └───────┬───────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
        ▼                ▼                ▼
   ┌─────────┐    ┌──────────────┐  ┌──────────────┐
   │Generate │    │ Validate     │  │Update        │
   │Receipt  │    │Student Exists│  │paidAmount    │
   │Number   │    └──────────────┘  └──────────────┘
   └─────────┘
        │
        ▼
   ┌─────────────────────┐
   │ Calculate Payment   │
   │ Percentage          │
   │ (paidAmount/        │
   │  totalFee * 100)    │
   └────────┬────────────┘
            │
        ┌───┴────────┐
        │            │
        ▼            ▼
   ┌──────────┐ ┌──────────────┐
   │ < 35%?   │ │ Delete old   │
   │ ─────────┤ │ pending      │
   │ 35%-50%? │ │ installment  │
   │ ─────────┤ │              │
   │ 50%-90%? │ └──────────────┘
   │ ─────────┤       │
   │ > 90%?   │       ▼
   └──────────┘ ┌──────────────────┐
      │         │ Calculate due    │
      │         │ date based on %  │
      │         │ 25/30/46/60 days │
      │         └──────────────────┘
      │                 │
      └─────────┬───────┘
                │
                ▼
        ┌──────────────────┐
        │ Create           │
        │ Installment      │
        │ (amount, date,   │
        │  status:PENDING) │
        └──────────────────┘
                │
                ▼
        ┌──────────────────────────────┐
        │ Create Notifications         │
        │ for all ACCOUNTS users       │
        │ in student's branch          │
        └────────────────┬─────────────┘
                         │
                         ▼
                ┌───────────────────────────┐
                │ Return Receipt &          │
                │ Confirmation              │
                └───────────────────────────┘
```

---

## 2. Installment Due Date Decision Tree

```
                    Payment Percentage
                          │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
          ▼                 ▼                 ▼
      < 35%?            35%-50%?          50%-90%?
          │                 │                 │
          │YES              │YES              │YES
          ▼                 ▼                 ▼
        +25              +30                +46
       days              days               days
          │                 │                 │
          └─────────┬───────┴────────┬────────┘
                    │                │
                    │           NOT 50%-90%?
                    │                │
                    │               YES
                    │                │
                    │                ▼
                    │              >90%?
                    │                │
                    │               YES
                    │                │
                    │                ▼
                    │              +60
                    │              days
                    │                │
                    └────────┬───────┘
                             │
                    ┌────────▼─────────┐
                    │ Calculate new    │
                    │ due date         │
                    │ Today + N days   │
                    └──────────────────┘
```

---

## 3. Notification Creation & Distribution

```
┌──────────────────────────────────────────┐
│      Payment Successfully Recorded       │
└────────────────┬───────────────────────┘
                 │
                 ▼
    ┌────────────────────────────┐
    │ Trigger Notification Flow  │
    │ createFeeNotification()    │
    └────────────┬───────────────┘
                 │
        ┌────────┴────────┐
        │                 │
        ▼                 ▼
    ┌──────────┐    ┌──────────────┐
    │Get       │    │Get all       │
    │Student   │    │ACCOUNTS      │
    │& Branch  │    │users in      │
    │Details   │    │branch        │
    └────┬─────┘    └────┬─────────┘
         │               │
         └───────┬───────┘
                 │
                 ▼
    ┌──────────────────────────────┐
    │ For Each Account User:       │
    │                              │
    │ 1. Generate notification     │
    │    - Title: "Fee Due - {}"   │
    │    - Message: Full details   │
    │    - Type: FEE_DUE           │
    │    - Status: UNREAD          │
    │                              │
    │ 2. Link to Student           │
    │                              │
    │ 3. Link to User              │
    │                              │
    │ 4. Save to Database          │
    └──────────┬───────────────────┘
               │
        ┌──────┴──────┐
        │             │
        ▼             ▼
    User1        User2
    UNREAD       UNREAD
    │            │
    [NOTIFIED]   [NOTIFIED]
        │            │
        └──────┬─────┘
               │
        ┌──────▼──────┐
        │Users see    │
        │notifications│
        │in dashboard │
        └─────────────┘
```

---

## 4. Database Schema Relationship Diagram

```
┌──────────────────┐
│     Students     │
├──────────────────┤
│ id (PK)          │
│ name             │
│ enrollmentId     │
│ totalFee         │ ◄─────────┐
│ paidAmount       │           │
│ branchId (FK)    │           │
└────────┬─────────┘           │
         │                     │
         │ 1:N                 │
         │                 ┌───┴──────────────┐
         │                 │ has_many         │
         │                 │                  │
         │                 ▼                  │
         │         ┌──────────────────┐      │
         │         │   Installments   │      │
         │         ├──────────────────┤      │
         │         │ id (PK)          │      │
         │         │ studentId (FK)   ├──────┘
         │         │ amount           │
         │         │ dueDate          │
         │         │ status           │
         │         └──────────────────┘
         │
         │ 1:N
         │
         ▼
    ┌──────────────────────┐
    │   Notifications      │
    ├──────────────────────┤
    │ id (PK)              │
    │ type                 │ (FEE_DUE, FEE_OVERDUE, PAYMENT_RECEIVED)
    │ status               │ (UNREAD, READ, DISMISSED)
    │ title                │
    │ message              │
    │ studentId (FK)  ────►│ References Students
    │ userId (FK)    ────┐ │ References Users
    │ dueAmount           │ │
    │ dueDate             │ │
    │ createdAt           │ │
    │ updatedAt           │ │
    └──────────────────────┘ │
                             │
    ┌────────────────────┐   │
    │      Users         │   │
    ├────────────────────┤   │
    │ id (PK)            │   │
    │ email              │   │
    │ role               │   │
    │ branchId (FK)      │   │
    │ name               │   │
    └────────────────────┘◄──┘
         │
         │ 1:N
         │
         ▼
    ┌──────────────────┐
    │   Branches       │
    ├──────────────────┤
    │ id (PK)          │
    │ name             │
    │ location         │
    └──────────────────┘
```

---

## 5. API Endpoint Flow

```
Client Request
      │
      ▼
┌─────────────────────────────┐
│   API Endpoint Router       │
│                             │
│  /notifications             │
│  /notifications/unread      │
│  /notifications/:id/read    │
│  /notifications/mark-all... │
│  /notifications/:id/dismiss │
│  /notifications/check-fees  │
└────────────┬────────────────┘
             │
             ▼
┌────────────────────────┐
│ NotificationController │
│                        │
│ @GetMapping()          │
│ @GetMapping('unread')  │
│ @PatchMapping(':id/r') │
│ @PatchMapping('mark')  │
│ @PatchMapping(':id/d') │
│ @PostMapping('check')  │
└────────────┬───────────┘
             │
             ▼
┌────────────────────────┐
│ NotificationService    │
│                        │
│ getNotifications()     │
│ getUnreadOnly()        │
│ markAsRead()           │
│ markAllAsRead()        │
│ dismissNotification()  │
│ checkAndCreate...()    │
└────────────┬───────────┘
             │
             ▼
┌────────────────────────┐
│ Repository Queries     │
│ (TypeORM)              │
│                        │
│ Find by userId         │
│ Find by status         │
│ Update status          │
│ Delete old records     │
└────────────┬───────────┘
             │
             ▼
┌────────────────────────┐
│ PostgreSQL Database    │
│ notifications table    │
└────────────────────────┘
```

---

## 6. Fee Status Progression

```
Total Fee: ₹50,000
───────────────────────────────────────────────────────

Payment 1: ₹15,000 (30% paid)
├─ Remaining: ₹35,000
├─ Installment Due: Today + 25 days ──► FEE_DUE Notification
└─ Status: Pending Collection

Payment 2: ₹15,000 (45% paid cumulative)
├─ Previous Installment: DELETED
├─ New Remaining: ₹20,000
├─ New Installment Due: Today + 30 days ──► NEW FEE_DUE Notification
└─ Status: Pending Collection

Payment 3: ₹20,000 (70% paid cumulative)
├─ Previous Installment: DELETED
├─ New Remaining: ₹15,000
├─ New Installment Due: Today + 46 days ──► NEW FEE_DUE Notification
└─ Status: Pending Collection

Overdue Check (Scheduled Job)
├─ If Due Date < Today ─────────────────► FEE_OVERDUE Notification
├─ If Due Date < Today + 2 days ───────► FEE_DUE Notification
└─ If No notification exists ──────────► Create New Notification

Payment 4: ₹15,000 (100% paid)
├─ Previous Installment: DELETED
├─ Remaining: ₹0
├─ Status: FULLY PAID
└─ No New Installment Created
```

---

## 7. User Journey - Account Staff

```
Account Staff Member
│
├─ Logs into System
│  └─ Receives JWT Token
│
├─ Dashboard Shows Notification Badge
│  ├─ Unread Count: 3
│  └─ [BELL ICON 🔴 3]
│
├─ Clicks Notification Center
│  │
│  └─ Sees All Notifications
│     ├─ Notification 1: Fee Due - John Doe (STU-001) ₹35,000 due Jan 20
│     ├─ Notification 2: Fee Due - Jane Smith (STU-002) ₹20,000 due Jan 25
│     └─ Notification 3: Fee Overdue - Mike Johnson (STU-003) ₹10,000 (overdue)
│
├─ Reviews Each Notification
│  │
│  └─ Clicks "Mark as Read"
│     └─ Notification Status: UNREAD → READ
│
├─ Follows Up with Student (Takes Action)
│  ├─ Calls John Doe
│  ├─ Reminds about Fee Due
│  └─ (Student may make payment)
│
└─ Dismisses Notification Once Addressed
   └─ Notification Status: READ → DISMISSED
```

---

## 8. Data Flow Diagram

```
┌──────────────────┐
│   Payment Form   │
│   (Frontend)     │
└────────┬─────────┘
         │ POST /fees/payment
         ▼
    ┌─────────────────────────┐
    │  FeeController          │
    │  recordPayment()        │
    └─────────────┬───────────┘
                  │
                  ▼
    ┌─────────────────────────────┐
    │  FeeService                 │
    │  1. recordPayment()         │
    │  2. calculateDueDate()      │
    │  3. createInstallment()     │
    └──────────┬────────────────┬─┘
               │                │
        ┌──────▼──────┐    ┌────▼──────────────┐
        │ FeePayment  │    │ Installment       │
        │ Entity      │    │ Entity            │
        │ (DB Save)   │    │ (DB Save)         │
        └─────────────┘    └────┬──────────────┘
                                │
                                ▼
                    ┌─────────────────────────┐
                    │  NotificationService    │
                    │  createFeeNotification()│
                    └──────────┬──────────────┘
                               │
                ┌──────────────┼──────────────┐
                │              │              │
                ▼              ▼              ▼
        ┌──────────────┐  ┌────────────┐  ┌────────┐
        │ Find Student │  │Find Users  │  │ Create │
        │              │  │in Branch   │  │Notif.  │
        └──────────────┘  └────────────┘  │Entity  │
                                          └───┬────┘
                                              │
                                              ▼
                                  ┌──────────────────┐
                                  │ Notification     │
                                  │ Entity           │
                                  │ (DB Save)        │
                                  └──────────────────┘
                                              │
                                              ▼
                                  ┌──────────────────┐
                                  │ User Dashboard   │
                                  │ (Frontend)       │
                                  │ Shows Notification
                                  └──────────────────┘
```

---

## 9. Payment Percentage to Due Date Mapping

```
Payment %   Range Visualization         Due Date
─────────────────────────────────────────────────
0%  ──────  [░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░]  25 days
10% ──────  [████░░░░░░░░░░░░░░░░░░░░░░░░░░░░]  25 days
35% ──────  [████████████░░░░░░░░░░░░░░░░░░░░░]  30 days
50% ──────  [██████████████████░░░░░░░░░░░░░░░]  46 days
90% ──────  [██████████████████████████████░░░]  60 days
100%────────[████████████████████████████████]   Paid ✓
```

---

## 10. Module Dependency Tree

```
                    AppModule
                       │
          ├────────────┼────────────┐
          │            │            │
          ▼            ▼            ▼
      AuthModule   FeeModule    NotificationModule
                       │            │
                       │        ┌───┴─────┐
                       │        │          │
                       ▼        ▼          ▼
                 StudentModule TypeORM  UserModule
                              │         │
                              ▼         ▼
                          Entities:
                          ├─ Notification
                          ├─ Installment
                          ├─ FeePayment
                          ├─ Student
                          └─ User
```

---

**Diagrams Created**: 10  
**Components Visualized**: All major flows and relationships  
**Last Updated**: January 14, 2026
