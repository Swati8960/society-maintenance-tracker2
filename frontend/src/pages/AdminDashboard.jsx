import { useEffect, useState } from "react";
import api from "../api/client";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/dashboard").then((res) => setStats(res.data));
  }, []);

  if (!stats) return <div className="page"><p>Loading...</p></div>;

  const maxStatus = Math.max(1, ...stats.byStatus.map((s) => s.count));
  const maxCategory = Math.max(1, ...stats.byCategory.map((c) => c.count));

  return (
    <div className="page">
      <h1>Admin Dashboard</h1>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-number">{stats.total}</div>
          <div className="stat-label">Total Complaints</div>
        </div>
        <div className="stat-card stat-card-warning">
          <div className="stat-number">{stats.overdueCount}</div>
          <div className="stat-label">Overdue Complaints</div>
        </div>
      </div>

      <div className="chart-section">
        <h3>By Status</h3>
        {stats.byStatus.map((s) => (
          <div className="bar-row" key={s.status}>
            <span className="bar-label">{s.status}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(s.count / maxStatus) * 100}%` }} />
            </div>
            <span className="bar-count">{s.count}</span>
          </div>
        ))}
      </div>

      <div className="chart-section">
        <h3>By Category</h3>
        {stats.byCategory.map((c) => (
          <div className="bar-row" key={c.category}>
            <span className="bar-label">{c.category}</span>
            <div className="bar-track">
              <div className="bar-fill bar-fill-alt" style={{ width: `${(c.count / maxCategory) * 100}%` }} />
            </div>
            <span className="bar-count">{c.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
