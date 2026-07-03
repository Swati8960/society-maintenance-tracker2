# System Design Write-up

## Complaint History Model

Every complaint has a `complaints` row holding its *current* state (status,
priority, category, description, photo, timestamps), and a separate
`complaint_history` table that is append-only. Each row in `complaint_history`
records `complaint_id`, `status`, an optional `note`, the `actor_id` and
`actor_role` who made the change, and a `created_at` timestamp. A history row
is written at two points: when a resident raises a complaint (an initial
"Open" entry is inserted so the timeline always starts from creation), and
every time an admin changes the status. This event-sourcing-style design
means the `complaints` table never needs a hand-maintained log field — the
full audit trail is simply "all history rows for this complaint_id, ordered
by time." It also makes it trivial to answer questions like "how long did
this stay In Progress" or "who resolved it" without extra bookkeeping, and it
naturally supports the requirement that residents can see the complete
status history of each complaint. Priority changes are intentionally *not*
part of this history log, since the brief scopes the recorded history to
status changes; priority is treated as a mutable admin-only field on the
complaint itself.

## Overdue Detection

Overdue status is **not stored** — it's computed on read. The backend reads
`OVERDUE_THRESHOLD_DAYS` from environment configuration (default: 3 days),
and for any complaint that is not yet `Resolved`, compares
`now - created_at` against that threshold. This keeps overdue purely a
function of time and configuration, so changing the threshold instantly
reclassifies every open complaint without a migration or background job.
The admin complaint list endpoint (`GET /api/complaints`) attaches an
`is_overdue` flag to each row and then sorts overdue complaints to the top,
followed by priority (High → Medium → Low) and recency. The dashboard
endpoint reuses the same `isOverdue()` utility to compute the overdue count,
guaranteeing the count and the surfaced list can never drift out of sync
with each other. Using `created_at` (rather than "time since last status
change") was a deliberate choice: the brief frames overdue as "stays open
beyond N days," which is about total age, not about staleness of the most
recent update — a complaint that's been bounced between Open and In
Progress for a week is still meaningfully overdue.

## Photo Handling

Photo upload uses `multer` with disk storage. Uploaded files are renamed to
a collision-proof `{timestamp}-{random}.{ext}` pattern and written to a
configurable `UPLOAD_DIR` (default `./uploads`), which is served statically
at `/uploads/*` by Express. Only the *relative path* (e.g.
`/uploads/171234-583920.jpg`) is stored in the `complaints.photo_path`
column — never a full URL — so the same database can serve any hostname the
app is deployed to (local dev, Render, Railway) without a migration. A file
filter restricts uploads to common image extensions and a configurable max
size (default 5MB) prevents abuse. Photos are optional per the brief: the
column is nullable and the frontend simply omits the `photo` field from the
multipart form if the resident doesn't attach one. In a production hardening
pass, this would move to S3-compatible object storage (e.g. Cloudflare R2)
so uploaded photos survive redeploys on ephemeral filesystems like Render's;
the current design keeps the storage adapter isolated to `middleware/upload.js`
specifically so that swap is a small, contained change.

## Notification Flow

Email is handled by a thin `utils/email.js` wrapper around `nodemailer`,
configured via standard SMTP environment variables so any free-tier provider
(Gmail app password, Brevo, Mailtrap) works without code changes. Two
triggers fire an email: (1) an admin status change on a complaint emails
that resident with the new status and any note, and (2) an admin posting a
notice with `important: true` emails every resident on file. Both email
calls are **fire-and-forget** — wrapped in a `.catch()` rather than awaited
inline in the request/response cycle — so a slow or misconfigured SMTP
provider never blocks or fails the underlying status update or notice post.
If SMTP credentials are absent, the wrapper transparently falls back to
console logging instead of throwing, which keeps local development and
grading environments functional without requiring real email credentials
just to exercise the core workflow. This same isolation means swapping to a
transactional email API (Postmark, Resend) later only touches one file.

## Notice Board

Notices are a simple table with an `important` boolean. The board query
always orders by `important DESC, created_at DESC`, so pinned notices float
to the top automatically as a query concern rather than requiring the
frontend to re-sort or the backend to maintain a separate "pinned" list.

*(≈740 words)*
