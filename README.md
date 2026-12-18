# Yakubs Home – Home Management System

A full-stack app for one property owner to manage rooms, tenants, rental
applications, monthly rent + electricity bills, payments and maintenance
requests, with a separate portal for tenants.

| Part | Stack | Folder |
| --- | --- | --- |
| Backend API | NestJS 11, PostgreSQL (`pg`), JWT in an httpOnly cookie, Zod validation | `hmsbackend/` |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 | `hmsfrontend/` |

## Features

**Visitors (no login)**
- Homepage with every open room (details, photos, videos, filter by type), how to apply, common questions and contact details from Settings. Rooms that are occupied or in maintenance are hidden, and so are their files

**Everyone**
- Day / Night mode switch, remembered per browser

**Admin**
- Everything the owner can do, plus a Users page: edit any account (name, username, email, phone) and set new passwords
- Block or unblock the owner. A blocked owner is logged out at once and cannot log in; the admin account cannot be blocked

**Owner**
- Dashboard: room occupancy, this month's billed vs collected, 6-month income chart, overdue bills, things waiting for review
- Rooms: add / edit / delete rooms, status (available, occupied, maintenance), search and filter, upload or delete photos and videos per room (up to 20 files; videos up to 100 MB)
- Applications: review tenant applications (NID, occupation, move-in date), approve (creates the tenancy and marks the room occupied) or reject with a note
- Tenants: active and former tenants, dues, bill history, add a tenant directly, end a tenancy (frees the room)
- Bills: generate a month's bills for every active tenant in one click, enter electricity meter readings (units × rate), other charges, record cash payments, print bills
- Payments: confirm or reject payments submitted by tenants (bKash, Nagad, Rocket, bank), printable receipts
- Maintenance: update status and reply to tenant requests
- Complaints: a notification (bell in the header, checked every 20 seconds) for each new complaint; set the status and reply
- Settings: property name/address/phone, electricity unit rate, bill due day
- My Profile: picture, name, username, email, phone, address, password (the admin has the same page)

**Tenant**
- Register, browse available rooms, apply online, track or cancel applications
- See their room, bills and dues, pay a bill by submitting a transaction ID
- Payment history with receipts
- Submit and track maintenance requests
- Send complaints, seen only by the tenant who wrote them, the owner and the admin; get a notification when there is a reply
- Edit profile, upload a profile picture (seen only by them, the owner and the admin), change password

## Setup

Requirements: Node.js 22+ and PostgreSQL 14+ running locally.

### 1. Backend

```powershell
cd hmsbackend
npm install
copy .env.example .env   # skip if .env already exists
```

Edit `hmsbackend/.env` and set `DATABASE_URL` to your PostgreSQL user and password:

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/yakubshome
```

The `yakubshome` database and all tables are created automatically on
first start. Then run:

```powershell
npm run start:dev
```

The API runs on http://localhost:4000/api (`GET /api/health` returns `{ "status": "ok" }`).

On start, the owner and admin accounts are created from the `OWNER_*` and
`ADMIN_*` values in `.env` if that role has no account yet. Changing `.env`
later does not change an existing account; use **Users** or **Settings**.
Staff can log in with either their username or email. A new database also gets
15 starter rooms (101-503), each with 1 kitchen and 1 washroom, all editable.

### 2. Frontend

```powershell
cd hmsfrontend
npm install
npm run dev
```

Open http://localhost:3000. `hmsfrontend/.env.local` points the app at the API
(`NEXT_PUBLIC_API_URL=http://localhost:4000/api`).

If the frontend runs on a port other than 3000 or 3001, add it to
`FRONTEND_URL` in `hmsbackend/.env`.

## Typical workflow

1. Tenant registers at `/register` and applies for an available room.
2. Owner approves it in **Applications** → a tenancy is created and the room becomes occupied.
3. At the start of each month the owner opens **Bills**, clicks **Generate Bills**, then enters each room's meter reading.
4. Tenant pays from **My Bills** (bKash/Nagad/etc. + transaction ID); owner confirms it in **Payments**. Cash is recorded by the owner from **Bills**.
5. When a tenant moves out, the owner ends the tenancy in **Tenants**; the room becomes available again.

Room photos, videos and profile pictures are stored in `hmsbackend/uploads` (change it with `UPLOAD_DIR`). Back that folder up together with the database.

## API overview

All routes are under `/api` and need a login cookie except `auth/login`, `auth/register`, `auth/logout`, `property`, `public/*` and `health`.

| Resource | Routes |
| --- | --- |
| Auth | `POST auth/login`, `POST auth/register`, `GET auth/me`, `POST auth/logout`, `POST auth/change-password` |
| Available rooms (public) | `GET public/rooms`, `GET public/media/:fileName` |
| Room files | `POST rooms/:id/media`\*, `GET media/:fileName`\*, `DELETE media/:id`\* |
| Rooms | `GET rooms`\*, `GET rooms/:id`\*, `POST rooms`\*, `PATCH rooms/:id`\*, `DELETE rooms/:id`\* |
| Applications | `GET applications`, `POST applications`†, `PATCH applications/:id/cancel`†, `PATCH applications/:id/approve`\*, `PATCH applications/:id/reject`\* |
| Tenants | `GET tenants`\*, `GET tenants/me`†, `GET tenants/:id`\*, `POST tenants`\*, `PATCH tenants/:id/end`\* |
| Bills | `GET bills`, `GET bills/:id`, `POST bills/generate`\*, `POST bills`\*, `PATCH bills/:id`\*, `DELETE bills/:id`\* |
| Payments | `GET payments`, `GET payments/:id`, `POST payments`†, `POST payments/record`\*, `PATCH payments/:id/confirm`\*, `PATCH payments/:id/reject`\* |
| Maintenance | `GET maintenance`, `POST maintenance`†, `PATCH maintenance/:id`\*, `DELETE maintenance/:id`† |
| Complaints | `GET complaints`, `POST complaints`†, `PATCH complaints/:id`\*, `DELETE complaints/:id`† |
| Notifications (own) | `GET notifications`, `POST notifications/read`, `POST notifications/:id/read` |
| Settings | `GET settings`, `PUT settings`\* |
| Own profile | `PATCH profile`, `POST profile/picture`, `DELETE profile/picture`, `GET pictures/:fileName` |
| Dashboard | `GET dashboard`\* |
| Users (admin only) | `GET users`, `PATCH users/:id`, `PATCH users/:id/blocked`, `POST users/:id/reset-password` |
| Property name and contact (public) | `GET property` |

\* owner and admin · † tenant only. List endpoints return only the tenant's own records when called by a tenant.
