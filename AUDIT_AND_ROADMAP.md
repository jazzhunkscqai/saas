Here is the complete codebase audit and strategic roadmap.

### (I) System Map

The SaaS is divided into two main parts: a NestJS backend and a React frontend.

| Module (Backend) | Responsibility |
| :--- | :--- |
| **`app.module.ts`** | Main entry point, aggregates all other modules. |
| **`tenant`** | **🔥 Critical Flaw:** Manages a "database-per-tenant" model but incorrectly includes `User` and `Business` entities, breaking the architecture. |
| **`business`** | Manages business-level information. Intended for a master DB, but currently in tenant DBs. |
| **`branch`** | Manages branch-level information for each business. |
| **`users`** | Manages user accounts, roles, and permissions. Intended for a master DB, but currently in tenant DBs. |
| **`auth`** | Handles user login, JWT generation, and route protection. Likely dysfunctional due to the tenancy flaw. |
| **`lead`** | Manages prospective student leads and follow-ups. Contains critical security flaws. |
| **`student`** | Manages enrolled student profiles. Likely has the same flaws as the `lead` module. |
| **`fee`** | Manages fee collections, installments, and payments against students. |
| **`billing`** | Manages SaaS subscriptions (Stripe/Razorpay) for businesses. Should be in the master DB. |
| **`gst`** | Manages GST calculations and monthly statements. |
| **`expense`** | Tracks branch-level expenses. |
| **`approval`** | A generic system for handling approval workflows (e.g., lead conversion). |
| **`material`** | Manages logistics and issuance of study materials. |
| **`notification`** | Generic notification system. |
| **`whatsapp`** | **❌ Incomplete:** Intended for sending WhatsApp messages but lacks the necessary API client library. |
| **`dashboard`** | Provides aggregated data for different user roles. |
| **`chat`** | A chat module, potentially for internal support. |

| Module (Frontend) | Responsibility |
| :--- | :--- |
| **`main.tsx`** | Main entry point, sets up React app. |
| **`App.tsx`** | Defines routing and global layout. |
| **`pages/`** | Contains top-level screens for each feature (e.g., Leads, Students). |
| **`components/`** | Contains reusable UI components (forms, tables, etc.). |
| **`hooks/`** | Custom React hooks for data fetching or logic. |
| **`lib/`** | Utility functions, API client configuration (e.g., Axios instance). |
| **`stores/`** | Global state management (likely Zustand). |
| **`types/`** | TypeScript type definitions, should be shared with the backend. |

---

### (II) Feature Coverage Matrix

| Feature | Backend Status | Frontend Status | Missing Parts | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **Core: Multi-Tenancy** | 🔥 **Broken** | 🔥 **Broken** | **Master DB for Users/Businesses**, tenant connection logic needs a complete rewrite. | **CRITICAL** |
| **Core: Branch Isolation** | 🔥 **Broken** | 🔥 **Broken** | All services must enforce `branchId` checks in `where` clauses. | **CRITICAL** |
| **Users & Roles** | ⚠️ Partial | ⚠️ Partial | Role-based access control (RBAC) needs to be implemented and enforced. | High |
| **Leads Management** | 🔥 **Broken** | 🔥 **Broken** | `findOne`, `update` queries are insecure. Follow-up logic seems present. | **CRITICAL** |
| **Student Admissions** | 🔥 **Broken** | 🔥 **Broken** | Lead conversion flow depends on broken services. Revert logic is missing. | High |
| **Fee Collection** | ⚠️ Partial | ⚠️ Partial | Basic entities exist. Receipt generation, payment modes, and statement logic are missing. | High |
| **GST Module** | ❌ Missing | ❌ Missing | IGST/CGST/SGST logic, monthly statements, and filing status features are completely missing. | Medium |
| **Expenses** | ⚠️ Partial | ⚠️ Partial | Basic entity exists. Category-wise reporting is missing. | Medium |
| **Materials / Logistics** | ⚠️ Partial | ❌ Missing | Issuance logic exists but lacks the fee condition check. No frontend UI. | Medium |
| **WhatsApp Cloud API** | ❌ Missing | ❌ Missing | No API client. No retry queue. Old `whatsapp-web.js` artifacts need cleanup. | Medium |
| **Dashboards** | ⚠️ Partial | ⚠️ Partial | Basic dashboard endpoints exist but are likely inaccurate due to flawed queries. | Low |

