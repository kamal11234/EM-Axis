
import React, { useEffect, useMemo, useState } from "react";
import "./HeadNotification.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

function HeadNotification() {
  const [notifications, setNotifications] = useState([]);
  const [readFilter, setReadFilter] = useState("All Notifications");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [rowsPerPage, setRowsPerPage] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeMenu, setActiveMenu] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedNotification, setSelectedNotification] = useState(null);

  const getChannelHeadId = () => {
    try {
      const user = JSON.parse(
        sessionStorage.getItem("emAxisUser") || "{}"
      );

      return user.id || user.user_id || user.userId;
    } catch {
      return null;
    }
  };

  const channelHeadId = getChannelHeadId();

  // Fetch notifications
  const fetchNotifications = async () => {
    if (!channelHeadId) {
      setError("Channel Head ID not found. Please login again.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/api/notifications/channel-head/${channelHeadId}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch notifications.");
      }

      const notificationList = Array.isArray(data)
        ? data
        : data.notifications || data.data || data.rows || [];

      setNotifications(notificationList);
    } catch (err) {
      console.error("Fetch notifications error:", err);
      setError(err.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [channelHeadId]);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notification) => {
      const readMatch =
        readFilter === "All Notifications" ||
        (readFilter === "Unread" && !notification.is_read) ||
        (readFilter === "Read" && notification.is_read);

      const categoryMatch =
        categoryFilter === "All" ||
        notification.category === categoryFilter;

      return readMatch && categoryMatch;
    });
  }, [notifications, readFilter, categoryFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredNotifications.length / rowsPerPage)
  );

  const startIndex = (currentPage - 1) * rowsPerPage;

  const visibleNotifications = filteredNotifications.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const formatDate = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not available";

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  const formatTime = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not available";

    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const parseNotificationDetails = (details = "") => {
  const parsed = {};

  String(details)
    .split("\n")
    .forEach((line) => {
      const separatorIndex = line.indexOf(":");

      if (separatorIndex === -1) return;

      const key = line
        .slice(0, separatorIndex)
        .trim()
        .toLowerCase();

      const value = line
        .slice(separatorIndex + 1)
        .trim();

      if (key && value) {
        parsed[key] = value;
      }
    });

  return parsed;
};

  const getNotificationStyle = (notification) => {
    const title = String(notification.title || "").toLowerCase();
    const type = String(notification.type || "").toLowerCase();

    if (type === "error" || title.includes("reject")) {
      return { icon: "×", color: "red" };
    }

    if (
      title.includes("approved") ||
      title.includes("published") ||
      type === "success"
    ) {
      return { icon: "✓", color: "green" };
    }

    if (
      title.includes("reporter") ||
      title.includes("editor")
    ) {
      return { icon: "♟", color: "purple" };
    }

    if (
      title.includes("payment") ||
      title.includes("billing")
    ) {
      return { icon: "▱", color: "orange" };
    }

    if (type === "warning") {
      return { icon: "!", color: "orange" };
    }

    return { icon: "▤", color: "blue" };
  };

  // Mark as Read / Unread
  const toggleReadStatus = async (notification) => {
    try {
      const newReadStatus = !notification.is_read;

      const response = await fetch(
        `${API_BASE_URL}/api/notifications/channel-head/${channelHeadId}/${notification.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            read: newReadStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update notification.");
      }

      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: newReadStatus }
            : item
        )
      );

      setSelectedNotification((prev) =>
        prev?.id === notification.id
          ? { ...prev, is_read: newReadStatus }
          : prev
      );

      setActiveMenu(null);
    } catch (err) {
      console.error("Update notification error:", err);
      alert(err.message || "Unable to update notification.");
    }
  };

  // Open notification and automatically mark as read
  const openNotification = async (notification) => {
    setSelectedNotification(notification);
    setActiveMenu(null);

    if (!notification.is_read) {
      await markNotificationAsRead(notification);
    }
  };

  const markNotificationAsRead = async (notification) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/notifications/channel-head/${channelHeadId}/${notification.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            read: true,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to mark as read.");
      }

      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item
        )
      );

      setSelectedNotification((prev) =>
        prev?.id === notification.id
          ? { ...prev, is_read: true }
          : prev
      );
    } catch (err) {
  console.error("Mark as read error:", err);
}
  };

  // Mark all as Read
  const markAllAsRead = async () => {
    if (!unreadCount) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/notifications/channel-head/${channelHeadId}/read-all`,
        {
          method: "PATCH",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to mark all as read.");
      }

      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );

      setSelectedNotification((prev) =>
        prev ? { ...prev, is_read: true } : null
      );
    } catch (err) {
      console.error("Mark all as read error:", err);
      alert(err.message || "Unable to mark all as read.");
    }
  };

  // Delete notification
  const deleteNotification = async (id) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/notifications/channel-head/${channelHeadId}/${id}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete notification.");
      }

      setNotifications((prev) =>
        prev.filter((notification) => notification.id !== id)
      );

      setSelectedNotification((prev) =>
        prev?.id === id ? null : prev
      );

      setActiveMenu(null);
    } catch (err) {
      console.error("Delete notification error:", err);
      alert(err.message || "Unable to delete notification.");
    }
  };

  const changeReadFilter = (filter) => {
    setReadFilter(filter);
    setCurrentPage(1);
  };

  const changeCategoryFilter = (category) => {
    setCategoryFilter(category);
    setCurrentPage(1);
  };

  return (
    <div className="head-notification-page">

      {/* Heading */}
      <div className="hn-heading">
        <div>
          <h1>Notifications</h1>
          <p>Stay updated with important news and system activities.</p>
        </div>

        <div className="hn-heading-actions">
          <button className="hn-new-count">
            <span>♟</span>
            {unreadCount} New
          </button>

          <button
            className="hn-mark-all-btn"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            <span>✓</span> Mark All as Read
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="hn-filter-panel">
        <div className="hn-read-tabs">
          {["All Notifications", "Unread", "Read"].map((filter) => (
            <button
              key={filter}
              className={readFilter === filter ? "active" : ""}
              onClick={() => changeReadFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="hn-filter-divider"></div>

        <div className="hn-category-tabs">
          {[
            "All",
            "News Updates",
            "Reporter Updates",
            "Editor Updates",
            "Billing Updates",
            "System Updates",
          ].map((category) => (
            <button
              key={category}
              className={categoryFilter === category ? "active" : ""}
              onClick={() => changeCategoryFilter(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* Notification List */}
      <section className="hn-notification-list">
        {loading ? (
          <div className="hn-empty">
            <h3>Loading Notifications...</h3>
            <p>Please wait while we fetch your notifications.</p>
          </div>
        ) : error ? (
          <div className="hn-empty">
            <h3>Unable to Load Notifications</h3>
            <p>{error}</p>
            <button onClick={fetchNotifications}>Try Again</button>
          </div>
        ) : (
          <>
            {visibleNotifications.map((notification) => {
              const style = getNotificationStyle(notification);
              const dateValue =
                notification.created_at || notification.createdAt;

              return (
                <div
                  className="hn-notification-card"
                  key={notification.id}
                  onClick={() => openNotification(notification)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      openNotification(notification);
                    }
                  }}
                >
                  <div className={`hn-icon ${style.color}`}>
                    {style.icon}
                  </div>

                  <div className="hn-content">
                    <h3>{notification.title}</h3>
                    <p>
                      {notification.message ||
                        notification.details ||
                        ""}
                    </p>
                  </div>

                  <div className="hn-date">
                    <span className="hn-clock">◷</span>
                    <span>
                      {formatDate(dateValue)}, {formatTime(dateValue)}
                    </span>
                  </div>

                  <div className="hn-status">
                    {notification.is_read ? (
                      <span className="hn-read-badge">
                        <i>✓</i> Read
                      </span>
                    ) : (
                      <span className="hn-unread-badge">
                        <i></i> Unread
                      </span>
                    )}
                  </div>

                  <div
                    className="hn-action"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="hn-menu-btn"
                      onClick={() =>
                        setActiveMenu(
                          activeMenu === notification.id
                            ? null
                            : notification.id
                        )
                      }
                    >
                      ⋮
                    </button>

                    {activeMenu === notification.id && (
                      <div className="hn-action-menu">
                        <button
                          onClick={() =>
                            toggleReadStatus(notification)
                          }
                        >
                          Mark as{" "}
                          {notification.is_read ? "Unread" : "Read"}
                        </button>

                        <button
                          className="hn-delete-option"
                          onClick={() =>
                            deleteNotification(notification.id)
                          }
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {visibleNotifications.length === 0 && (
              <div className="hn-empty">
                <h3>No Notifications Found</h3>
                <p>There are no notifications in this category.</p>
              </div>
            )}
          </>
        )}
      </section>

      {/* Pagination */}
      {!loading && !error && (
        <div className="hn-pagination">
          <div className="hn-rows-select">
            <label>Rows per page:</label>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
            >
              <option value={3}>3</option>
              <option value={6}>6</option>
              <option value={9}>9</option>
              <option value={12}>12</option>
            </select>
          </div>

          <p>
            Showing{" "}
            {filteredNotifications.length === 0 ? 0 : startIndex + 1}
            –
            {Math.min(
              startIndex + rowsPerPage,
              filteredNotifications.length
            )}{" "}
            of {filteredNotifications.length} notifications
          </p>

          <div className="hn-pagination-buttons">
            <button
              className="hn-prev-next"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              ‹ Previous
            </button>

            {Array.from(
              { length: totalPages },
              (_, index) => index + 1
            ).map((page) => (
              <button
                key={page}
                className={`hn-page-number ${
                  currentPage === page ? "active" : ""
                }`}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            ))}

            <button
              className="hn-prev-next"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
            >
              Next ›
            </button>
          </div>
        </div>
      )}

      {/* Notification Details Modal */}
      {selectedNotification && (
        <div
          className="hn-modal-overlay"
          onClick={() => setSelectedNotification(null)}
        >
          <div
            className="hn-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hn-modal-header">
              <div>
                <span className="hn-modal-label">
                  Notification Details
                </span>
                <h2>{selectedNotification.title}</h2>
              </div>

              <button
                className="hn-modal-close"
                onClick={() => setSelectedNotification(null)}
              >
                ×
              </button>
            </div>

            <div className="hn-modal-body">
              <div className="hn-modal-status-row">
                <span
                  className={
                    selectedNotification.is_read
                      ? "hn-read-badge"
                      : "hn-unread-badge"
                  }
                >
                  {selectedNotification.is_read ? "✓ Read" : "Unread"}
                </span>

                <span className="hn-modal-category">
                  {selectedNotification.category || "General"}
                </span>
              </div>

              {(() => {
  const details = parseNotificationDetails(
    selectedNotification.details
  );

  const reporterName =
    details["reporter name"] || "Not available";

  const editorName =
    details["action by (editor)"] || "Not applicable";

  const newsName =
    details["news"] || "Not available";

  const updatedStatus =
    details["updated status"] ||
    details["status"] ||
    "Not available";

  const editorRemarks =
    details["editor remarks"] || "No remarks";

  return (
    <div className="hn-actor-details">
      <h3>News Activity Details</h3>

      <div className="hn-actor-grid">

        <div className="hn-modal-field">
          <label>News Title</label>
          <p>{newsName}</p>
        </div>

        <div className="hn-modal-field">
          <label>Reporter Name</label>
          <p>{reporterName}</p>
        </div>

        <div className="hn-modal-field">
          <label>Action By (Editor)</label>
          <p>{editorName}</p>
        </div>

        <div className="hn-modal-field">
          <label>Updated Status</label>
          <p>{updatedStatus}</p>
        </div>

        <div className="hn-modal-field hn-remarks-field">
          <label>Editor Remarks</label>
          <p>{editorRemarks}</p>
        </div>

      </div>
    </div>
  );
})()}

             

              <div className="hn-modal-info-grid">
                <div className="hn-modal-field">
                  <label>Notification ID</label>
                  <p>{selectedNotification.id}</p>
                </div>

                <div className="hn-modal-field">
                  <label>News ID</label>
                  <p>
                    {selectedNotification.news_id || "Not applicable"}
                  </p>
                </div>

                <div className="hn-modal-field">
                  <label>Date</label>
                  <p>
                    {formatDate(
                      selectedNotification.created_at ||
                      selectedNotification.createdAt
                    )}
                  </p>
                </div>

                <div className="hn-modal-field">
                  <label>Time</label>
                  <p>
                    {formatTime(
                      selectedNotification.created_at ||
                      selectedNotification.createdAt
                    )}
                  </p>
                </div>

                <div className="hn-modal-field">
                  <label>Notification Type</label>
                  <p>{selectedNotification.type || "info"}</p>
                </div>
              </div>
            </div>

            <div className="hn-modal-footer">
              <button
                className="hn-modal-close-btn"
                onClick={() => setSelectedNotification(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default HeadNotification;
