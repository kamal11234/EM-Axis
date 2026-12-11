
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "../../Navbar/navbar.css";
import logo1 from "../../../assets/logo1.png";

const API_BASE_URL = "http://localhost:5000";

function getLoggedInUser() {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser")) || {};
  } catch {
    return {};
  }
}

function Headnav() {
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  const [user] = useState(getLoggedInUser);

  const [photo, setPhoto] = useState(() => {
    try {
      return localStorage.getItem("headProfileImage") || "";
    } catch {
      return "";
    }
  });

  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);

  const name =
    user.full_name ||
    user.fullName ||
    user.name ||
    "Channel Head";

  const token =
    user.token ||
    sessionStorage.getItem("token") ||
    sessionStorage.getItem("authToken") ||
    "";

  // PROFILE PHOTO SYNC
  useEffect(() => {
    const updateProfilePhoto = () => {
      try {
        setPhoto(localStorage.getItem("headProfileImage") || "");
      } catch {
        setPhoto("");
      }
    };

    window.addEventListener(
      "headProfileImageUpdated",
      updateProfilePhoto
    );

    window.addEventListener("storage", updateProfilePhoto);

    return () => {
      window.removeEventListener(
        "headProfileImageUpdated",
        updateProfilePhoto
      );
      window.removeEventListener("storage", updateProfilePhoto);
    };
  }, []);

  // FETCH UNREAD NOTIFICATION COUNT
  const fetchUnreadCount = useCallback(async () => {
  if (!user.id || !token) return;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/channel-head/notifications/unread-count/${user.id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) return;

    const data = await response.json();

    setUnreadCount(
      Math.max(0, Number(data.unreadCount ?? data.count ?? 0))
    );
  } catch (error) {
    console.error("Unread Notification Error:", error);
  }
}, [user.id, token]);


  // INITIAL LOAD AND AUTO REFRESH
  useEffect(() => {
    fetchUnreadCount();

    const interval = setInterval(fetchUnreadCount, 15000);

    const handleNotificationUpdate = () => {
      fetchUnreadCount();
    };

    window.addEventListener(
      "headNotificationsUpdated",
      handleNotificationUpdate
    );

    return () => {
      clearInterval(interval);

      window.removeEventListener(
        "headNotificationsUpdated",
        handleNotificationUpdate
      );
    };
  }, [fetchUnreadCount]);

  // DROPDOWN OUTSIDE CLICK AND ESCAPE
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setShowDropdown(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // NOTIFICATIONS
  const handleNotifications = () => {
    setShowDropdown(false);
    navigate("/channel-head/notifications");
  };

  const handleMyProfile = () => {
    setShowDropdown(false);
    navigate("/channel-head/profile");
  };

  // LOGOUT
  const handleLogout = () => {
    setShowDropdown(false);
    sessionStorage.removeItem("emAxisUser");
    sessionStorage.removeItem("user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("authToken");
    navigate("/", { replace: true });
  };

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <img
          src={logo1}
          alt="EM-Axis Logo"
          className="navbar-logo"
        />

        <div className="navbar-brand">
          <h2>EM-AXIS</h2>
        </div>
      </div>

      <div className="navbar-right">

        {/* NOTIFICATION BUTTON */}
        <button
          type="button"
          className="navbar-notification"
          title={
            unreadCount > 0
              ? `${unreadCount} unread notifications`
              : "Notifications"
          }
          aria-label={
            unreadCount > 0
              ? `Notifications, ${unreadCount} unread`
              : "Notifications"
          }
          onClick={handleNotifications}
        >
          <span className="notification-icon">🔔</span>

          {unreadCount > 0 && (
            <span className="head-unread-badge">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        <div className="navbar-divider" />

        {/* PROFILE */}
        <div
          className="navbar-profile-wrapper"
          ref={dropdownRef}
        >
          <button
            type="button"
            className="navbar-profile"
            title="Profile menu"
            aria-label="Open profile menu"
            aria-expanded={showDropdown}
            aria-haspopup="menu"
            onClick={() =>
              setShowDropdown((previous) => !previous)
            }
          >
            <span className="profile-icon">
              {photo ? (
                <img
                  src={photo}
                  alt="User profile"
                  onError={() => setPhoto("")}
                />
              ) : (
                <span className="profile-default-avatar">
                  👤
                </span>
              )}
            </span>

            <span className="profile-info">
              <span className="profile-name">{name}</span>
              <span className="profile-role">Channel Head</span>
            </span>

            <span className="profile-arrow">
              {showDropdown ? "▲" : "▼"}
            </span>
          </button>

          {showDropdown && (
            <div className="profile-dropdown" role="menu">
              <button
                type="button"
                className="profile-dropdown-item"
                role="menuitem"
                onClick={handleMyProfile}
              >
                <span className="dropdown-item-icon">👤</span>
                <span>My Profile</span>
              </button>

              <button
                type="button"
                className="profile-dropdown-item logout-item"
                role="menuitem"
                onClick={handleLogout}
              >
                <span className="dropdown-item-icon">↪</span>
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Headnav;
