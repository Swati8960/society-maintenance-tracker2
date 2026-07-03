import { useEffect, useState } from "react";
import api from "../api/client";
import { StatusBadge, PriorityBadge, OverdueBadge } from "../components/StatusBadge";

const CATEGORIES = ["Plumbing", "Electrical", "Housekeeping", "Security", "Lift", "Parking", "Other"];
const STATUSES = ["Open", "In Progress", "Resolved"];
const PRIORITIES = ["Low", "Medium", "High"];

export default function AdminComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ category: "", status: "", dateFrom: "", dateTo: "" });
  const [expanded, setExpanded] = useState(null);
  const [historyCache, setHistoryCache] = useState({});
  const [noteDrafts, setNoteDrafts] = useState({});
  const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace("/api", "");

  useEffect(() => {
    load();
  }, [filters]);

  function load() {
    setLoading(true);
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    api
      .get("/complaints", { params })
      .then((res) => setComplaints(res.data.complaints))
      .finally(() => setLoading(false));
  }

  async function updateStatus(id, status) {
    const note = noteDrafts[id] || "";
    await api.patch(`/complaints/${id}/status`, { status, note });
    setNoteDrafts((d) => ({ ...d, [id]: "" }));
    load();
  }

  async function updatePriority(id, priority) {
    await api.patch(`/complaints/${id}/priority`, { priority });
    load();
  }

  async function toggleExpand(id) {
    if (expanded === id) {
      setExpanded(null);
      return;
    }
    setExpanded(id);
    if (!historyCache[id]) {
      const res = await api.get(`/complaints/${id}`);
      setHistoryCache((h) => ({ ...h, [id]: res.data.history }));
    }
  }

  return (
    <div className="page">
      <h1>All Complaints</h1>

      <div className="filter-bar">
        <select value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
        />
        <span>to</span>
        <input
          type="date"
          value={filters.dateTo}
          onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
        />
        <button className="btn-link" onClick={() => setFilters({ category: "", status: "", dateFrom: "", dateTo: "" })}>
          Clear filters
        </button>
      </div>

      {loading && <p>Loading...</p>}
      {!loading && complaints.length === 0 && <div className="empty-state">No complaints match these filters.</div>}

      <div className="card-list">
        {complaints.map((c) => (
          <div className={`card ${c.is_overdue ? "card-overdue" : ""}`} key={c.id}>
            <div className="card-top">
              <div>
                <strong>#{c.id} — {c.category}</strong>
                <div className="muted">
                  {c.resident_name} ({c.flat_number || "N/A"}) · {new Date(c.created_at).toLocaleString()}
                </div>
              </div>
              <div className="badge-group">
                <StatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
                {c.is_overdue ? <OverdueBadge /> : null}
              </div>
            </div>
            <p>{c.description}</p>
            {c.photo_path && (
              <img className="complaint-photo" src={`${apiBase}${c.photo_path}`} alt="Complaint attachment" />
            )}

            <div className="admin-controls">
              <label>
                Priority:
                <select value={c.priority} onChange={(e) => updatePriority(c.id, e.target.value)}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>

              {c.status !== "Resolved" && (
                <div className="status-update-row">
                  <input
                    placeholder="Optional note..."
                    value={noteDrafts[c.id] || ""}
                    onChange={(e) => setNoteDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                  />
                  {STATUSES.filter((s) => s !== c.status).map((s) => (
                    <button key={s} className="btn btn-secondary" onClick={() => updateStatus(c.id, s)}>
                      Mark {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button className="btn-link" onClick={() => toggleExpand(c.id)}>
              {expanded === c.id ? "Hide history" : "View status history"}
            </button>
            {expanded === c.id && (
              <ul className="history-list">
                {(historyCache[c.id] || []).map((h) => (
                  <li key={h.id}>
                    <StatusBadge status={h.status} /> <span className="muted">{new Date(h.created_at).toLocaleString()}</span>
                    {h.note && <div className="history-note">{h.note}</div>}
                  </li>
                ))}
                {!historyCache[c.id] && <li className="muted">Loading...</li>}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
