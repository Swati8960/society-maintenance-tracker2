require("dotenv").config();

const OVERDUE_DAYS = Number(process.env.OVERDUE_THRESHOLD_DAYS) || 3;

/**
 * A complaint is overdue if it is not Resolved and it has been open
 * (based on created_at) longer than the configurable threshold.
 */
function isOverdue(complaint) {
  if (complaint.status === "Resolved") return false;
  const created = new Date(complaint.created_at + "Z"); // stored as UTC by sqlite
  const ageMs = Date.now() - created.getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  return ageDays > OVERDUE_DAYS;
}

function withOverdueFlag(complaint) {
  return { ...complaint, is_overdue: isOverdue(complaint) ? 1 : 0 };
}

module.exports = { isOverdue, withOverdueFlag, OVERDUE_DAYS };
