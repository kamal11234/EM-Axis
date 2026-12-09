
import React, { useEffect, useMemo, useState } from "react";
import "./Reporters.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

function Reporters() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [dateJoined, setDateJoined] = useState("");
  const [sortBy, setSortBy] = useState("Newest First");
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeMenu, setActiveMenu] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const [reporters, setReporters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedReporter, setSelectedReporter] = useState(null);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showReporterPassword, setShowReporterPassword] = useState(false);

  const emptyReporter = {
    name: "",
    email: "",
    phone: "",
    password: "",
    joined: "",
  };

  const [newReporter, setNewReporter] = useState(emptyReporter);

  // =====================================
  // PASSWORD VALIDATION
  // =====================================

  const passwordRules = [
    {
      label: "Exactly 8 characters",
      test: newReporter.password.length === 8,
    },
    {
      label: "At least one uppercase letter (A-Z)",
      test: /[A-Z]/.test(newReporter.password),
    },
    {
      label: "At least one lowercase letter (a-z)",
      test: /[a-z]/.test(newReporter.password),
    },
    {
      label: "At least one number (0-9)",
      test: /[0-9]/.test(newReporter.password),
    },
    {
      label: "At least one special character (@#$%&!*)",
      test: /[^A-Za-z0-9]/.test(newReporter.password),
    },
  ];

  const isPasswordValid = passwordRules.every((rule) => rule.test);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    newReporter.email.trim()
  );

  const isReporterFormValid =
    newReporter.name.trim().length > 0 &&
    isEmailValid &&
    /^\d{10}$/.test(newReporter.phone.trim()) &&
    isPasswordValid &&
    Boolean(newReporter.joined);

  // =====================================
  // FETCH REPORTERS
  // =====================================

  const fetchReporters = async () => {
    try {
      setError("");

      const storedUser = JSON.parse(
  sessionStorage.getItem("emAxisUser") || "null"
);

const token = storedUser?.token;

const response = await fetch(`${API_BASE_URL}/api/reporters`, {
  headers: {
    Authorization: `Bearer ${token}`,
  },
});
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to fetch reporters.");
      }

      const formattedReporters = (data.reporters || []).map((item) => ({
        id: item.id,
        reporterCode:
          item.reporterCode || `REP-${String(item.id).padStart(3, "0")}`,
        name: item.name || "",
        email: item.email || "",
        phone: item.mobile || "",
        total: Number(item.total) || 0,
        pending: Number(item.pending) || 0,
        approved: Number(item.approved) || 0,
        rejected: Number(item.rejected) || 0,
        published: Number(item.published) || 0,
        status:
          String(item.status || "Active").toLowerCase() === "inactive"
            ? "Inactive"
            : "Active",
        joined: item.joining_date
          ? String(item.joining_date).slice(0, 10)
          : "",
      }));

      setReporters(formattedReporters);
    } catch (err) {
      setError(err.message || "Unable to load reporters.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReporters();
  }, []);

  // =====================================
  // AUTO HIDE SUCCESS MESSAGE
  // =====================================

  useEffect(() => {
    if (!successMessage) return;

    const timer = setTimeout(() => {
      setSuccessMessage("");
    }, 3000);

    return () => clearTimeout(timer);
  }, [successMessage]);

  // =====================================
  // FILTER AND SORT
  // =====================================

  const filteredReporters = useMemo(() => {
    const searchText = search.toLowerCase();

    const result = reporters.filter((reporter) => {
      const searchMatch =
        reporter.name.toLowerCase().includes(searchText) ||
        reporter.email.toLowerCase().includes(searchText) ||
        reporter.reporterCode.toLowerCase().includes(searchText);

      const statusMatch =
        status === "All" || reporter.status === status;

      const dateMatch =
        !dateJoined || reporter.joined === dateJoined;

      return searchMatch && statusMatch && dateMatch;
    });

    result.sort((a, b) => {
      if (sortBy === "Newest First") {
        return new Date(b.joined || 0) - new Date(a.joined || 0);
      }

      if (sortBy === "Oldest First") {
        return new Date(a.joined || 0) - new Date(b.joined || 0);
      }

      if (sortBy === "Name A-Z") {
        return a.name.localeCompare(b.name);
      }

      return 0;
    });

    return result;
  }, [reporters, search, status, dateJoined, sortBy]);

  // =====================================
  // PAGINATION
  // =====================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReporters.length / rowsPerPage)
  );

  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * rowsPerPage;

  const visibleReporters = filteredReporters.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  // =====================================
  // DATABASE STATISTICS
  // =====================================

  const totalReporters = reporters.length;

  const activeCount = reporters.filter(
    (reporter) => reporter.status === "Active"
  ).length;

  const inactiveCount = reporters.filter(
    (reporter) => reporter.status === "Inactive"
  ).length;

  const totalNewsSubmitted = reporters.reduce(
    (sum, reporter) => sum + reporter.total,
    0
  );

  const totalPublishedNews = reporters.reduce(
    (sum, reporter) => sum + reporter.published,
    0
  );

  const totalApprovedNews = reporters.reduce(
    (sum, reporter) => sum + reporter.approved,
    0
  );

  const averageNewsPerReporter =
    totalReporters > 0
      ? (totalNewsSubmitted / totalReporters).toFixed(1)
      : "0.0";

  const mostActiveReporter = useMemo(() => {
    if (reporters.length === 0) return null;

    return reporters.reduce((mostActive, reporter) => {
      return reporter.total > mostActive.total
        ? reporter
        : mostActive;
    }, reporters[0]);
  }, [reporters]);

  // =====================================
  // RESET FILTERS
  // =====================================

  const resetFilters = () => {
    setSearch("");
    setStatus("All");
    setDateJoined("");
    setSortBy("Newest First");
    setCurrentPage(1);
  };

  // =====================================
  // ADD REPORTER
  // =====================================

  
