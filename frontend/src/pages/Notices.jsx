import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Notices() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [important, setImportant] = useState(false);
  const [posting, setPosting] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    load();
  }, []);

  function load() {
    setLoading(true);
    api
      .get("/notices")
      .then((res) => setNotices(res.data.notices))
      .finally(() => setLoading(false));
  }

  async function handlePost(e) {
    e.preventDefault();
    setPosting(true);
    try {
      await api.post("/notices", { title, content, important });
      setTitle("");
      setContent("");
      setImportant(false);
      load();
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(id) {
    await api.delete(`/notices/${id}`);
    load();
  }

  return (
    <div className="page">
      <h1>Notice Board</h1>

      {user?.role === "admin" && (
        <form className="form-card" onSubmit={handlePost}>
          <h3>Post a Notice</h3>
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          <label>Content</label>
          <textarea rows={3} value={content} onChange={(e) => setContent(e.target.value)} required />
          <label className="checkbox-label">
            <input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} />
            Mark as important (pins to top and emails all residents)
          </label>
          <button className="btn btn-primary" disabled={posting}>
            {posting ? "Posting..." : "Post Notice"}
          </button>
        </form>
      )}

      {loading && <p>Loading...</p>}
      {!loading && notices.length === 0 && <div className="empty-state">No notices yet.</div>}

      <div className="card-list">
        {notices.map((n) => (
          <div className={`card ${n.important ? "card-pinned" : ""}`} key={n.id}>
            <div className="card-top">
              <strong>{n.important ? "📌 " : ""}{n.title}</strong>
              {user?.role === "admin" && (
                <button className="btn-link btn-danger" onClick={() => handleDelete(n.id)}>
                  Delete
                </button>
              )}
            </div>
            <p>{n.content}</p>
            <div className="muted">
              Posted by {n.posted_by_name} on {new Date(n.created_at).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
