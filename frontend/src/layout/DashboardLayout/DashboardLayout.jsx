
import Navbar from "../../components/Navbar/Navbar";
import Sidebar from "../../components/Sidebar/Sidebar";
import { useLocation, useNavigate } from "react-router-dom";
import "./dashboardLayout.css";

function DashboardLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const isDashboard =
    location.pathname === "/reporter/dashboard" ||
    location.pathname === "/dashboard";

  return (
    <div className="dashboard-layout">
      <Navbar />
      <Sidebar />

      <main className="dashboard-main">

        {!isDashboard && (
          <button
            type="button"
            className="reporter-back-button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            ←
          </button>
        )}

        {children}

      </main>
    </div>
  );
}

export default DashboardLayout;
