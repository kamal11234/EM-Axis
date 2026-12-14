
import { NavLink, useNavigate } from "react-router-dom";
import "./EditorSidebar.css";

const menuItems = [
  {
    label: "Dashboard",
    icon: "🏠",
    path: "/editor-dashboard",
  },
  {
    label: "All News",
    icon: "📰",
    path: "/editor/all-news",
  },
  {
    label: "My Billing",
    icon: "💳",
    path: "/editor/my-billing",
  },
  {
    label: "Reporters",
    icon: "🎤",
    path: "/editor/reporters",
  },
  {
    label: "Notification",
    icon: "🔔",
    path: "/editor/notifications",
  },
  {
    label: "Profile",
    icon: "👨‍💼",
    path: "/editor/profile",
  },
  {
    label: "Setting",
    icon: "⚙️",
    path: "/editor/settings",
  },
];

function EditorSidebar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    sessionStorage.removeItem("emAxisUser");
    localStorage.removeItem("editorProfileImage");

    navigate("/", { replace: true });
  };

  return (
    <aside className="editor-sidebar">

      <nav className="editor-sidebar-menu">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/editor-dashboard"}
            className={({ isActive }) =>
              `editor-sidebar-link ${
                isActive ? "active" : ""
              }`
            }
          >
            <span className="editor-sidebar-icon">
              {item.icon}
            </span>

            <span className="editor-sidebar-label">
              {item.label}
            </span>
          </NavLink>
        ))}
      </nav>

      {/* LOGOUT AT BOTTOM */}

      <div className="editor-sidebar-logout-container">
        <button
          type="button"
          className="editor-sidebar-logout"
          onClick={handleLogout}
        >
          <span className="editor-sidebar-icon">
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

          <span className="editor-sidebar-label">
            Logout
          </span>
        </button>
      </div>

    </aside>
  );
}

export default EditorSidebar;
