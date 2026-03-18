# 🏗️ System Architecture

## 📐 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT LAYER                            │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │            React SPA (Port 5173)                      │  │
│  │  • TypeScript                                         │  │
│  │  • Tailwind CSS + Framer Motion                       │  │
│  │  • React Query + Zustand                              │  │
│  │  • Role-based UI rendering                            │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              ↕ HTTP/REST
┌─────────────────────────────────────────────────────────────┐
│                      API LAYER                               │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         NestJS Backend (Port 3000)                    │  │
│  │  • JWT Authentication                                 │  │
│  │  • RBAC Guards & Decorators                           │  │
│  │  • RESTful Controllers                                │  │
│  │  • Swagger Documentation                              │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              ↕ TypeORM
┌─────────────────────────────────────────────────────────────┐
│                    DATABASE LAYER                            │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │           PostgreSQL (Port 5432)                      │  │
│  │  • Multi-tenant data model                            │  │
│  │  • Branch-isolated records                            │  │
│  │  • Relational integrity                               │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 🏢 Multi-Tenant Hierarchy

```
┌──────────────────────────────────────────────────┐
│              PLATFORM LEVEL                       │
│          (SaaS Owner - YOU)                       │
│                                                   │
│  ┌─────────────────────────────────────────┐    │
│  │       Master Admin                       │    │
│  │  • Onboards coaching institutes          │    │
│  │  • Creates business accounts             │    │
│  │  • Assigns Super Admins to clients       │    │
│  │  • Platform-wide analytics (no client data) │
│  │  • Privacy: NO access to students/fees   │    │
│  └─────────────────────────────────────────┘    │
└──────────────────────────────────────────────────┘
                     │
                     ↓
┌──────────────────────────────────────────────────┐
│           BUSINESS LEVEL                          │
│  (Coaching Institute A, B, C... - YOUR CLIENTS)  │
│                                                   │
│  ┌─────────────────────────────────────────┐    │
│  │       Super Admin(s)                     │    │
│  │  (Owner of the coaching institute)       │    │
│  │  • Full business access                  │    │
│  │  • Creates branches (locations)          │    │
│  │  • Creates users (all roles)             │    │
│  │  • Configures fee rules & GST            │    │
│  │  • Complete control over their data      │    │
│  └─────────────────────────────────────────┘    │
└──────────────────────────────────────────────────┘
                     │
                     ↓
┌──────────────────────────────────────────────────┐
│             BRANCH LEVEL                          │
│  (Branch A, Branch B, Branch C, ...)             │
│                                                   │
│  ┌────────────────────────────────────────┐     │
│  │      Branch Manager                     │     │
│  │  • Branch-only access                   │     │
│  │  • Approves requests                    │     │
│  │  • Branch reports                       │     │
│  └────────────────────────────────────────┘     │
│                                                   │
│  ┌────────────────────────────────────────┐     │
│  │      Staff Users                        │     │
│  │  • Counselor (students)                 │     │
│  │  • Accounts (fees)                      │     │
│  │  • Logistics (materials)                │     │
│  └────────────────────────────────────────┘     │
│                                                   │
│  ┌────────────────────────────────────────┐     │
│  │      Students                           │     │
│  │  • Enrolled students                    │     │
│  │  • Fee records                          │     │
│  │  • Materials issued                     │     │
│  └────────────────────────────────────────┘     │
└──────────────────────────────────────────────────┘
```

---

## 🔐 Authentication Flow

```
┌──────────┐         ┌──────────┐         ┌──────────┐
│          │  Login  │          │  Verify │          │
│  Client  ├────────►│   Auth   ├────────►│   User   │
│          │         │ Service  │         │   DB     │
└────┬─────┘         └────┬─────┘         └──────────┘
     │                    │
     │   JWT Token        │
     │◄───────────────────┘
     │
     │  Authenticated Request + Token
     │
     ↓
┌──────────┐         ┌──────────┐         ┌──────────┐
│          │  Auth   │   JWT    │  Role   │   RBAC   │
│  API     ├────────►│ Strategy ├────────►│  Guard   │
│          │         │          │         │          │
└──────────┘         └──────────┘         └──────────┘
     │
     │  Authorized
     ↓
┌──────────┐
│ Business │
│  Logic   │
└──────────┘
```

