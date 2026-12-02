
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
    { name: "Published News", icon: "📢", path: "/channel-head/published-news" },
    { name: "Reports & Analytics", icon: "📊", path: "/channel-head/reports-analytics" },
    { name: "Billing Management", icon: "💳", path: "/channel-head/billing" },
    { name: "Payment History", icon: "💰", path: "/channel-head/payment-history" },
    { name: "Notifications", icon: "🔔", path: "/channel-head/notifications" },
    { name: "My Profile", icon: "👤", path: "/channel-head/profile" },
    { name: "Settings", icon: "⚙️", path: "/channel-head/settings" },
  ];

  const handleLogout = () => {
    sessionStorage.removeItem("emAxisUser");
    navigate("/");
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

        <button
          type="button"
          className="sidebar-item"
          onClick={handleLogout}
        >
          <span className="sidebar-icon">🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default Headsidebar;
