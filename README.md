# Unifyed Coaching SaaS

Production-ready multi-branch platform for Indian coaching institutes: GST-ready billing, WhatsApp Cloud engagement, branch isolation, and approvals.

## Highlights
- Multi-tenant hierarchy (Business -> Branch -> Users) with branch isolation and consolidated dashboards.
- GST-ready receipts (CGST/SGST/IGST), monthly statements, filing status, and exports.
- WhatsApp Cloud templates for receipts, dues, and follow-ups with logs/retries.
- RBAC with six roles plus approvals for refunds and sensitive changes.
- Operations: installments, dues, materials/logistics tracking, dashboards, and reports.

## Stack
- Backend: NestJS, TypeORM, PostgreSQL, Swagger, JWT.
- Frontend: React (Vite), TypeScript, Tailwind, Framer Motion, TanStack Query, Zustand.
- Notifications: WhatsApp Cloud API (optional in local dev).

## Repository layout
- backend/ — API, auth, tenants, GST, WhatsApp, approvals, seed scripts.
- frontend/ — Marketing site and app shell, dashboards, stores, hooks, pages.
- docs — architecture, diagrams, quick references.

## Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm (commands below use npm)
- WhatsApp Cloud credentials if you want to send messages

## Configuration
1. Create a PostgreSQL database (default name `coaching_saas`, or choose your own).
2. Backend environment (`backend/.env`):

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=coaching_saas
DB_USER=postgres
DB_PASS=postgres
JWT_SECRET=change-me
WHATSAPP_TOKEN=optional
WHATSAPP_PHONE_ID=optional
WHATSAPP_TEMPLATE_NAMESPACE=optional
```

3. Frontend environment (optional, defaults work for local dev):

```
VITE_API_URL=http://localhost:3000
```

## Run locally
1. Backend

```
cd backend
npm install
npm run start:dev
# seed demo data (optional)
npm run seed
```

Swagger is available at http://localhost:3000/api when running.

2. Frontend

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Default demo accounts (after seeding)
| Role | Email | Password |
| --- | --- | --- |
| Master Admin | master@coaching.com | password123 |
| Super Admin | superadmin@demo.com | password123 |
| Branch Manager | manager@demo.com | password123 |
| Counselor | counselor@demo.com | password123 |
| Finance | finance@demo.com | password123 |
| Logistics | logistics@demo.com | password123 |

## Useful scripts
- Backend: `npm run start:dev`, `npm run build`, `npm run seed`, `npm run migration:generate -- name=...`, `npm run test`.
- Frontend: `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`.

## Key capabilities
- Tenant provisioning with branches and branch-scoped data access.
- Admissions, leads, student enrollments, installments, and GST-ready fee receipts.
- GST statements and filing status tracking with exports.
- WhatsApp Cloud notifications with templates and logs.
- Role-based dashboards plus approvals for high-risk changes.
- Material issuance and expenses per branch.

## Docker (Alternative)
You can also run the whole project using Docker Compose:

```bash
docker-compose up --build
```

This will start:
-   PostgreSQL database on port 5432
-   Backend API on port 3000
-   Frontend application on port 5173

## Troubleshooting
- Vite port conflict: run `npm run dev -- --port 5174` in frontend.
- DB connection errors: confirm `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` in backend `.env`.
- WhatsApp: ensure token/phone/template IDs are valid; omit values to disable.

## Deployment notes
- Build backend with `npm run build` and serve `dist/main.js` with your process manager.
- Build frontend with `npm run build`; serve `frontend/dist` behind your CDN/reverse proxy.
- Use separate Postgres databases or schemas per tenant based on your tenancy strategy; current implementation isolates per business in the service layer.

## Strategic upgrades and roadmap

**Priority 1: Scale and sales (0-3 months)**
- Tenant provisioning automation: self-serve business signup; auto-create business, super admin, default branch, default GST settings; trial period (7 or 14 days).
- Subscription and billing: plans (Starter, Growth, Enterprise); limits (branches, WhatsApp messages, users); monthly or yearly billing; auto-lock on non-payment; Razorpay or Stripe; add subscriptions, invoices, usage_logs tables.
- Approval workflow engine: configurable rules (refunds above threshold, fee edits, backdated payments); optional multi-level approvals.

**Priority 2: Compliance and trust (3-6 months)**
- Double-entry ledger: accounts for Cash, Bank, Fees Income, GST Payable, Refunds; auto journal entries on payments, refunds, expenses.
- Refunds with GST reversal: request -> approval -> execution; GST reversal entries; credit note generation; WhatsApp confirmation.
- GST return support: GSTR-1-style summary export; monthly taxable and GST breakup; reconciliation of receipts vs GST.

**Priority 3: Growth and experience (6-9 months)**
- Parent and student portal: receipts, statements, installment reminders, material status; WhatsApp and in-app notifications.
- Advanced lead CRM: sources (Facebook, walk-in, referral), funnel analytics, follow-up automation, conversion tracking by counselor.
- Inventory management: stock in/out, batch tracking, low-stock alerts, branch-wise inventory.

**Priority 4: Platform maturity (advanced)**
- Analytics and BI: revenue trends, branch comparison, counselor performance, collection efficiency, GST liability trend; pre-aggregated tables; optional BI export.
- Audit log and timeline: immutable logs of critical actions with who/what/when for admins.
- Mobile apps (phase 2): counselor app for leads/follow-ups; manager app for approvals and dashboards; WhatsApp deep links.

**Cross-cutting technical upgrades**
- Background jobs and queues (BullMQ + Redis) for WhatsApp sends, GST exports, and reports.
- Feature flags to control plan entitlements and safe rollouts.
- Stronger tenancy isolation: optional schema-per-tenant or Postgres RLS.

**Recommended roadmap (realistic)**
- Phase 1: SaaS billing and onboarding.
- Phase 2: Accounting depth and GST enhancements.
- Phase 3: Parent portal and CRM improvements.
- Phase 4: Analytics and mobile.