---

## 🛣️ Request Flow Example

### Student Enrollment by Counselor

```
1. Frontend (Counselor Login)
   ↓
2. POST /auth/login
   ↓
3. Receive JWT Token + User Data
   ↓
4. Store in Zustand + localStorage
   ↓
5. Navigate to /students
   ↓
6. Click "Add Student"
   ↓
7. Fill Student Form
   ↓
8. POST /students (with JWT in header)
   ↓
9. Backend: JwtAuthGuard validates token
   ↓
10. Backend: Extract user.branchId from JWT
    ↓
11. Backend: Auto-assign student to user's branch
    ↓
12. Backend: Save to database
    ↓
13. Frontend: Refresh student list
    ↓
14. Display success message
```

---

## 📊 Database Schema

```
┌──────────────┐
│   Business   │
│──────────────│
│ id (PK)      │
│ name         │
│ gstNumber    │
│ ...          │
└──────┬───────┘
       │ 1:N
       ↓
┌──────────────┐       ┌──────────────┐
│    Branch    │       │     User     │
│──────────────│       │──────────────│
│ id (PK)      │       │ id (PK)      │
│ businessId   │◄──────┤ businessId   │
│ name         │  N:1  │ branchId     │
│ ...          │       │ role (enum)  │
└──────┬───────┘       │ ...          │
       │ 1:N           └──────────────┘
       ↓
┌──────────────┐
│   Student    │
│──────────────│
│ id (PK)      │
│ branchId     │
│ counselorId  │
│ totalFee     │
│ paidAmount   │
│ ...          │
└──────┬───────┘
       │ 1:N
       ├──────────────────┐
       ↓                  ↓
┌──────────────┐   ┌──────────────┐
│ FeePayment   │   │ Installment  │
│──────────────│   │──────────────│
│ id (PK)      │   │ id (PK)      │
│ studentId    │   │ studentId    │
│ amount       │   │ dueDate      │
│ receiptNo    │   │ status       │
│ ...          │   │ ...          │
└──────────────┘   └──────────────┘

       ↓
┌──────────────┐
│MaterialIssue │
│──────────────│
│ id (PK)      │
│ studentId    │
│ materialName │
│ issueNumber  │
│ ...          │
└──────────────┘
```

---

## 🎯 Role-Based Access Control

```
┌────────────────────────────────────────────────────────────┐
│                    PERMISSION MATRIX                        │
├────────────────┬───────┬───────┬───────┬───────┬──────────┤
│   Permission   │Master │Super  │Branch │Counsel│Accounts  │
│                │Admin  │Admin  │Manager│or     │/Logistics│
├────────────────┼───────┼───────┼───────┼───────┼──────────┤
│ View Dashboard │  ✅   │  ✅   │  ✅   │  ✅   │   ✅     │
│ View Students  │  ✅   │  ✅   │  ✅   │  ✅   │   ✅     │
│ Add Student    │  ✅   │  ✅   │  ✅   │  ✅   │   ❌     │
│ View Fees      │  ✅   │  ✅   │  ✅   │  ❌   │   ✅     │
│ Record Payment │  ✅   │  ✅   │  ✅   │  ❌   │   ✅     │
│ View Approvals │  ✅   │  ✅   │  ✅   │  ❌   │   ❌     │
│ Approve/Reject │  ✅   │  ✅   │  ✅   │  ❌   │   ❌     │
│ View Branches  │  ❌   │  ✅   │  ❌   │  ❌   │   ❌     │
│ Create Branch  │  ❌   │  ✅   │  ❌   │  ❌   │   ❌     │
│ Create User    │  ✅   │  ✅   │  ❌   │  ❌   │   ❌     │
│ Issue Material │  ✅   │  ✅   │  ✅   │  ❌   │   ✅     │
└────────────────┴───────┴───────┴───────┴───────┴──────────┘
```