---

### (III) API Contract Mismatch Report

*This section is an educated projection based on the severe backend flaws. A full frontend audit is required after the backend is fixed, but these issues are almost certainly present.*

| UI Screen / Action | API Called | Expected DTO / Behavior | Likely Actual Payload / Error | Error Seen | Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Editing a lead | `PATCH /leads/:id` | `UpdateLeadDto` with `branchId` check. | `{ "status": "DROPPED" }` | **200 OK (but updates wrong lead)** | Add `businessId` and `branchId` to the `where` clause in `lead.service.ts`. |
| Viewing student details | `GET /students/:id` | Find student only if in the user's branch. | Fetches student from another branch if ID is known. | **200 OK (but shows wrong data)** | Add `businessId` and `branchId` to the `where` clause in `student.service.ts`. |
| User Login | `POST /auth/login` | Connect to master DB to find user, then get tenant connection. | Fails because `User` entity isn't in the `postgres` DB. | `500 Internal Server Error` | **Architectural refactor** (see Roadmap). |
| Creating a lead | `POST /leads` | `{ name: "Test", phone: "123" ... }` | `{ "name": "Test" }` (missing phone) | `400 Bad Request` | Frontend forms must align with backend DTO `class-validator` rules. |
| Enum Mismatch | Any | `status: "FOLLOW_UP"` | `status: "Follow-Up"` | `400 Bad Request` | Use shared enums between frontend and backend. |

---

### (IV) Security + Tenant Isolation Audit

The current implementation has **critical security vulnerabilities**.

| Endpoint / Action | Required Validation | Current Status | Risk |
| :--- | :--- | :--- | :--- |
| **ALL Single-Record Actions**<br>(e.g., `GET /entity/:id`, `PATCH /entity/:id`) | **`businessId` in `where` clause** | ❌ **Missing** | High. Not a cross-tenant leak, but breaks internal controls. |
| **ALL Single-Record Actions** | **`branchId` in `where` clause** (for branch-scoped roles) | ❌ **Missing** | **Critical.** A Branch Manager from Branch A can modify data for Branch B. |
| `POST /auth/login` | Authenticate against a central `users` table. | 🔥 **Broken** | **Critical.** The entire authentication flow is non-functional. |
| `POST /approvals/:id/approve` | Role-based check (e.g., only Branch Manager can approve). | ⚠️ **Missing/Incomplete** | High. A Counselor could potentially approve a conversion, bypassing policy. |
| `POST /students` | Approval check for lead conversion. | ✅ **Present** (but depends on broken services) | Low. The logic seems to be there but is not reliable. |

---

### (V) Database / Entities Audit

| Issue | Location | Description | Fix |
| :--- | :--- | :--- | :--- |
| **Incorrect Entity Location** | `tenant.service.ts` | `User` and `Business` entities are in `tenantEntities`. | Move `User`, `Business`, `Subscription`, and other global entities to a master DB configuration. |
| **Missing Relations** | `lead.entity.ts`, `student.entity.ts`, etc. | `branchId`, `counselorId`, `businessId` are `string` columns. | Use `@ManyToOne` decorators with `JoinColumn` to establish proper foreign key relationships. |
| **Missing Indexes** | All tenant entities | Columns like `businessId`, `branchId`, `createdAt` are not indexed. | Add `@Index()` decorators to these columns in all relevant entities for performance. |
| **Missing Cascade Rules** | `lead.entity.ts` | `onDelete: 'CASCADE'` is used for follow-ups, which is good, but this needs to be audited for all relations. | Review all `@ManyToOne` and `@OneToMany` relations and define the correct `onDelete` behavior (e.g., `SET NULL`, `RESTRICT`). |
| **Missing Unique Constraints** | `fee.entity.ts` (hypothetical) | Receipt numbers must be unique *per business*. | Add a `unique` constraint on (`receiptNumber`, `businessId`). |

---

### (VI) Missing Screens & Missing Backend Endpoints

