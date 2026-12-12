
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import "./Notifications.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function getReporter() {
  try {
    const stored = JSON.parse(
      sessionStorage.getItem("emAxisUser") || "null"
    );
    return stored?.user || stored;
  } catch {
    return null;
  }
}

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizeNotification(item) {
  const rawType = String(item.type || "info").toLowerCase();

  const allowedTypes = [
    "success",
    "warning",
    "danger",
    "info",
    "system",
  ];

  const type = allowedTypes.includes(rawType) ? rawType : "info";

  return {
    ...item,
    id: item.id ?? item.notification_id,
    title:
      item.title ||
      item.notification_title ||
      "Notification",
    message:
      item.message ||
      item.description ||
      item.notification_message ||
      item.details ||
      "No additional information available.",
    details:
      item.details ||
      item.message ||
      item.description ||
      item.notification_message ||
      "No additional information available.",
    newsId: item.news_id ?? item.newsId ?? null,
    read:
      item.read === true ||
      item.is_read === true ||
      Boolean(item.read_at),
    time: formatDate(
      item.created_at || item.time || item.timestamp
    ),
    createdAt: item.created_at || item.time || item.timestamp,
    type,
    category: item.category || "System",
  };
}

function Notifications() {
  const reporter = useMemo(() => getReporter(), []);
  const reporterId =
    reporter?.id ?? reporter?.user_id ?? reporter?.userId;

  const [notifications, setNotifications] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const token = sessionStorage.getItem("token");

  const requestHeaders = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // FETCH NOTIFICATIONS
  const fetchNotifications = useCallback(async () => {
    if (!reporterId || reporter?.role !== "reporter") {
      setNotifications([]);
      setLoading(false);
      toast.error("Please log in with your Reporter account.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        `${API_URL}/api/notifications/reporter/${encodeURIComponent(
          reporterId
        )}`,
        {
          method: "GET",
          headers: requestHeaders,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Failed to load notifications."
        );
      }

      const records = Array.isArray(data.notifications)
        ? data.notifications
        : Array.isArray(data.data?.notifications)
          ? data.data.notifications
          : [];

      setNotifications(records.map(normalizeNotification));
    } catch (error) {
      console.error("NOTIFICATION FETCH ERROR:", error);
      toast.error(error.message || "Unable to load notifications.");
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [reporterId, reporter?.role]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // COUNTS
  const totalCount = notifications.length;

  const unreadCount = notifications.filter(
    (item) => !item.read
  ).length;

  const readCount = notifications.filter(
    (item) => item.read
  ).length;

  // SEARCH AND FILTER
  const filteredNotifications = useMemo(() => {
    const query = search.trim().toLowerCase();

    return notifications.filter((item) => {
      const matchesSearch = [
        item.title,
        item.message,
        item.category,
        String(item.newsId || ""),
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

      const matchesFilter =
        activeFilter === "All" ||
        (activeFilter === "Unread" && !item.read) ||
        (activeFilter === "Read" && item.read);

      return matchesSearch && matchesFilter;
    });
  }, [notifications, search, activeFilter]);

  // MARK ONE AS READ
  const markAsRead = async (notification) => {
    if (notification.read) return true;

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/${encodeURIComponent(
          notification.id
        )}/read`,
        {
          method: "PATCH",
          headers: {
            ...requestHeaders,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reporterId }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        throw new Error(data.message || "Could not mark as read.");
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id
            ? { ...item, read: true }
            : item
        )
      );

      return true;
    } catch (error) {
      toast.error(error.message || "Failed to update notification.");
      return false;
    }
  };

  // VIEW DETAILS
  const openDetails = async (notification) => {
    const success = await markAsRead(notification);

    if (success) {
      setSelectedNotification({
        ...notification,
        read: true,
      });
    }
  };

  const closeDetails = () => {
    setSelectedNotification(null);
  };

  // MARK ALL AS READ
  const markAllAsRead = async () => {
    if (!reporterId || unreadCount === 0 || actionLoading) return;

    try {
      setActionLoading(true);

      const response = await fetch(
        `${API_URL}/api/notifications/reporter/${encodeURIComponent(
          reporterId
        )}/read-all`,
        {
          method: "PATCH",
          headers: requestHeaders,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Failed to update notifications."
        );
      }

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, read: true }))
      );

      setSelectedNotification((previous) =>
        previous ? { ...previous, read: true } : null
      );

      toast.success("All notifications marked as read.");
    } catch (error) {
      toast.error(error.message || "Failed to mark all as read.");
    } finally {
      setActionLoading(false);
    }
  };

  // DELETE CONFIRMATION
  const askDeleteConfirmation = (notification) => {
    setPendingDelete(notification);
  };

  const cancelDelete = () => {
    if (!actionLoading) setPendingDelete(null);
  };

  // DELETE ONE NOTIFICATION
  const confirmDelete = async () => {
    if (!pendingDelete || actionLoading) return;

    const itemToDelete = pendingDelete;

    try {
      setActionLoading(true);

      const response = await fetch(
        `${API_URL}/api/notifications/${encodeURIComponent(
          itemToDelete.id
        )}?reporterId=${encodeURIComponent(reporterId)}`,
        {
          method: "DELETE",
          headers: requestHeaders,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Failed to delete notification."
        );
      }

      setNotifications((previous) =>
        previous.filter((item) => item.id !== itemToDelete.id)
      );

      if (selectedNotification?.id === itemToDelete.id) {
        setSelectedNotification(null);
      }

      setPendingDelete(null);
      toast.success("Notification deleted successfully.");
    } catch (error) {
      toast.error(error.message || "Failed to delete notification.");
    } finally {
      setActionLoading(false);
    }
  };

  // CLEAR ALL READ NOTIFICATIONS
  const clearReadNotifications = async () => {
    if (!reporterId || readCount === 0 || actionLoading) return;

    try {
      setActionLoading(true);

      const response = await fetch(
        `${API_URL}/api/notifications/reporter/${encodeURIComponent(
          reporterId
        )}/read`,
        {
          method: "DELETE",
          headers: requestHeaders,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Failed to clear read notifications."
        );
      }

      setNotifications((previous) =>
        previous.filter((item) => !item.read)
      );

      setSelectedNotification(null);
      toast.success("Read notifications cleared.");
    } catch (error) {
      toast.error(error.message || "Failed to clear read notifications.");
    } finally {
      setActionLoading(false);
    }
  };

  const getTypeIcon = (type) => {
    const icons = {
      success: "✓",
      warning: "◷",
      danger: "!",
      info: "i",
      system: "⚙",
    };

    return icons[type] || "i";
  };

  return (
    <div className="notifications-page">
      {/* PAGE HEADER */}
      <header className="notifications-page-header">
        <div className="notifications-heading-left">
          <div className="notifications-heading-icon">🔔</div>

          <div>
            <h1>Notifications</h1>
            <p>
              Stay updated with your news submissions and activity.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="notifications-primary-btn"
          onClick={markAllAsRead}
          disabled={unreadCount === 0 || actionLoading}
        >
          <span>✓</span>
          Mark All as Read
        </button>
      </header>

      {/* SUMMARY CARDS */}
      <section className="notifications-summary">
        <article className="notifications-summary-card total-card">
          <div className="summary-icon total-icon">🔔</div>
          <div className="summary-details">
            <span>Total Notifications</span>
            <h2>{totalCount}</h2>
            <p>All received updates</p>
          </div>
        </article>

        <article className="notifications-summary-card unread-card">
          <div className="summary-icon unread-icon">●</div>
          <div className="summary-details">
            <span>Unread Notifications</span>
            <h2>{unreadCount}</h2>
            <p>Need your attention</p>
          </div>
        </article>

        <article className="notifications-summary-card read-card">
          <div className="summary-icon read-icon">✓</div>
          <div className="summary-details">
            <span>Read Notifications</span>
            <h2>{readCount}</h2>
            <p>Already viewed updates</p>
          </div>
        </article>
      </section>

      {/* NOTIFICATIONS PANEL */}
      <section className="notifications-panel">
        <div className="notifications-panel-header">
          <div>
            <h2>Recent Activity</h2>
            <p>
              You have{" "}
              <strong className="notifications-unread-number">
                {unreadCount}
              </strong>{" "}
              unread notifications.
            </p>
          </div>

          <button
            type="button"
            className="notifications-clear-btn"
            onClick={clearReadNotifications}
            disabled={readCount === 0 || actionLoading}
          >
            <span>▤</span>
            Clear Read
          </button>
        </div>

        {/* TOOLBAR */}
        <div className="notifications-toolbar">
          <div className="notifications-search">
            <span className="notifications-search-icon">⌕</span>

            <input
              type="search"
              placeholder="Search notifications..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search notifications"
            />

            {search && (
              <button
                type="button"
                className="notifications-search-clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="notifications-filters">
            {["All", "Unread", "Read"].map((filter) => (
              <button
                key={filter}
                type="button"
                className={`notifications-filter-btn ${
                  activeFilter === filter ? "active" : ""
                }`}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}

                {filter === "Unread" && unreadCount > 0 && (
                  <span className="notifications-filter-count">
                    {unreadCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* NOTIFICATION LIST */}
        <div className="notifications-list">
          {loading ? (
            <div className="notifications-empty">
              <div className="notifications-loading-icon">◷</div>
              <h3>Loading notifications...</h3>
              <p>Please wait while we fetch your notifications.</p>
            </div>
          ) : filteredNotifications.length > 0 ? (
            filteredNotifications.map((notification) => (
              <article
                key={notification.id}
                className={`notification-row ${
                  notification.read
                    ? "notification-read"
                    : "notification-unread"
                }`}
              >
                <div className="notification-indicator">
                  {!notification.read && (
                    <span
                      className="notification-blue-dot"
                      title="Unread notification"
                    />
                  )}
                </div>

                <div
                  className={`notification-type-icon ${notification.type}`}
                >
                  {getTypeIcon(notification.type)}
                </div>

                <div className="notification-content">
                  <div className="notification-title-line">
                    <h3>{notification.title}</h3>

                    {!notification.read && (
                      <span className="notification-new-label">
                        NEW
                      </span>
                    )}
                  </div>

                  <p className="notification-message">
                    {notification.message}
                  </p>

                  <div className="notification-meta">
                    <span className="notification-time">
                      <span>◷</span>
                      {notification.time}
                    </span>

                    {notification.newsId && (
                      <span className="notification-news-id">
                        News ID: {notification.newsId}
                      </span>
                    )}
                  </div>
                </div>

                <div className="notification-status">
                  <span
                    className={`notification-status-badge ${notification.type}`}
                  >
                    {notification.category}
                  </span>
                </div>

                <div className="notification-actions">
                  <button
                    type="button"
                    className="notification-mark-btn"
                    onClick={() => openDetails(notification)}
                  >
                    View Details
                  </button>

                  <button
                    type="button"
                    className="notification-delete-btn"
                    onClick={() =>
                      askDeleteConfirmation(notification)
                    }
                    disabled={actionLoading}
                    aria-label={`Delete ${notification.title}`}
                    title="Delete notification"
                  >
                    ×
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="notifications-empty">
              <div className="notifications-empty-icon">♧</div>

              <h3>
                {search || activeFilter !== "All"
                  ? "No matching notifications"
                  : "No notifications yet"}
              </h3>

              <p>
                {search || activeFilter !== "All"
                  ? "Try changing your search or selected filter."
                  : "Updates about your news submissions will appear here."}
              </p>

              {(search || activeFilter !== "All") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActiveFilter("All");
                  }}
                >
                  Show All Notifications
                </button>
              )}
            </div>
          )}
        </div>

        {/* PANEL FOOTER */}
        <div className="notifications-panel-footer">
          <span>
            Showing {filteredNotifications.length} of {totalCount} notifications
          </span>

          <span className="notifications-live-status">
            <span className="notifications-live-dot" />
            Connected to notifications API
          </span>
        </div>
      </section>

      {/* DETAILS MODAL */}
      {selectedNotification && (
        <div
          className="notification-modal-overlay"
          onClick={closeDetails}
        >
          <section
            className="notification-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notification-details-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="notification-details-header">
              <div>
                <span className="notification-details-eyebrow">
                  EM-AXIS · NOTIFICATION DETAILS
                </span>

                <h2 id="notification-details-title">
                  {selectedNotification.title}
                </h2>
              </div>

              <button
                type="button"
                className="notification-details-close"
                onClick={closeDetails}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="notification-details-body">
              <span
                className={`notification-status-badge ${selectedNotification.type}`}
              >
                {selectedNotification.category}
              </span>

              <p className="notification-details-message">
                {selectedNotification.details}
              </p>

              <div className="notification-details-info">
                {selectedNotification.newsId && (
                  <div>
                    <span>News ID</span>
                    <strong>{selectedNotification.newsId}</strong>
                  </div>
                )}

                <div>
                  <span>Date and time</span>
                  <strong>{selectedNotification.time}</strong>
                </div>

                <div>
                  <span>Read status</span>
                  <strong className="notification-details-read">
                    ✓ Read
                  </strong>
                </div>
              </div>
            </div>

            <div className="notification-details-footer">
              <span>✓ Notification marked as read.</span>

              <button
                type="button"
                className="notifications-primary-btn"
                onClick={closeDetails}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {pendingDelete && (
        <div
          className="notification-modal-overlay notification-delete-overlay"
          onClick={cancelDelete}
        >
          <section
            className="notification-confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="notification-confirm-title"
            aria-describedby="notification-confirm-message"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="notification-confirm-icon">!</div>

            <h2 id="notification-confirm-title">
              Delete Notification?
            </h2>

            <p id="notification-confirm-message">
              Are you sure you want to delete{" "}
              <strong>"{pendingDelete.title}"</strong>? This action cannot
              be undone.
            </p>

            <div className="notification-confirm-actions">
              <button
                type="button"
                className="notification-cancel-delete-btn"
                onClick={cancelDelete}
                disabled={actionLoading}
              >
                Cancel
              </button>

              <button
                type="button"
                className="notification-confirm-delete-btn"
                onClick={confirmDelete}
                disabled={actionLoading}
              >
                {actionLoading ? "Processing..." : "Yes, Delete"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default Notifications;