---

## 🔄 Approval Workflow

```
┌─────────────────────────────────────────────────────────┐
│               APPROVAL REQUEST FLOW                      │
└─────────────────────────────────────────────────────────┘

Step 1: Requester (Accounts/Counselor)
   ↓
   Creates approval request
   (Fee update, Refund, Student edit)
   ↓
   POST /approvals
   ↓
   Status: PENDING
   ↓
Step 2: Notification to Branch Manager
   ↓
   Branch Manager views in /approvals
   ↓
   GET /approvals/pending
   ↓
Step 3: Decision
   ├──► Approve: PATCH /approvals/:id/approve
   │             └──► Status: APPROVED
   │                   └──► Execute action
   │
   └──► Reject:  PATCH /approvals/:id/reject
                 └──► Status: REJECTED
                       └──► Log reason
```

---

## 🎨 Frontend Architecture

```
┌───────────────────────────────────────────────┐
│              React Application                 │
├───────────────────────────────────────────────┤
│                                                │
│  ┌──────────────────────────────────────┐    │
│  │        React Router                   │    │
│  │  • Protected Routes                   │    │
│  │  • Role-based redirects               │    │
│  └──────────────────────────────────────┘    │
│                                                │
│  ┌──────────────────────────────────────┐    │
│  │      State Management                 │    │
│  │  • Zustand (auth state)               │    │
│  │  • React Query (server state)         │    │
│  └──────────────────────────────────────┘    │
│                                                │
│  ┌──────────────────────────────────────┐    │
│  │         UI Components                 │    │
│  │  • DashboardLayout (sidebar)          │    │
│  │  • Page components                    │    │
│  │  • Framer Motion animations           │    │
│  └──────────────────────────────────────┘    │
│                                                │
│  ┌──────────────────────────────────────┐    │
│  │         API Client (Axios)            │    │
│  │  • Interceptors (auth token)          │    │
│  │  • Error handling                     │    │
│  │  • Base URL configuration             │    │
│  └──────────────────────────────────────┘    │
└───────────────────────────────────────────────┘
```

---

## 🔧 Backend Module Structure

```
┌─────────────────────────────────────────────┐
│            NestJS Application                │
├─────────────────────────────────────────────┤
│                                              │
│  ┌──────────────────────────────────────┐  │
│  │      Core Modules                     │  │
│  │  • AppModule (root)                   │  │
│  │  • AuthModule (JWT + Passport)        │  │
│  │  • UsersModule                        │  │
│  └──────────────────────────────────────┘  │
│                                              │
│  ┌──────────────────────────────────────┐  │
│  │    Business Logic Modules             │  │
│  │  • BusinessModule                     │  │
│  │  • BranchModule                       │  │
│  │  • StudentModule                      │  │
│  │  • FeeModule                          │  │
│  │  • ApprovalModule                     │  │
│  │  • ExpenseModule                      │  │
│  │  • MaterialModule                     │  │
│  │  • DashboardModule                    │  │
│  └──────────────────────────────────────┘  │
│                                              │
│  ┌──────────────────────────────────────┐  │
│  │      Global Guards & Middleware       │  │
│  │  • JwtAuthGuard                       │  │
│  │  • RolesGuard                         │  │
│  │  • ValidationPipe                     │  │
│  └──────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

---

## 📦 Deployment Architecture

```
┌──────────────────────────────────────────────────┐
│                 PRODUCTION                        │
└──────────────────────────────────────────────────┘

Frontend (Static)               Backend (Node)
      ↓                              ↓
┌────────────┐              ┌──────────────┐
│   Vercel   │              │   Railway    │
│    or      │              │     or       │
│  Netlify   │              │   Heroku     │
└────────────┘              └──────────────┘
                                   ↓
                            ┌──────────────┐
                            │ PostgreSQL   │
                            │  Database    │
                            └──────────────┘

