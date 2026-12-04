# EVENTFORCE
**Tagline:** *Mobilise. Coordinate. Deliver.*

Multi-organisation event mobilisation, geographic coordination, phone-first registration, and offline-capable attendance platform.

## Architecture

### Three Connected Portals
- **Public Website (`/`, `/events`, `/events/:slug`, `/organisations/register`, `/contact`)**: Upcoming events, multi-location schedules, shareable invite links, new organisation onboarding (starts with 10 participant spaces), and phone-first registration with origin-bound OTP verification (`@domain #code` / WebOTP).
- **Participant Portal (`/portal`)**: Passwordless phone + OTP sign-in (with optional permanent account upgrade), QR code passes, status tracking, personal info & communication opt-in updates, self-cancellation where permitted, and JSON data export.
- **Administration & Mobilisation Command Portal (`/admin`)**: All 20 integrated modules including Executive Overview, Organisation Management, Events, Participants, Unlimited Repeatable Capacity (`+10`, `+25`, `+50`, `+100`, custom), Geographic Mobilisation (47 Kenyan Counties + international administrative structures), Regional Operations, Coordinators, Employees, Volunteers, Excel/CSV Bulk Imports with Duplicate Preview, Registrations, Ticketing & Payments (M-Pesa / Card), Live & Offline QR Attendance, Communications Centre (WhatsApp / SMS / Email), Finance & Sponsorship, Reports, Notifications, Security & Audit Logs, and System Configuration.

### Backend & Database (Supabase PostgreSQL + Edge Functions)
- `supabase/migrations/001_core_schema.sql`: Complete relational schema across all 28+ tables with multi-organisation foreign keys, duplicate prevention constraints, and performance indexes.
- `supabase/migrations/002_rls_and_security.sql`: Row Level Security policies enforcing tenant isolation, RBAC permissions, and PII protection.
- `supabase/migrations/003_rpc_functions.sql`: Atomic triggers and RPCs for initial 10-space provisioning, repeatable capacity expansion, atomic registration, and capacity metrics.
- `supabase/migrations/004_seed_roles_and_geography.sql`: 10-tier RBAC roles/permissions, global country metadata, and all 47 Kenyan Counties.
- `supabase/functions/`: Deno/TypeScript Edge Functions (`send-otp`, `verify-otp`, `register-participant`, `send-communication`, `mpesa-stk-push`).

## Local Development & Testing

```bash
npm install
npm run dev
npm test
npm run build
```

## Deployment
- **Frontend (Render)**: Configured via `render.yaml` as a static SPA with rewrite fallback to `/index.html`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in environment variables when connecting to a live Supabase project (when omitted, the built-in Local Engine provides full interactive functionality).
- **Database**: Apply migrations in `supabase/migrations/` in numeric order (`001` through `004`) and deploy Edge Functions in `supabase/functions/`.
