# Society Maintenance Tracker

A platform for apartment societies to manage maintenance complaints end to
end: residents raise complaints with photos and track their status history,
admins triage with priorities and a workflow, overdue complaints surface
automatically, and everyone stays informed via a notice board and email
alerts.

Built with **Node.js / Express / SQLite** (backend) and **React / Vite**
(frontend).

---

## 1. Project Structure

```
society-maintenance-tracker/
├── backend/
│   ├── src/
│   │   ├── db/            # schema + seed script
│   │   ├── middleware/     # auth (JWT), photo upload (multer)
│   │   ├── routes/         # auth, complaints, notices, dashboard
│   │   ├── utils/          # email, overdue detection
│   │   └── index.js        # app entry point
│   ├── uploads/             # complaint photos (created at runtime)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # axios client
│   │   ├── components/      # Navbar, badges, route guard
│   │   ├── context/         # auth context
│   │   ├── pages/            # Login, Register, Resident + Admin views
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── SYSTEM_DESIGN.md          # design write-up (deliverable #4)
└── README.md
```

---

## 2. Setup Guide (Local Development)

### Prerequisites
- Node.js 18+
- npm

### Backend

```bash
cd backend
cp .env.example .env      # edit values as needed (JWT secret, SMTP, etc.)
npm install
npm run seed               # creates a default admin + demo resident
npm run dev                 # starts API on http://localhost:5000
```

Default seeded accounts:
| Role     | Email                  | Password      |
|----------|-------------------------|---------------|
| Admin    | admin@society.com      | Admin@123     |
| Resident | resident@society.com   | Resident@123  |

The SQLite database file is created automatically at `backend/data/database.sqlite`
on first run — no external database service is required for local dev.

### Frontend

```bash
cd frontend
cp .env.example .env       # set VITE_API_URL if backend isn't on localhost:5000
npm install
npm run dev                 # starts app on http://localhost:5173
```

Open http://localhost:5173 and log in with either seeded account above, or
register a new resident/admin account.

### Email (optional but recommended)

Email uses standard SMTP via `nodemailer`. Any free-tier provider works —
Gmail (with an [App Password](https://myaccount.google.com/apppasswords)),
[Brevo](https://www.brevo.com/), [Mailtrap](https://mailtrap.io/), or
[Ethereal](https://ethereal.email/) for testing. Fill in `SMTP_*` and
`EMAIL_FROM` in `backend/.env`. **If SMTP is not configured, the app still
works fully** — emails are simply logged to the backend console instead of
sent, so grading/local dev never depends on a real mailbox.

---

## 3. Database Schema

SQLite, 4 tables:

**`users`**
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| name | TEXT | |
| email | TEXT | unique |
| password_hash | TEXT | bcrypt |
| role | TEXT | `resident` \| `admin` |
| flat_number | TEXT | nullable |
| created_at | TEXT | |

**`complaints`**
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| resident_id | INTEGER FK → users.id | |
| category | TEXT | Plumbing / Electrical / Housekeeping / Security / Lift / Parking / Other |
| description | TEXT | |
| photo_path | TEXT | nullable, relative path e.g. `/uploads/xyz.jpg` |
| status | TEXT | `Open` \| `In Progress` \| `Resolved` |
| priority | TEXT | `Low` \| `Medium` \| `High` |
| created_at / updated_at / resolved_at | TEXT | |

**`complaint_history`** (append-only audit trail)
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| complaint_id | INTEGER FK | |
| status | TEXT | status at this point in time |
| note | TEXT | nullable, admin's note |
| actor_id / actor_role | | who made the change |
| created_at | TEXT | |

**`notices`**
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| title / content | TEXT | |
| important | INTEGER (bool) | pinned to top if 1 |
| posted_by | INTEGER FK → users.id | |
| created_at | TEXT | |

See `backend/src/db/index.js` for the exact `CREATE TABLE` statements
(applied automatically on server start).

---

## 4. API Documentation

Base URL: `http://localhost:5000/api`. All routes except `/auth/register`
and `/auth/login` require `Authorization: Bearer <token>`.

### Auth
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | public | Create account (`role`: resident/admin) |
| POST | `/auth/login` | public | Returns `{ user, token }` |
| GET | `/auth/me` | authenticated | Current user profile |

### Complaints
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/complaints` | resident | Raise complaint (`multipart/form-data`: category, description, photo?) |
| GET | `/complaints/mine` | resident | All my complaints + full history |
| GET | `/complaints` | admin | All complaints; query params `category`, `status`, `dateFrom`, `dateTo`; overdue + priority surfaced first |
| GET | `/complaints/:id` | resident (own) / admin | Complaint + full history |
| PATCH | `/complaints/:id/status` | admin | Body `{ status, note? }` — records history, emails resident |
| PATCH | `/complaints/:id/priority` | admin | Body `{ priority }` |
| GET | `/complaints/meta/categories` | authenticated | List of valid categories |

### Notices
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/notices` | authenticated | All notices, important pinned first |
| POST | `/notices` | admin | Body `{ title, content, important? }` — emails all residents if important |
| DELETE | `/notices/:id` | admin | Remove a notice |

### Dashboard
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/dashboard` | admin | `{ total, byStatus[], byCategory[], overdueCount }` |

### Health
| Method | Route | Description |
|---|---|---|
| GET | `/health` | Liveness check |

---

## 5. Deployment

Any Node-friendly host works (Render, Railway, Vercel for the frontend).

**Backend (Render/Railway):**
1. New Web Service → point at `backend/` as root.
2. Build command: `npm install`. Start command: `npm start`.
3. Set all env vars from `.env.example` in the dashboard.
4. ⚠️ SQLite + uploads are written to local disk — use a **persistent disk**
   (Render Disks / Railway Volumes) mounted at `DATABASE_PATH`'s and
   `UPLOAD_DIR`'s parent folders, since the filesystem is otherwise
   ephemeral and resets on redeploy.

**Frontend (Vercel):**
1. Import the repo, set root directory to `frontend/`.
2. Build command: `npm run build`, output dir: `dist`.
3. Set `VITE_API_URL` to the deployed backend's `/api` URL.

After deploying, update `FRONTEND_URL` in the backend's env to the deployed
frontend origin (used for CORS).

---

## 6. Notes on Assumptions

- Categories are a fixed enum (`Plumbing`, `Electrical`, `Housekeeping`,
  `Security`, `Lift`, `Parking`, `Other`) rather than free text, so
  category-based filtering and dashboard grouping stay meaningful.
- "Overdue" is computed from `created_at` against a configurable threshold
  (`OVERDUE_THRESHOLD_DAYS`, default 3) rather than stored, so changing the
  threshold reclassifies existing complaints instantly. See
  `SYSTEM_DESIGN.md` for the full rationale.
- Registration allows self-selecting `admin` or `resident` for demo/grading
  convenience; in a real deployment, admin accounts would be provisioned
  separately rather than self-registered.