Alternative: Docker Compose
┌──────────────────────────────────────────────┐
│  docker-compose.yml                           │
│  ├─ frontend (Nginx)                         │
│  ├─ backend (Node)                           │
│  └─ database (PostgreSQL)                    │
└──────────────────────────────────────────────┘
```

---

## 🌟 Key Design Decisions

### 1. Multi-Tenancy
- Business-level isolation for SaaS
- Branch-level data segregation
- Automatic data filtering in queries

### 2. RBAC Implementation
- Decorator-based permission checks
- Guard-based route protection
- Frontend menu filtering

### 3. API Design
- RESTful conventions
- Consistent response format
- Swagger documentation

### 4. State Management
- Server state: React Query (cache + sync)
- Client state: Zustand (auth + UI)
- Persistent: localStorage

### 5. Security
- JWT tokens with expiration
- Password hashing (bcrypt)
- Role-based endpoint protection
- Branch-isolated queries

---

## 🗄️ Multi-Tenant Database Architecture

This application uses a **database-per-tenant** multi-tenancy model for maximum security and data isolation.

### Database Structure

```
┌─────────────────────────────────────────────────────────────┐
│                    MASTER DATABASE                          │
│                  (coaching_saas)                            │
├─────────────────────────────────────────────────────────────┤
│ Tables:                                                     │
│   • businesses - Business/client information                │
│   • users - All users (with businessId reference)           │
│   • chat_messages - Cross-tenant communication (tickets)    │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ Creates on Business Registration
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              TENANT DATABASE                                │
│          (tenant_{business_uuid})                           │
├─────────────────────────────────────────────────────────────┤
│ Tables:                                                     │
│   • branches - Business locations                           │
│   • students - Enrolled students                            │
│   • fee_payments - Payment records                          │
│   • installments - Fee installment schedules                │
│   • approvals - Approval workflow items                     │
│   • expenses - Business expenses                            │
│   • material_issues - Material distribution records         │
│   • notifications - User notifications                      │
└─────────────────────────────────────────────────────────────┘
```

### Key Components

#### TenantService (`/backend/src/tenant/tenant.service.ts`)
- Manages database connections for each tenant
- Creates new databases when businesses are registered
- Connection pooling for efficient resource usage
- Automatic schema synchronization for tenant databases

### How It Works

1. **Business Registration**: When a new business is created:
   - A record is created in the master `businesses` table
   - `TenantService.createTenantDatabase()` creates a new PostgreSQL database
   - Database name format: `tenant_{businessId}` (UUIDs have `-` replaced with `_`)
   - Schema is automatically synchronized with tenant entities

2. **Request Handling**: When a user makes an API request:
   - JWT token contains `businessId`
   - Controller extracts `businessId` from `req.user.businessId`
   - Service uses `TenantService.getTenantConnection(businessId)`
   - All queries are scoped to the tenant's database

3. **Data Isolation**: Each business has:
   - Completely separate database
   - No cross-tenant data access possible
   - Independent schema migrations possible
   - Can be backed up/restored independently

### Entity Distribution

**Master Database Entities:**
- `User` - All system users (references businessId)
- `Business` - Business/organization details
- `ChatMessage` - For ticket system (cross-tenant communication)

**Tenant Database Entities:**
- `Branch`, `Student`, `FeePayment`, `Installment`
- `Approval`, `Expense`, `MaterialIssue`, `Notification`

### Security Benefits

1. **Complete Data Isolation**: One tenant cannot access another's data
2. **Compliance Ready**: Data residency requirements can be met per-tenant
3. **Independent Scaling**: High-traffic tenants can have dedicated resources
4. **Simplified Backups**: Per-tenant backup and restore
5. **Security Breach Containment**: Compromise of one DB doesn't affect others

---

This architecture supports:
✅ Scalability (horizontal scaling)
✅ Maintainability (modular design)
✅ Security (RBAC + data isolation)
✅ Performance (caching + lazy loading)
✅ Extensibility (plugin new features easily)
✅ Multi-tenancy (database-per-tenant isolation)
