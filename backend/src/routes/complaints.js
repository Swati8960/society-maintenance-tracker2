const express = require("express");
const db = require("../db");
const { authenticate, requireRole } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { withOverdueFlag } = require("../utils/overdue");
const { sendStatusChangeEmail } = require("../utils/email");

const router = express.Router();

const CATEGORIES = ["Plumbing", "Electrical", "Housekeeping", "Security", "Lift", "Parking", "Other"];

function recordHistory({ complaintId, status, note, actorId, actorRole }) {
  db.prepare(
    `INSERT INTO complaint_history (complaint_id, status, note, actor_id, actor_role)
     VALUES (?, ?, ?, ?, ?)`
  ).run(complaintId, status, note || null, actorId, actorRole);
}

function getHistory(complaintId) {
  return db
    .prepare(
      `SELECT h.id, h.status, h.note, h.created_at, u.name as actor_name, h.actor_role
       FROM complaint_history h JOIN users u ON u.id = h.actor_id
       WHERE h.complaint_id = ? ORDER BY h.created_at ASC`
    )
    .all(complaintId);
}

// POST /api/complaints  (resident) — raise a complaint, optional photo
router.post(
  "/",
  authenticate,
  requireRole("resident"),
  upload.single("photo"),
  (req, res) => {
    try {
      const { category, description } = req.body;
      if (!category || !description) {
        return res.status(400).json({ error: "category and description are required" });
      }
      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({ error: `category must be one of: ${CATEGORIES.join(", ")}` });
      }
      const photoPath = req.file ? `/uploads/${req.file.filename}` : null;

      const info = db
        .prepare(
          `INSERT INTO complaints (resident_id, category, description, photo_path)
           VALUES (?, ?, ?, ?)`
        )
        .run(req.user.id, category, description, photoPath);

      recordHistory({
        complaintId: info.lastInsertRowid,
        status: "Open",
        note: "Complaint raised",
        actorId: req.user.id,
        actorRole: "resident",
      });

      const complaint = db.prepare("SELECT * FROM complaints WHERE id = ?").get(info.lastInsertRowid);
      res.status(201).json({ complaint: withOverdueFlag(complaint), history: getHistory(complaint.id) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to raise complaint" });
    }
  }
);

// GET /api/complaints/mine (resident) — all of my complaints + history
router.get("/mine", authenticate, requireRole("resident"), (req, res) => {
  const complaints = db
    .prepare("SELECT * FROM complaints WHERE resident_id = ? ORDER BY created_at DESC")
    .all(req.user.id);

  const result = complaints.map((c) => ({
    ...withOverdueFlag(c),
    history: getHistory(c.id),
  }));
  res.json({ complaints: result });
});

// GET /api/complaints (admin) — all complaints, filterable, overdue surfaced first
router.get("/", authenticate, requireRole("admin"), (req, res) => {
  const { category, status, dateFrom, dateTo } = req.query;

  let query = `SELECT c.*, u.name as resident_name, u.flat_number, u.email as resident_email
               FROM complaints c JOIN users u ON u.id = c.resident_id WHERE 1=1`;
  const params = [];

  if (category) {
    query += " AND c.category = ?";
    params.push(category);
  }
  if (status) {
    query += " AND c.status = ?";
    params.push(status);
  }
  if (dateFrom) {
    query += " AND date(c.created_at) >= date(?)";
    params.push(dateFrom);
  }
  if (dateTo) {
    query += " AND date(c.created_at) <= date(?)";
    params.push(dateTo);
  }

  const rows = db.prepare(query).all(...params);
  const withFlags = rows.map(withOverdueFlag);

  // Overdue complaints surface at the top, then by priority (High > Medium > Low), then newest first
  const priorityWeight = { High: 3, Medium: 2, Low: 1 };
  withFlags.sort((a, b) => {
    if (a.is_overdue !== b.is_overdue) return b.is_overdue - a.is_overdue;
    if (priorityWeight[b.priority] !== priorityWeight[a.priority])
      return priorityWeight[b.priority] - priorityWeight[a.priority];
    return new Date(b.created_at) - new Date(a.created_at);
  });

  res.json({ complaints: withFlags });
});

// GET /api/complaints/:id (resident: own only, admin: any) — with full history
router.get("/:id", authenticate, (req, res) => {
  const complaint = db.prepare("SELECT * FROM complaints WHERE id = ?").get(req.params.id);
  if (!complaint) return res.status(404).json({ error: "Complaint not found" });
  if (req.user.role === "resident" && complaint.resident_id !== req.user.id) {
    return res.status(403).json({ error: "Not authorized to view this complaint" });
  }
  res.json({ complaint: withOverdueFlag(complaint), history: getHistory(complaint.id) });
});

// PATCH /api/complaints/:id/status (admin) — update status, record history, email resident
router.patch("/:id/status", authenticate, requireRole("admin"), async (req, res) => {
  try {
    const { status, note } = req.body;
    const valid = ["Open", "In Progress", "Resolved"];
    if (!valid.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${valid.join(", ")}` });
    }
    const complaint = db
      .prepare(
        `SELECT c.*, u.email as resident_email FROM complaints c
         JOIN users u ON u.id = c.resident_id WHERE c.id = ?`
      )
      .get(req.params.id);
    if (!complaint) return res.status(404).json({ error: "Complaint not found" });

    const resolvedAt = status === "Resolved" ? new Date().toISOString() : complaint.resolved_at;

    db.prepare(
      `UPDATE complaints SET status = ?, updated_at = datetime('now'), resolved_at = ? WHERE id = ?`
    ).run(status, resolvedAt, complaint.id);

    recordHistory({
      complaintId: complaint.id,
      status,
      note,
      actorId: req.user.id,
      actorRole: "admin",
    });

    // Fire-and-forget email — never blocks the response on SMTP latency/failure
    sendStatusChangeEmail({
      to: complaint.resident_email,
      complaintId: complaint.id,
      category: complaint.category,
      status,
      note,
    }).catch((e) => console.error("email error:", e.message));

    const updated = db.prepare("SELECT * FROM complaints WHERE id = ?").get(complaint.id);
    res.json({ complaint: withOverdueFlag(updated), history: getHistory(complaint.id) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update status" });
  }
});

// PATCH /api/complaints/:id/priority (admin)
router.patch("/:id/priority", authenticate, requireRole("admin"), (req, res) => {
  const { priority } = req.body;
  const valid = ["Low", "Medium", "High"];
  if (!valid.includes(priority)) {
    return res.status(400).json({ error: `priority must be one of: ${valid.join(", ")}` });
  }
  const complaint = db.prepare("SELECT * FROM complaints WHERE id = ?").get(req.params.id);
  if (!complaint) return res.status(404).json({ error: "Complaint not found" });

  db.prepare("UPDATE complaints SET priority = ?, updated_at = datetime('now') WHERE id = ?").run(
    priority,
    complaint.id
  );
  const updated = db.prepare("SELECT * FROM complaints WHERE id = ?").get(complaint.id);
  res.json({ complaint: withOverdueFlag(updated) });
});

router.get("/meta/categories", authenticate, (req, res) => {
  res.json({ categories: CATEGORIES });
});

module.exports = router;