#### Missing Frontend Screens/Components:
1.  **GST Module:** Screen to view monthly GST statements (per branch / all branches).
2.  **GST Filing:** UI for an Accountant to mark a month's GST as "Filed".
3.  **Materials/Logistics UI:** A screen for the logistics team to see pending material issuances.
4.  **Material Issuance Form:** Form to record what materials were given to a student.
5.  **Student Profile:** A dedicated page to view a student's full payment history and issued materials.
6.  **Expense Reports:** UI to view expense reports by category and date range.
7.  **Super Admin Dashboard:** A top-level dashboard to view consolidated KPIs for all businesses.
8.  **User Management:** UI for the Super Admin to create Businesses and Branch Managers.

#### Missing Backend Controllers/Services/Routes:
1.  **Master DB Services:** Services that explicitly connect to the master database for `User` and `Business` management.
2.  `GET /gst/statements/monthly`: Endpoint to generate the monthly GST report.
3.  `POST /gst/statements/:month/file`: Endpoint to mark a month as filed.
4.  `GET /materials/pending-issuance`: Endpoint for the logistics dashboard.
5.  `GET /students/:id/payment-history`: Endpoint for a student's detailed financial record.
6.  `GET /expenses/report`: Endpoint for category-wise expense reports.
7.  `GET /admin/dashboard`: Endpoint for the Super Admin dashboard.
8.  `POST /admin/businesses`: Endpoint for Super Admin to create new tenants.

---

### (VII) Complete TODO Roadmap (Actionable)

#### Phase 1: Critical Fixes (Backend Architecture)
*This phase is mandatory to make the application functional and secure.*

1.  **Task:** Refactor Multi-Tenancy Architecture
    *   **Module:** `tenant`, `auth`, `users`, `business`
    *   **Files:** `tenant.service.ts`, `app.module.ts`, `auth.service.ts`, `typeorm.config.ts`
    *   **Implementation:**
        1.  Create two TypeORM configurations: one for the `master` connection (to `postgres` DB) and one for the `tenant` connections.
        2.  In `app.module.ts`, establish the master connection.
        3.  Remove `User`, `Business`, and `Subscription` from `tenant.service.ts`'s `tenantEntities` list.
        4.  Create `MasterUserService`, `MasterBusinessService`, etc., that are explicitly injected with the master DB connection.
        5.  Rewrite the `auth.service.ts` `validateUser` logic to query the master DB first. Upon success, use the user's `businessId` to get the tenant connection for subsequent operations.
    *   **Acceptance Criteria:** A user can log in. The system correctly identifies their `businessId`. All `User` data is read from/written to the `postgres` database only.

2.  **Task:** Fix Tenant Isolation Security Flaw
    *   **Module:** ALL backend services (e.g., `lead`, `student`, `expense`)
    *   **Files:** `lead.service.ts`, `student.service.ts`, etc. (every service)
    *   **Implementation:**
        1.  Audit every single service method that performs a `findOne`, `update`, or `remove` operation.
        2.  Modify the `where` clause to **always include `businessId`**.
        3.  For operations initiated by non-admin roles, also include `branchId` in the `where` clause.
    *   **Acceptance Criteria:** Create a unit test for `lead.service.ts` where you try to `findOne({ where: { id: leadFromBranchB } })` as a user from `Branch A`. The test must assert that a `NotFoundException` is thrown.

3.  **Task:** Implement Proper Entity Relations
    *   **Module:** All backend entities
    *   **Files:** `lead.entity.ts`, `student.entity.ts`, etc.
    *   **Implementation:**
        1.  Replace all `branchId: string` columns with proper `@ManyToOne(() => Branch)` relations.
        2.  Do the same for `counselorId` -> `User`, etc.
        3.  Add `@Index()` to `businessId` and `branchId` columns in all relevant entities.
    *   **Acceptance Criteria:** The database schema in a newly created tenant DB shows foreign key constraints between the tables.

#### Phase 2: Feature Parity (Core Workflows)

