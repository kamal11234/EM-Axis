
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./HeadNotification.css";

function HeadNotification() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: "New News Submitted",
      description:
        "A reporter has submitted a new news article for editorial review.",
      date: "24 Apr 2026",
      time: "11:32 AM",
      category: "News Updates",
      icon: "▤",
      color: "blue",
      read: false
    },
    {
      id: 2,
      title: "News Approved",
      description: "An editor has approved a submitted news article.",
      date: "24 Apr 2026",
      time: "10:15 AM",
      category: "News Updates",
      icon: "✓",
      color: "green",
      read: true
    },
    {
      id: 3,
      title: "News Rejected",
      description: "An editor has rejected a news article.",
      date: "23 Apr 2026",
      time: "05:45 PM",
      category: "News Updates",
      icon: "×",
      color: "red",
      read: true
    },
    {
      id: 4,
      title: "News Published",
      description:
        "An approved news article has been successfully published.",
      date: "22 Apr 2026",
      time: "03:20 PM",
      category: "News Updates",
      icon: "📢",
      color: "green",
      read: false
    },
    {
      id: 5,
      title: "New Reporter Registered",
      description: "A new reporter has registered in EM-AXIS.",
      date: "21 Apr 2026",
      time: "01:10 PM",
      category: "Reporter Updates",
      icon: "♟",
      color: "purple",
      read: true
    },
    {
      id: 6,
      title: "Payment Pending",
      description: "A reporter's monthly payment is pending.",
      date: "20 Apr 2026",
      time: "12:30 PM",
      category: "Billing Updates",
      icon: "▱",
      color: "orange",
      read: false
    }
  ]);

  const [readFilter, setReadFilter] = useState("All Notifications");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [rowsPerPage, setRowsPerPage] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeMenu, setActiveMenu] = useState(null);

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notification) => {
      const readMatch =
        readFilter === "All Notifications" ||
        (readFilter === "Unread" && !notification.read) ||
        (readFilter === "Read" && notification.read);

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

  const markAllAsRead = () => {
    setNotifications((prev) =>
      prev.map((notification) => ({
        ...notification,
        read: true
      }))
    );
  };

  const toggleReadStatus = (id) => {
    setNotifications((prev) =>
      prev.map((notification) =>
        notification.id === id
          ? { ...notification, read: !notification.read }
          : notification
      )
    );
    setActiveMenu(null);
  };

  const deleteNotification = (id) => {
    setNotifications((prev) =>
      prev.filter((notification) => notification.id !== id)
    );
    setActiveMenu(null);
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
            "System Updates"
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
        {visibleNotifications.map((notification) => (
          <div className="hn-notification-card" key={notification.id}>
            <div className={`hn-icon ${notification.color}`}>
              {notification.icon}
            </div>

            <div className="hn-content">
              <h3>{notification.title}</h3>
              <p>{notification.description}</p>
            </div>

            <div className="hn-date">
              <span className="hn-clock">◷</span>
              <span>
                {notification.date}, {notification.time}
              </span>
            </div>

            <div className="hn-status">
              {notification.read ? (
                <span className="hn-read-badge">
                  <i>✓</i> Read
                </span>
              ) : (
                <span className="hn-unread-badge">
                  <i></i> Unread
                </span>
              )}
            </div>

            <div className="hn-action">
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
                    onClick={() => toggleReadStatus(notification.id)}
                  >
                    Mark as {notification.read ? "Unread" : "Read"}
                  </button>

                  <button
                    className="hn-delete-option"
                    onClick={() => deleteNotification(notification.id)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {visibleNotifications.length === 0 && (
          <div className="hn-empty">
            <h3>No Notifications Found</h3>
            <p>There are no notifications in this category.</p>
          </div>
        )}
      </section>

      {/* Pagination */}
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
          {filteredNotifications.length === 0 ? 0 : startIndex + 1}–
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

          {Array.from({ length: totalPages }, (_, index) => index + 1).map(
            (page) => (
              <button
                key={page}
                className={`hn-page-number ${
                  currentPage === page ? "active" : ""
                }`}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            )
          )}

          <button
            className="hn-prev-next"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((prev) => prev + 1)}
          >
            Next ›
          </button>
        </div>
      </div>
    </div>
  );
}

export default HeadNotification;
