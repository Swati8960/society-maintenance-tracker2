import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  if (!user) return null;

  return (
    <nav className="navbar">
      <div className="navbar-brand">🏢 Society Maintenance Tracker</div>
      <div className="navbar-links">
        {user.role === "resident" && (
          <>
            <Link to="/">My Complaints</Link>
            <Link to="/new-complaint">Raise Complaint</Link>
            <Link to="/notices">Notice Board</Link>
          </>
        )}
        {user.role === "admin" && (
          <>
            <Link to="/">Dashboard</Link>
            <Link to="/complaints">Complaints</Link>
            <Link to="/notices">Notice Board</Link>
          </>
        )}
        <span className="navbar-user">
          {user.name} ({user.role})
        </span>
        <button className="btn-link" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </nav>
  );
}
