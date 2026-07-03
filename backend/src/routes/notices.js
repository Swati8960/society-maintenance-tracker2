const express = require("express");
const db = require("../db");
const { authenticate, requireRole } = require("../middleware/auth");
const { sendImportantNoticeEmail } = require("../utils/email");

const router = express.Router();

// GET /api/notices — all authenticated users; important notices pinned to top
router.get("/", authenticate, (req, res) => {
  const notices = db
    .prepare(
      `SELECT n.*, u.name as posted_by_name FROM notices n
       JOIN users u ON u.id = n.posted_by
       ORDER BY n.important DESC, n.created_at DESC`
    )
    .all();
  res.json({ notices });
});

// POST /api/notices (admin) — create a notice, optionally important (emails all residents)
router.post("/", authenticate, requireRole("admin"), async (req, res) => {
  try {
    const { title, content, important } = req.body;
    if (!title || !content) return res.status(400).json({ error: "title and content are required" });

    const info = db
      .prepare("INSERT INTO notices (title, content, important, posted_by) VALUES (?, ?, ?, ?)")
      .run(title, content, important ? 1 : 0, req.user.id);

    const notice = db.prepare("SELECT * FROM notices WHERE id = ?").get(info.lastInsertRowid);

    if (important) {
      const residents = db.prepare("SELECT email FROM users WHERE role = 'resident'").all();
      // Fire-and-forget so a slow/failed SMTP provider never blocks the API response
      Promise.all(
        residents.map((r) =>
          sendImportantNoticeEmail({ to: r.email, title, content }).catch((e) =>
            console.error("email error:", e.message)
          )
        )
      );
    }

    res.status(201).json({ notice });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to post notice" });
  }
});

// DELETE /api/notices/:id (admin)
router.delete("/:id", authenticate, requireRole("admin"), (req, res) => {
  const notice = db.prepare("SELECT * FROM notices WHERE id = ?").get(req.params.id);
  if (!notice) return res.status(404).json({ error: "Notice not found" });
  db.prepare("DELETE FROM notices WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
