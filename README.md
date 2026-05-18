# IIM Indore — Term 7 Course Bidding Portal

IPM Batch 2024–29 | Confidential

## Stack

| Layer | Tech | Hosting |
|---|---|---|
| Frontend | React + Tailwind CSS | Vercel |
| Backend | Node.js + Express | Render (free tier) |
| Database | PostgreSQL + Prisma ORM | Supabase |

## Quick Start (Local Development)

### Prerequisites
- Node.js 18+
- npm
- A Supabase project with the connection string

### 1. Backend

```bash
cd backend
cp .env.example .env       # fill in your values
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed               # creates 9 areas, phases, hyperparameters, default admin
npm run dev                # runs on port 4000
```

Default admin credentials after seed:
- Username: `admin`
- Password: `ChangeMe@1234`

**Change the password immediately after first login.**

### 2. Frontend

```bash
cd frontend
cp .env.example .env       # set VITE_API_URL=http://localhost:4000
npm install
npm run dev                # runs on port 5173
```

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `DATABASE_URL` | Supabase PostgreSQL connection string |
| `JWT_STUDENT_SECRET` | Random 64-char string for student tokens |
| `JWT_ADMIN_SECRET` | DIFFERENT random 64-char string for admin tokens |
| `JWT_EXPIRY` | Token expiry in seconds (default: 3600) |
| `NODE_ENV` | Set to `production` on Render |
| `FRONTEND_URL` | Your Vercel URL (for CORS) |

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Full URL of your Render backend |

## Security Notes

- Student tokens are rejected by all `/admin/*` routes (separate JWT secrets)
- Notifications are **never** sent automatically — require explicit admin Send action
- Submission timestamps are always server-side
- Thesis/CIS pre-bid responses are locked after phase closes
- All business logic reads from `hyperparameters` table — nothing hardcoded

## Deployment

Follow the step-by-step guide in `Term7_Bidding_Portal_Spec.docx` (Phases A–H).

## Allocation Algorithm

The allocation runs server-side after Final Bidding closes. Access via Admin → Allocate.

1. Two-section courses: all interested students allocated (no competition)
2. Cancellation check: < 10% of batch → course cancelled, students go to makeup round
3. One-section courses: sorted by bid DESC, top `max_seats` allocated
4. Tiebreaking: Pre-bid group → Area interest rank → Area GPA → Submission timestamp

Dry-run mode available before confirming.
