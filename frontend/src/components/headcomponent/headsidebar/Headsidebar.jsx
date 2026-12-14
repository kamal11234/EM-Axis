
import "./headsidebar.css";
import { useNavigate, useLocation } from "react-router-dom";

function Headsidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { name: "Dashboard", icon: "🏠", path: "/channel-head/dashboard" },
    { name: "Reporters", icon: "🎤", path: "/channel-head/reporters" },
    { name: "Editors", icon: "👨‍💼", path: "/channel-head/editors" },
    { name: "All News", icon: "📰", path: "/channel-head/all-news" },
    { name: "Reports & Analytics", icon: "📊", path: "/channel-head/reports-analytics" },
    { name: "Billing Management", icon: "💳", path: "/channel-head/billing" },
    { name: "Payment History", icon: "💰", path: "/channel-head/payment" },
    { name: "Notifications", icon: "🔔", path: "/channel-head/notifications" },
    { name: "My Profile", icon: "👤", path: "/channel-head/profile" },
    { name: "Settings", icon: "⚙️", path: "/channel-head/settings" },
  ];

  const handleLogout = () => {
    sessionStorage.removeItem("emAxisUser");
    navigate("/", { replace: true });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-menu">
        {menuItems.map((item) => (
          <button
            key={item.path}
            type="button"
            className={`sidebar-item ${
              location.pathname === item.path ? "active" : ""
            }`}
            onClick={() => navigate(item.path)}
          >
            <span className="sidebar-icon">{item.icon}</span>
            <span>{item.name}</span>
          </button>
        ))}
      </div>

      {/* LOGOUT AT BOTTOM */}
      <div className="sidebar-logout-wrapper">
        <button
          type="button"
          className="sidebar-item sidebar-logout"
          onClick={handleLogout}
        >
          <span className="sidebar-icon">
            <svg
              viewBox="0 0 24 24"
              width="21"
              height="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </span>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default Headsidebar;