1.  **Task:** Implement Student Admission Flow
    *   **Module:** `student`, `lead`, `fee`
    *   **Files:** `student.service.ts`, `lead.service.ts`, `fee-payment.entity.ts`
    *   **Implementation:**
        1.  Add logic for "Revert unpaid conversion to lead". This should delete the student record and reset the lead's status.
        2.  Implement unique Student ID generation (e.g., `BRANCHCODE-YYYY-0001`).
        3.  Implement unique Receipt Number generation (`RCP-000001` per business).
    *   **Acceptance Criteria:** A lead can be converted to a student. If no payment is made, an admin can revert them back to a lead. A receipt number is generated.

2.  **Task:** Build Fee Collection Module
    *   **Module:** `fee`, `student`, `frontend/pages/students`
    *   **Files:** `fee.service.ts`, `StudentDetails.tsx`
    *   **Implementation:**
        1.  Backend: Create `POST /students/:id/payments` endpoint. It should accept `amount`, `paymentMode` (`cash`, `upi`, `bank`), and `date`.
        2.  Frontend: Create a "Collect Fee" form on the student's detail page.
    *   **Acceptance Criteria:** A user can record a fee payment for a student. The payment is visible in the student's payment history.

#### Phase 3: Reports + GST + Exports

1.  **Task:** Implement GST Module
    *   **Module:** `gst`, `fee`
    *   **Files:** `gst.service.ts`, `gst.controller.ts`
    *   **Implementation:**
        1.  On every fee payment, calculate IGST/CGST/SGST based on the branch's state and the business's state (this will require adding `state` to branch/business entities).
        2.  Create a scheduled job (`@Cron`) that runs monthly to aggregate all payments and generate a `GstStatement` record.
        3.  Create the endpoints `GET /gst/statements/monthly` and `POST /gst/statements/:month/file`.
    *   **Acceptance Criteria:** A monthly GST statement is generated correctly. An accountant can mark it as filed.

#### Phase 4: Automation + WhatsApp + Background Jobs

1.  **Task:** Implement WhatsApp Cloud API Notifications
    *   **Module:** `whatsapp`
    *   **Files:** `whatsapp.service.ts`, `package.json`
    *   **Implementation:**
        1.  `npm install axios`.
        2.  Create a `WhatsAppCloudApiService` that handles sending pre-approved template messages via Meta's Graph API.
        3.  Use the `@nestjs/event-emitter` to fire events (e.g., `payment.received`).
        4.  Create listeners (`@OnEvent`) that trigger the `WhatsAppCloudApiService` to send messages.
        5.  Implement a simple BullMQ queue for retries.
    *   **Acceptance Criteria:** When a fee payment is recorded, the student receives a WhatsApp confirmation message.

#### Phase 5: Polish + UI/UX + Performance

1.  **Task:** Build Dashboards
    *   **Module:** `dashboard`, `frontend/pages/dashboard`
    *   **Implementation:**
        1.  Fix all dashboard service queries to be accurate and performant (using the corrected tenancy logic).
        2.  Build the UI for the various role-based dashboards.
    *   **Acceptance Criteria:** The Branch Manager dashboard shows KPIs only for their branch. The Super Admin dashboard shows consolidated data.

---

### (VIII) Final “Definition of Done”

The SaaS is production-ready when this checklist is complete:

-   [ ] **Architecture:** The master/tenant database architecture is fully implemented and stable.
-   [ ] **Security:** All service methods that access data are protected by `businessId` and `branchId` checks, enforced by automated tests.
-   [ ] **Roles:** Role-based access (Super Admin, Branch Manager, Counselor, etc.) is enforced on all relevant API endpoints.
-   [ ] **Core Features:** All features listed in the "Missing Screens & Endpoints" section are implemented and functional.
-   [ ] **GST & Payments:** GST calculations are accurate, and monthly statements are generated reliably.
-   [ ] **Automation:** All required WhatsApp notifications are sent automatically and reliably, with a retry mechanism in place.
-   [ ] **Testing:** The backend has sufficient unit and integration test coverage, especially for authentication, tenancy, and business logic.
-   [ ] **Frontend:** The frontend is free of major bugs, API contract mismatches are resolved, and the UI provides a smooth user experience.
-   [ ] **Deployment:** The application is deployed via a CI/CD pipeline, and database migrations are handled automatically.
-   [ ] **Documentation:** Key architectural decisions and the API contract are documented for future developers.
-   [ ] All items in the **TODO Roadmap** (Phases 1-5) are complete.
