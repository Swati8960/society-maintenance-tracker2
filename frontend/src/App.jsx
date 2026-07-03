import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ResidentComplaints from "./pages/ResidentComplaints";
import NewComplaint from "./pages/NewComplaint";
import Notices from "./pages/Notices";
import AdminComplaints from "./pages/AdminComplaints";
import AdminDashboard from "./pages/AdminDashboard";
import { useAuth } from "./context/AuthContext";

function Home() {
  const { user } = useAuth();
  if (user?.role === "admin") return <AdminDashboard />;
  return <ResidentComplaints />;
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route
          path="/new-complaint"
          element={
            <ProtectedRoute role="resident">
              <NewComplaint />
            </ProtectedRoute>
          }
        />
        <Route
          path="/complaints"
          element={
            <ProtectedRoute role="admin">
              <AdminComplaints />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notices"
          element={
            <ProtectedRoute>
              <Notices />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}
