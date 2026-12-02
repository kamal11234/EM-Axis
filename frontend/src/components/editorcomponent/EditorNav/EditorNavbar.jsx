
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo1 from "../../../assets/logo1.png";
import "./EditorNavbar.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function getLoggedInUser() {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser")) || {};
  } catch {
    return {};
  }
}

function getProfilePhoto() {
  try {
    return localStorage.getItem("editorProfileImage") || "";
  } catch {
    return "";
  }
}

function getDesignation(role) {
  const normalizedRole = String(role || "").toLowerCase();

  if (
    normalizedRole === "channel_head" ||
    normalizedRole === "channelhead"
  ) {
    return "Channel Head";
  }

  if (normalizedRole === "reporter") {
    return "Reporter";
  }

  return "Editor";
}

function EditorNavbar() {
  const navigate = useNavigate();

  const [showMenu, setShowMenu] = useState(false);
  const [user] = useState(getLoggedInUser);
  const [photo, setPhoto] = useState(getProfilePhoto);
  const [unreadCount, setUnreadCount] = useState(0);

  const userName =
    user.full_name ||
    user.fullName ||
    user.name ||
    "Editor";

  const designation = getDesignation(user.role);

  const loadUnreadCount = useCallback(async () => {
    if (!user?.id) {
      setUnreadCount(0);
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/notifications/editor/${encodeURIComponent(user.id)}`
      );

      if (!response.ok) return;

      const data = await response.json();

      if (data.success === false) return;

      const list = Array.isArray(data.notifications)
        ? data.notifications
        : [];

      setUnreadCount(
        list.filter((notification) => !notification.read).length
      );
    } catch (error) {
      // Keep the last known count if the server is temporarily unavailable.
      console.error("Unable to load notification count:", error);
    }
  }, [user?.id]);

  useEffect(() => {
    loadUnreadCount();

    // Refresh the count periodically for new notifications.
    const intervalId = window.setInterval(loadUnreadCount, 15000);

    // Refresh when returning to this browser tab.
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadUnreadCount();
      }
    };

    // Allow other pages in this app to request an immediate refresh.
    const handleNotificationUpdate = () => {
      loadUnreadCount();
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "editor-notifications-updated",
      handleNotificationUpdate
    );

    return () => {
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "editor-notifications-updated",
        handleNotificationUpdate
      );
    };
  }, [loadUnreadCount]);

  const handleLogout = () => {
    sessionStorage.removeItem("emAxisUser");
    navigate("/", { replace: true });
  };

  const openProfile = () => {
    setShowMenu(false);
    navigate("/editor/profile");
  };

  const openNotifications = () => {
    navigate("/editor/notifications");
    loadUnreadCount();
  };

  return (
    <header className="editor-navbar">
      <div className="editor-navbar-brand">
        <img src={logo1} alt="EM-AXIS Logo" />
        <span>EM-AXIS</span>
      </div>

      <div className="editor-navbar-actions">
        <button
          type="button"
          className="editor-notification-btn"
          title={
            unreadCount > 0
              ? `${unreadCount} unread notifications`
              : "Notifications"
          }
          aria-label={`Notifications, ${unreadCount} unread`}
          onClick={openNotifications}
        >
          <span className="editor-notification-bell">🔔</span>

          {unreadCount > 0 && (
            <span className="editor-notification-count">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        <div className="editor-navbar-divider" />

        <div className="editor-profile-container">
          <button
            type="button"
            className="editor-profile-btn"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-expanded={showMenu}
            aria-label="Open profile menu"
          >
            <span className="editor-profile-avatar">
              {photo ? (
                <img
                  src={photo}
                  alt="Profile"
                  onError={() => setPhoto("")}
                />
              ) : (
                <span className="editor-default-avatar">👤</span>
              )}
            </span>

            <span className="editor-profile-details">
              <span className="editor-profile-name">
                {userName}
              </span>

              <span className="editor-profile-designation">
                {designation}
              </span>
            </span>

            <span className="editor-dropdown-arrow">▾</span>
          </button>

          {showMenu && (
            <div className="editor-profile-menu">
              <button type="button" onClick={openProfile}>
                My Profile
              </button>

              <button type="button" onClick={handleLogout}>
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default EditorNavbar;
