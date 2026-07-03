export function StatusBadge({ status }) {
  const cls = {
    Open: "badge badge-open",
    "In Progress": "badge badge-progress",
    Resolved: "badge badge-resolved",
  }[status];
  return <span className={cls}>{status}</span>;
}

export function PriorityBadge({ priority }) {
  const cls = {
    Low: "badge badge-low",
    Medium: "badge badge-medium",
    High: "badge badge-high",
  }[priority];
  return <span className={cls}>{priority}</span>;
}

export function OverdueBadge() {
  return <span className="badge badge-overdue">⚠ Overdue</span>;
}
