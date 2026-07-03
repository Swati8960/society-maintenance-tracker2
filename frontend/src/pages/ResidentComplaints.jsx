import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { StatusBadge, PriorityBadge, OverdueBadge } from "../components/StatusBadge";

export default function ResidentComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);
  const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace("/api", "");

  useEffect(() => {
    load();
  }, []);

  function load() {
    setLoading(true);
    api
      .get("/complaints/mine")
      .then((res) => setComplaints(res.data.complaints))
      .finally(() => setLoading(false));
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>My Complaints</h1>
        <Link className="btn btn-primary" to="/new-complaint">
          + Raise Complaint
        </Link>
      </div>

      {loading && <p>Loading...</p>}
      {!loading && complaints.length === 0 && (
        <div className="empty-state">You haven't raised any complaints yet.</div>
      )}

      <div className="card-list">
        {complaints.map((c) => (
          <div className="card" key={c.id}>
            <div className="card-top">
              <div>
                <strong>#{c.id} — {c.category}</strong>
                <div className="muted">{new Date(c.created_at).toLocaleString()}</div>
              </div>
              <div className="badge-group">
                <StatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
                {c.is_overdue ? <OverdueBadge /> : null}
              </div>
            </div>
            <p>{c.description}</p>
            {c.photo_path && (
              <img
                className="complaint-photo"
                src={`${apiBase}${c.photo_path}`}
                alt="Complaint attachment"
              />
            )}
            <button
              className="btn-link"
              onClick={() => setExpanded(expanded === c.id ? null : c.id)}
            >
              {expanded === c.id ? "Hide history" : "View status history"}
            </button>
            {expanded === c.id && (
              <ul className="history-list">
                {c.history.map((h) => (
                  <li key={h.id}>
                    <StatusBadge status={h.status} />{" "}
                    <span className="muted">{new Date(h.created_at).toLocaleString()}</span>
                    {h.note && <div className="history-note">{h.note}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