const addReporter = async (e) => {
  e.preventDefault();

  if (!isReporterFormValid) {
    setError("Please complete all required fields correctly.");
    return;
  }

  try {
    setSaving(true);
    setError("");
    setSuccessMessage("");

    const storedUser = JSON.parse(
      sessionStorage.getItem("emAxisUser") || "null"
    );

    const token = storedUser?.token;

    if (!token) {
      throw new Error("Please login again as Channel Head.");
    }

    const response = await fetch(
      `${API_BASE_URL}/api/channel-head/reporters`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: newReporter.name.trim(),
          email: newReporter.email.trim(),
          mobile: newReporter.phone.trim(),
          password: newReporter.password,
          joining_date: newReporter.joined,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to add reporter.");
    }

    setNewReporter(emptyReporter);
    setShowReporterPassword(false);
    setShowModal(false);
    setCurrentPage(1);

    await fetchReporters();

    setSuccessMessage("Reporter added successfully.");
  } catch (err) {
    setError(err.message || "Unable to add reporter.");
  } finally {
    setSaving(false);
  }
};


  // =====================================
  // ACTIVATE / DEACTIVATE REPORTER
  // =====================================

  const toggleReporterStatus = async (reporter) => {
    const nextStatus =
      reporter.status === "Active" ? "Inactive" : "Active";

    try {
      setUpdatingId(reporter.id);
      setError("");
      setSuccessMessage("");
      setActiveMenu(null);

     const storedUser = JSON.parse(
  sessionStorage.getItem("emAxisUser") || "{}"
);

const response = await fetch(
  `${API_BASE_URL}/api/reporters/${reporter.id}/status`,
  {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedUser.token}`,
    },
    body: JSON.stringify({ status: nextStatus }),
  }
);

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update reporter status.");
      }

      await fetchReporters();

      setSuccessMessage(
        `Reporter ${nextStatus.toLowerCase()} successfully.`
      );
    } catch (err) {
      setError(err.message || "Unable to update reporter status.");
    } finally {
      setUpdatingId(null);
    }
  };

  // =====================================
  // DELETE REPORTER
  // =====================================

  const deleteReporter = async (reporter) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete reporter "${reporter.name}" (${reporter.reporterCode})?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(reporter.id);
      setActiveMenu(null);
      setError("");
      setSuccessMessage("");

      const storedUser = JSON.parse(
  sessionStorage.getItem("emAxisUser") || "{}"
);

const response = await fetch(
  `${API_BASE_URL}/api/reporters/${reporter.id}`,
  {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${storedUser.token}`,
    },
  }
);

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete reporter.");
      }

      setCurrentPage(1);
      await fetchReporters();

      setSuccessMessage("Reporter deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete reporter.");
    } finally {
      setDeletingId(null);
    }
  };

  // =====================================
  // VIEW PROFILE
  // =====================================

  const viewReporterProfile = (reporter) => {
    setSelectedReporter(reporter);
    setActiveMenu(null);
    setShowProfileModal(true);
  };

  // =====================================
  // FORMAT DATE
  // =====================================

  const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(`${date}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return parsedDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // =====================================
  // OPEN ADD REPORTER MODAL
  // =====================================

  const openAddReporterModal = () => {
    setNewReporter(emptyReporter);
    setShowReporterPassword(false);
    setError("");
    setSuccessMessage("");
    setShowModal(true);
  };

  return (
    <div className="ch-reporters">
      {/* PAGE HEADER */}

      <div className="reporters-page-heading">
        <div>
          <h1>Reporters Management</h1>
          <p>Manage and monitor all registered reporters.</p>
        </div>

        <button
          className="add-reporter-btn"
          onClick={openAddReporterModal}
        >
          <span>＋</span> Add New Reporter
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className="reporter-message reporter-error">
          {error}
        </div>
      )}

      {/* SUCCESS POPUP */}

      {successMessage && (
        <div className="reporter-success-popup" role="status">
          <div className="success-popup-icon">✓</div>

          <div className="success-popup-content">
            <strong>Success!</strong>
            <p>{successMessage}</p>
          </div>

          <button
            type="button"
            className="success-popup-close"
            onClick={() => setSuccessMessage("")}
          >
            ×
          </button>
        </div>
      )}

      {/* STATISTICS CARDS */}

      <section className="reporters-stats">
        <div className="reporter-stat-card">
          <div className="reporter-stat-icon blue-icon">👥</div>
          <div>
            <p>Total Reporters</p>
            <h2>{loading ? "..." : totalReporters}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon green-icon">✓</div>
          <div>
            <p>Active Reporters</p>
            <h2>{loading ? "..." : activeCount}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon red-icon">×</div>
          <div>
            <p>Inactive Reporters</p>
            <h2>{loading ? "..." : inactiveCount}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon purple-icon">▤</div>
          <div>
            <p>Total News Submitted</p>
            <h2>{loading ? "..." : totalNewsSubmitted}</h2>
          </div>
        </div>
      </section>

      {/* FILTER PANEL */}

      <section className="reporters-filter-panel">
        <div className="reporter-search-box">
          <span>⌕</span>
          <input
            type="text"
            placeholder="Search reporters by name, email or ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="reporter-status-filter">
          <strong>Status:</strong>

          <div className="status-filter-buttons">
            {["All", "Active", "Inactive"].map((item) => (
              <button
                key={item}
                className={status === item ? "selected" : ""}
                onClick={() => {
                  setStatus(item);
                  setCurrentPage(1);
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="reporter-date-filter">
          <label>Date Joined:</label>

          <div className="date-input-wrap">
            <span>▦</span>
            <input
              type="date"
              value={dateJoined}
              onChange={(e) => {
                setDateJoined(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>

        <div className="reporter-sort-filter">
          <label>Sort By:</label>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option>Newest First</option>
            <option>Oldest First</option>
            <option>Name A-Z</option>
          </select>
        </div>

        <button className="reset-filter-btn" onClick={resetFilters}>
          ⟳ <span>Reset Filters</span>
        </button>
      </section>

      {/* REPORTERS TABLE */}

      <section className="reporters-table-panel">
        <div className="reporters-table-scroll">
          <table className="reporters-table">
            <thead>
              <tr>
                <th>Profile</th>
                <th>Reporter Name</th>
                <th>Reporter ID</th>
                <th>Email Address</th>
                <th>Contact Number</th>
                <th>Total News</th>
                <th>Published News</th>
                <th>Status</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="no-reporters">
                    Loading reporters...
                  </td>
                </tr>
              ) : visibleReporters.length > 0 ? (
                visibleReporters.map((reporter) => (
                  <tr key={reporter.id}>
                    <td>
                      <div className="reporter-avatar">
                        {reporter.name
                          ? reporter.name.charAt(0).toUpperCase()
                          : "R"}
                      </div>
                    </td>

                    <td className="reporter-name">{reporter.name}</td>
                    <td>{reporter.reporterCode}</td>
                    <td>{reporter.email}</td>
                    <td>{reporter.phone || "—"}</td>
                    <td>{reporter.total}</td>
                    <td>{reporter.published}</td>

                    <td>
                      <span
                        className={`reporter-status-badge ${
                          reporter.status === "Active"
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        <i></i>
                        {reporter.status}
                      </span>
                    </td>

                    <td>{formatDate(reporter.joined)}</td>

                    <td className="reporter-action-cell">
                      <button
                        type="button"
                        className="reporter-action-btn"
                        disabled={
                          updatingId === reporter.id ||
                          deletingId === reporter.id
                        }
                        onClick={() =>
                          setActiveMenu(
                            activeMenu === reporter.id
                              ? null
                              : reporter.id
                          )
                        }
                      >
                        {updatingId === reporter.id ||
                        deletingId === reporter.id
                          ? "..."
                          : "⋮"}
                      </button>

                      {activeMenu === reporter.id && (
                        <div className="reporter-action-menu">
                          <button
                            type="button"
                            className="action-view-btn"
                            onClick={() => viewReporterProfile(reporter)}
                          >
                            <span className="action-menu-icon">👤</span>
                            <span>View Profile</span>
                          </button>

                          <button
                            type="button"
                            className="action-status-btn"
                            onClick={() => toggleReporterStatus(reporter)}
                          >
                            <span className="action-menu-icon">⏸</span>
                            <span>
                              {reporter.status === "Active"
                                ? "Deactivate Acc"
                                : "Activate Acc"}
                            </span>
                          </button>

                          <button
                            type="button"
                            className="action-delete-btn"
                            onClick={() => deleteReporter(reporter)}
                          >
                            <span className="action-menu-icon">🗑</span>
                            <span>Delete Acc</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" className="no-reporters">
                    No reporters found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div className="reporters-pagination">
          <div className="rows-per-page">
            <span>Rows per page:</span>

            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={15}>15</option>
            </select>
          </div>

          <p>
            Showing{" "}
            {filteredReporters.length === 0 ? 0 : startIndex + 1}–
            {Math.min(
              startIndex + rowsPerPage,
              filteredReporters.length
            )}{" "}
            of {filteredReporters.length} Reporters
          </p>

          <div className="pagination-buttons">
            <button
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              ‹ <span>Previous</span>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(
              (page) => (
                <button
                  type="button"
                  key={page}
                  className={
                    safeCurrentPage === page ? "current-page" : ""
                  }
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              )
            )}

            <button
              disabled={safeCurrentPage === totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
            >
              <span>Next</span> ›
            </button>
          </div>
        </div>
      </section>

      {/* PERFORMANCE OVERVIEW */}

      <section className="editor-performance-section">
        <div className="editor-performance-heading">
          <div>
            <h2>Reporter Performance Overview</h2>
            <p>Overall performance and contribution of reporters.</p>
          </div>
        </div>

        <div className="editor-performance-grid">
          <div className="editor-performance-card">
            <div className="editor-performance-icon">🏆</div>
            <div>
              <p>Most Active Reporter</p>
              <h3>
                {loading
                  ? "..."
                  : mostActiveReporter
                    ? mostActiveReporter.name
                    : "No Reporters"}
              </h3>
              <span>
                {mostActiveReporter
                  ? `${mostActiveReporter.total} news submitted`
                  : "No activity available"}
              </span>
            </div>
          </div>

          <div className="editor-performance-card">
            <div className="editor-performance-icon">✓</div>
            <div>
              <p>Total Published News</p>
              <h3>{loading ? "..." : totalPublishedNews}</h3>
              <span>Published by all reporters</span>
            </div>
          </div>

          <div className="editor-performance-card">
            <div className="editor-performance-icon">▤</div>
            <div>
              <p>Total Approved News</p>
              <h3>{loading ? "..." : totalApprovedNews}</h3>
              <span>Approved news submissions</span>
            </div>
          </div>

          <div className="editor-performance-card">
            <div className="editor-performance-icon">📊</div>
            <div>
              <p>Average News per Reporter</p>
              <h3>{loading ? "..." : averageNewsPerReporter}</h3>
              <span>Average submitted per reporter</span>
            </div>
          </div>
        </div>
      </section>

      {/* VIEW REPORTER PROFILE MODAL */}

      {showProfileModal && selectedReporter && (
        <div
          className="reporter-profile-overlay"
          onClick={() => setShowProfileModal(false)}
        >
          <div
            className="reporter-profile-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reporter-profile-header">
              <div>
                <h2>Reporter Profile</h2>
                <p>Complete reporter account information</p>
              </div>

              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
              >
                ×
              </button>
            </div>

            <div className="reporter-profile-body">
              <div className="reporter-profile-top">
                <div className="reporter-profile-avatar">
                  {selectedReporter.name
                    ? selectedReporter.name.charAt(0).toUpperCase()
                    : "R"}
                </div>

                <div>
                  <h3>{selectedReporter.name}</h3>
                  <p>{selectedReporter.reporterCode}</p>

                  <span
                    className={`reporter-status-badge ${
                      selectedReporter.status === "Active"
                        ? "active"
                        : "inactive"
                    }`}
                  >
                    <i></i>
                    {selectedReporter.status}
                  </span>
                </div>
              </div>

              <div className="reporter-profile-details">
                <div className="profile-detail-item">
                  <span>Email Address</span>
                  <strong>{selectedReporter.email || "—"}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Contact Number</span>
                  <strong>{selectedReporter.phone || "—"}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Reporter ID</span>
                  <strong>{selectedReporter.reporterCode}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Date Joined</span>
                  <strong>{formatDate(selectedReporter.joined)}</strong>
                </div>
              </div>

              <div className="reporter-profile-news">
                <h3>News Performance</h3>

                <div className="profile-news-grid">
                  <div>
                    <span>Total News</span>
                    <strong>{selectedReporter.total}</strong>
                  </div>

                  <div>
                    <span>Published</span>
                    <strong>{selectedReporter.published}</strong>
                  </div>

                  <div>
                    <span>Approved</span>
                    <strong>{selectedReporter.approved}</strong>
                  </div>

                  <div>
                    <span>Pending</span>
                    <strong>{selectedReporter.pending}</strong>
                  </div>

                  <div>
                    <span>Rejected</span>
                    <strong>{selectedReporter.rejected}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="reporter-profile-footer">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD REPORTER MODAL */}

      {showModal && (
        <div
          className="reporter-modal-overlay"
          onClick={() => {
            if (!saving) setShowModal(false);
          }}
        >
          <div
            className="reporter-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reporter-modal-heading">
              <h2>Add New Reporter</h2>

              <button
                type="button"
                disabled={saving}
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={addReporter}>
              <label>
                Reporter Name <span className="required-star">*</span>
              </label>
              <input
                required
                maxLength={100}
                value={newReporter.name}
                onChange={(e) =>
                  setNewReporter({
                    ...newReporter,
                    name: e.target.value,
                  })
                }
                placeholder="Enter reporter name"
              />

              <label>
                Email Address <span className="required-star">*</span>
              </label>
              <input
                required
                type="email"
                value={newReporter.email}
                onChange={(e) =>
                  setNewReporter({
                    ...newReporter,
                    email: e.target.value,
                  })
                }
                placeholder="Enter email address"
              />

              <label>
                Contact Number <span className="required-star">*</span>
              </label>
              <input
                required
                type="tel"
                maxLength={10}
                pattern="[0-9]{10}"
                value={newReporter.phone}
                onChange={(e) =>
                  setNewReporter({
                    ...newReporter,
                    phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                placeholder="Enter 10-digit contact number"
              />

              <label>
                Password <span className="required-star">*</span>
              </label>

              <div className="reporter-password-input-wrap">
                <input
                  required
                  type={showReporterPassword ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={8}
                  value={newReporter.password}
                  onChange={(e) => {
                    setNewReporter({
                      ...newReporter,
                      password: e.target.value.slice(0, 8),
                    });
                    setError("");
                  }}
                  placeholder="Enter exactly 8 characters"
                />

                <button
                  type="button"
                  className="reporter-password-toggle"
                  onClick={() =>
                    setShowReporterPassword((prev) => !prev)
                  }
                  aria-label={
                    showReporterPassword ? "Hide password" : "Show password"
                  }
                >
                  {showReporterPassword ? "Hide" : "Show"}
                </button>
              </div>

              <div className="reporter-password-rules">
                <p className="password-rules-heading">
                  Password must contain:
                </p>

                {passwordRules.map((rule, index) => (
                  <div
                    key={index}
                    className={`password-rule ${
                      rule.test ? "rule-valid" : "rule-invalid"
                    }`}
                  >
                    <span className="password-rule-icon">
                      {rule.test ? "✓" : "✕"}
                    </span>
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>

              <label>
                Date Joined <span className="required-star">*</span>
              </label>
              <input
                required
                type="date"
                value={newReporter.joined}
                onChange={(e) =>
                  setNewReporter({
                    ...newReporter,
                    joined: e.target.value,
                  })
                }
              />

              <div className="reporter-modal-actions">
                <button
                  type="button"
                  className="cancel-reporter-btn"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-reporter-btn"
                  disabled={saving || !isReporterFormValid}
                >
                  {saving ? "Adding..." : "Add Reporter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reporters;
