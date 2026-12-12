
import "./Sidebar.css";
import { useNavigate, useLocation } from "react-router-dom";

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { name: "Dashboard", icon: "🏠", path: "/dashboard" },
    {
      name: "Create News",
      icon: "➕",
      path: "/reporter/create-news",
    },
    {
      name: "Check News Status",
      icon: "📊",
      path: "/reporter/check-news-status",
    },
    {
      name: "Total News",
      icon: "📰",
      path: "/reporter/total-news",
    },
    {
      name: "Draft",
      icon: "📝",
      path: "/reporter/draft",
    },
    {
      name: "My Billing",
      icon: "💳",
      path: "/reporter/my-billing",
    },
    {
      name: "Notifications",
      icon: "🔔",
      path: "/reporter/notifications",
    },
    { name: "Profile", icon: "👨‍💼", path: "/profile" },
    { name: "Settings", icon: "⚙️", path: "/settings" },
  ];

  const handleLogout = () => {
    sessionStorage.removeItem("emAxisUser");
    navigate("/login", { replace: true });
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

      {/* LOGOUT - LAST OPTION */}
      <div className="sidebar-logout-wrapper">
  <button
    type="button"
    className="sidebar-item sidebar-logout"
    onClick={handleLogout}
  >
    <span className="sidebar-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="M16 17l5-5-5-5" />
        <path d="M21 12H9" />
      </svg>
    </span>
    <span>Logout</span>
  </button>
</div>
    </aside>
  );
}

export default Sidebar;
