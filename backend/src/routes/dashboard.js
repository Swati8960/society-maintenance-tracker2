const express = require("express");
const db = require("../db");
const { authenticate, requireRole } = require("../middleware/auth");
const { isOverdue } = require("../utils/overdue");

const router = express.Router();

// GET /api/dashboard (admin) — counts by status, by category, overdue count
router.get("/", authenticate, requireRole("admin"), (req, res) => {
  const byStatus = db
    .prepare("SELECT status, COUNT(*) as count FROM complaints GROUP BY status")
    .all();

  const byCategory = db
    .prepare("SELECT category, COUNT(*) as count FROM complaints GROUP BY category")
    .all();

  const all = db.prepare("SELECT * FROM complaints").all();
  const overdueCount = all.filter(isOverdue).length;

  const total = all.length;

  res.json({
    total,
    byStatus,
    byCategory,
    overdueCount,
  });
});

module.exports = router;
