
import React, { useEffect, useMemo, useState } from "react";
import "./Editors.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

function Editors() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [dateJoined, setDateJoined] = useState("");
  const [sortBy, setSortBy] = useState("Newest First");
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeMenu, setActiveMenu] = useState(null);

  const [editors, setEditors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedEditor, setSelectedEditor] = useState(null);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const emptyEditor = {
    name: "",
    email: "",
    phone: "",
    password: "",
    joined: "",
  };

  const [newEditor, setNewEditor] = useState(emptyEditor);

  // =====================================
  // AUTH TOKEN
  // =====================================

  const getAuthHeaders = (includeContentType = false) => {
    const storedUser = JSON.parse(
      sessionStorage.getItem("emAxisUser") || "{}"
    );

    if (!storedUser.token) {
      throw new Error("Session expired. Please login again.");
    }

    return {
      ...(includeContentType && {
        "Content-Type": "application/json",
      }),
      Authorization: `Bearer ${storedUser.token}`,
    };
  };

  // =====================================
  // PASSWORD VALIDATION
  // =====================================

  const passwordRules = [
    {
      label: "Exactly 8 characters",
      test: newEditor.password.length === 8,
    },
    {
      label: "At least one uppercase letter (A-Z)",
      test: /[A-Z]/.test(newEditor.password),
    },
    {
      label: "At least one lowercase letter (a-z)",
      test: /[a-z]/.test(newEditor.password),
    },
    {
      label: "At least one number (0-9)",
      test: /[0-9]/.test(newEditor.password),
    },
    {
      label: "At least one special character (@#$%&!*)",
      test: /[^A-Za-z0-9]/.test(newEditor.password),
    },
  ];

  const isPasswordValid = passwordRules.every(
    (rule) => rule.test
  );

  const isEditorFormValid =
    newEditor.name.trim().length > 0 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEditor.email.trim()) &&
    /^\d{10}$/.test(newEditor.phone.trim()) &&
    isPasswordValid &&
    newEditor.joined.trim().length > 0;

  // =====================================
  // FETCH EDITORS
  // =====================================

  const fetchEditors = async () => {
    try {
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/editors`,
        {
          method: "GET",
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to fetch editors."
        );
      }

      const formattedEditors = (data.editors || []).map(
        (item) => ({
          id: item.id,
          editorCode:
            item.editorCode ||
            `EDT-${String(item.id).padStart(3, "0")}`,
          name: item.name || item.full_name || "",
          email: item.email || "",
          phone: item.mobile || "",
          totalReviewed: Number(item.total_reviewed) || 0,
          approved: Number(item.approved) || 0,
          rejected: Number(item.rejected) || 0,
          published: Number(item.published) || 0,
          avgReviewTime: item.avg_review_time || "N/A",
          status:
            String(item.status || "Active").toLowerCase() ===
            "inactive"
              ? "Inactive"
              : "Active",
          joined: item.joining_date
            ? String(item.joining_date).slice(0, 10)
            : "",
        })
      );

      setEditors(formattedEditors);
    } catch (err) {
      setError(err.message || "Unable to load editors.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEditors();
  }, []);

  // =====================================
  // AUTO HIDE SUCCESS POPUP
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

  const filteredEditors = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    const result = editors.filter((editor) => {
      const searchMatch =
        editor.name.toLowerCase().includes(searchText) ||
        editor.email.toLowerCase().includes(searchText) ||
        editor.editorCode.toLowerCase().includes(searchText);

      const statusMatch =
        status === "All" || editor.status === status;

      const dateMatch =
        !dateJoined || editor.joined === dateJoined;

      return searchMatch && statusMatch && dateMatch;
    });

    result.sort((a, b) => {
      if (sortBy === "Newest First") {
        return (
          new Date(b.joined || 0) -
          new Date(a.joined || 0)
        );
      }

      if (sortBy === "Oldest First") {
        return (
          new Date(a.joined || 0) -
          new Date(b.joined || 0)
        );
      }

      if (sortBy === "Name A-Z") {
        return a.name.localeCompare(b.name);
      }

      if (sortBy === "Most Reviewed") {
        return b.totalReviewed - a.totalReviewed;
      }

      return 0;
    });

    return result;
  }, [editors, search, status, dateJoined, sortBy]);

  // =====================================
  // PAGINATION
  // =====================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEditors.length / rowsPerPage)
  );

  const startIndex = (currentPage - 1) * rowsPerPage;

  const visibleEditors = filteredEditors.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  // =====================================
  // DATABASE STATISTICS
  // =====================================

  const totalEditors = editors.length;

  const activeCount = editors.filter(
    (editor) => editor.status === "Active"
  ).length;

  const inactiveCount = editors.filter(
    (editor) => editor.status === "Inactive"
  ).length;

  const totalReviewed = editors.reduce(
    (sum, editor) => sum + editor.totalReviewed,
    0
  );

  const totalApproved = editors.reduce(
    (sum, editor) => sum + editor.approved,
    0
  );

  const totalRejected = editors.reduce(
    (sum, editor) => sum + editor.rejected,
    0
  );

  const averageReviewed =
    totalEditors > 0
      ? (totalReviewed / totalEditors).toFixed(1)
      : "0";

  const mostActiveEditor = [...editors].sort(
    (a, b) => b.totalReviewed - a.totalReviewed
  )[0];

  // =====================================
  // RESET FILTERS
  // =====================================

  const resetFilters = () => {
    setSearch("");
    setStatus("All");
    setDateJoined("");
    setSortBy("Newest First");
    setCurrentPage(1);
    setActiveMenu(null);
  };

  // =====================================
  // ADD EDITOR
  // =====================================

  const addEditor = async (e) => {
    e.preventDefault();

    if (
      !newEditor.name.trim() ||
      !newEditor.email.trim() ||
      !newEditor.phone.trim() ||
      !newEditor.password.trim() ||
      !newEditor.joined
    ) {
      setError("Please fill in all fields. No field can be empty.");
      return;
    }

    if (!isPasswordValid) {
      setError(
        "Password must contain exactly 8 characters, including uppercase, lowercase, number and special character."
      );
      return;
    }

    if (!/^\d{10}$/.test(newEditor.phone.trim())) {
      setError("Please enter a valid 10-digit contact number.");
      return;
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        newEditor.email.trim()
      )
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccessMessage("");

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/editors`,
        {
          method: "POST",
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            full_name: newEditor.name.trim(),
            email: newEditor.email.trim(),
            mobile: newEditor.phone.trim(),
            password: newEditor.password,
            joining_date: newEditor.joined,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to add editor."
        );
      }

      setShowModal(false);
      setNewEditor({ ...emptyEditor });
      setShowPassword(false);
      setCurrentPage(1);

      await fetchEditors();

      setError("");
      setSuccessMessage(
        "New editor account added successfully!"
      );
    } catch (err) {
      setError(err.message || "Unable to add editor.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // ACTIVATE / DEACTIVATE EDITOR
  // =====================================

  const toggleEditorStatus = async (editor) => {
    const nextStatus =
      editor.status === "Active" ? "Inactive" : "Active";

    try {
      setUpdatingId(editor.id);
      setActiveMenu(null);
      setError("");
      setSuccessMessage("");

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/editors/${editor.id}/status`,
        {
          method: "PATCH",
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            status: nextStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to update editor status."
        );
      }

      await fetchEditors();

      setSuccessMessage(
        `Editor ${nextStatus.toLowerCase()} successfully.`
      );
    } catch (err) {
      setError(err.message || "Unable to update editor status.");
    } finally {
      setUpdatingId(null);
    }
  };

  // =====================================
  // DELETE EDITOR
  // =====================================

  const deleteEditor = async (editor) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete editor "${editor.name}" (${editor.editorCode})?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(editor.id);
      setActiveMenu(null);
      setError("");
      setSuccessMessage("");

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/editors/${editor.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to delete editor."
        );
      }

      setCurrentPage(1);
      await fetchEditors();

      setSuccessMessage("Editor deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete editor.");
    } finally {
      setDeletingId(null);
    }
  };

  // =====================================
  // VIEW EDITOR PROFILE
  // =====================================

  const viewEditorProfile = (editor) => {
    setSelectedEditor(editor);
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
  // OPEN ADD EDITOR MODAL
  // =====================================

  const openAddEditorModal = () => {
    setNewEditor({ ...emptyEditor });
    setShowPassword(false);
    setError("");
    setSuccessMessage("");
    setShowModal(true);
  };

  // =====================================
  // CLOSE ADD EDITOR MODAL
  // =====================================

  const closeAddEditorModal = () => {
    if (saving) return;

    setShowModal(false);
    setShowPassword(false);
  };

  return (
    <div className="ch-reporters ch-editors">

      {/* PAGE HEADER */}

      <div className="reporters-page-heading">
        <div>
          <h1>Editors Management</h1>
          <p>Manage and monitor all registered editors.</p>
        </div>

        <button
          type="button"
          className="add-reporter-btn"
          onClick={openAddEditorModal}
        >
          <span>＋</span> Add New Editor
        </button>
      </div>

      {/* ERROR MESSAGE */}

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
            <p>Total Editors</p>
            <h2>{loading ? "..." : totalEditors}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon green-icon">✓</div>
          <div>
            <p>Active Editors</p>
            <h2>{loading ? "..." : activeCount}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon red-icon">×</div>
          <div>
            <p>Inactive Editors</p>
            <h2>{loading ? "..." : inactiveCount}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon purple-icon">▤</div>
          <div>
            <p>Total News Reviewed</p>
            <h2>{loading ? "..." : totalReviewed}</h2>
          </div>
        </div>

      </section>

      {/* FILTER PANEL */}

      <section className="reporters-filter-panel">

        <div className="reporter-search-box">
          <span>⌕</span>
          <input
            type="text"
            placeholder="Search editors by name, email or ID..."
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
                type="button"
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
          <label>Date Joined</label>

          <input
            type="date"
            value={dateJoined}
            onChange={(e) => {
              setDateJoined(e.target.value);
              setCurrentPage(1);
            }}
          />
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
            <option>Most Reviewed</option>
          </select>
        </div>

        <button
          type="button"
          className="reset-filter-btn"
          onClick={resetFilters}
        >
          ⟳ <span>Reset Filters</span>
        </button>

      </section>

      {/* EDITORS TABLE */}

      <section className="reporters-table-panel">

        <div className="reporters-table-scroll">
          <table className="reporters-table">

            <thead>
              <tr>
                <th>Profile</th>
                <th>Editor Name</th>
                <th>Editor ID</th>
                <th>Email Address</th>
                <th>Contact Number</th>
                <th>News Reviewed</th>
                <th>Approved News</th>
                <th>Rejected News</th>
                <th>Status</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="11" className="no-reporters">
                    Loading editors...
                  </td>
                </tr>
              ) : visibleEditors.length > 0 ? (
                visibleEditors.map((editor) => (
                  <tr key={editor.id}>

                    <td>
                      <div className="reporter-avatar">
                        {editor.name
                          ? editor.name.charAt(0).toUpperCase()
                          : "E"}
                      </div>
                    </td>

                    <td className="reporter-name">
                      {editor.name}
                    </td>

                    <td>{editor.editorCode}</td>

                    <td>{editor.email}</td>

                    <td>{editor.phone || "—"}</td>

                    <td>{editor.totalReviewed}</td>

                    <td>{editor.approved}</td>

                    <td>{editor.rejected}</td>

                    <td>
                      <span
                        className={`reporter-status-badge ${
                          editor.status === "Active"
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        <i></i>
                        {editor.status}
                      </span>
                    </td>

                    <td>{formatDate(editor.joined)}</td>

                    <td className="reporter-action-cell">

                      <button
                        type="button"
                        className="reporter-action-btn"
                        disabled={
                          updatingId === editor.id ||
                          deletingId === editor.id
                        }
                        onClick={() =>
                          setActiveMenu(
                            activeMenu === editor.id
                              ? null
                              : editor.id
                          )
                        }
                      >
                        {updatingId === editor.id ||
                        deletingId === editor.id
                          ? "..."
                          : "⋮"}
                      </button>

                      {activeMenu === editor.id && (
                        <div className="reporter-action-menu">

                          <button
                            type="button"
                            className="action-view-btn"
                            onClick={() =>
                              viewEditorProfile(editor)
                            }
                          >
                            <span className="action-menu-icon">👤</span>
                            <span>View Profile</span>
                          </button>

                          <button
                            type="button"
                            className="action-status-btn"
                            onClick={() =>
                              toggleEditorStatus(editor)
                            }
                          >
                            <span className="action-menu-icon">⏸</span>
                            <span>
                              {editor.status === "Active"
                                ? "Deactivate Acc"
                                : "Activate Acc"}
                            </span>
                          </button>

                          <button
                            type="button"
                            className="action-delete-btn"
                            onClick={() => deleteEditor(editor)}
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
                  <td colSpan="11" className="no-reporters">
                    No editors found.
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
            {filteredEditors.length === 0 ? 0 : startIndex + 1}–
            {Math.min(
              startIndex + rowsPerPage,
              filteredEditors.length
            )}{" "}
            of {filteredEditors.length} Editors
          </p>

          <div className="pagination-buttons">

            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() =>
                setCurrentPage((prev) => prev - 1)
              }
            >
              ‹ <span>Previous</span>
            </button>

            {Array.from(
              { length: totalPages },
              (_, i) => i + 1
            ).map((page) => (
              <button
                type="button"
                key={page}
                className={
                  currentPage === page ? "current-page" : ""
                }
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() =>
                setCurrentPage((prev) => prev + 1)
              }
            >
              <span>Next</span> ›
            </button>

          </div>
        </div>

      </section>

      {/* EDITOR PERFORMANCE SUMMARY */}

      <section className="editor-performance-section">

        <div className="editor-performance-heading">
          <div>
            <h2>Editor Performance Overview</h2>
            <p>Overall performance of the editorial team.</p>
          </div>
        </div>

        <div className="editor-performance-grid">

          <div className="editor-performance-card">
            <div className="editor-performance-icon">🏆</div>
            <div>
              <p>Most Active Editor</p>
              <h3>
                {loading
                  ? "..."
                  : mostActiveEditor
                    ? mostActiveEditor.name
                    : "—"}
              </h3>
              <span>
                {mostActiveEditor
                  ? `${mostActiveEditor.totalReviewed} news reviewed`
                  : "No editor data"}
              </span>
            </div>
          </div>

          <div className="editor-performance-card">
            <div className="editor-performance-icon">✓</div>
            <div>
              <p>Total Approved News</p>
              <h3>{loading ? "..." : totalApproved}</h3>
              <span>Across all editors</span>
            </div>
          </div>

          <div className="editor-performance-card">
            <div className="editor-performance-icon">✕</div>
            <div>
              <p>Total Rejected News</p>
              <h3>{loading ? "..." : totalRejected}</h3>
              <span>Across all editors</span>
            </div>
          </div>

          <div className="editor-performance-card">
            <div className="editor-performance-icon">▤</div>
            <div>
              <p>Average News Reviewed</p>
              <h3>{loading ? "..." : averageReviewed}</h3>
              <span>Per editor</span>
            </div>
          </div>

        </div>
      </section>

      {/* VIEW EDITOR PROFILE MODAL */}

      {showProfileModal && selectedEditor && (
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
                <h2>Editor Profile</h2>
                <p>Complete editor account information</p>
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
                  {selectedEditor.name
                    ? selectedEditor.name.charAt(0).toUpperCase()
                    : "E"}
                </div>

                <div>
                  <h3>{selectedEditor.name}</h3>
                  <p>{selectedEditor.editorCode}</p>

                  <span
                    className={`reporter-status-badge ${
                      selectedEditor.status === "Active"
                        ? "active"
                        : "inactive"
                    }`}
                  >
                    <i></i>
                    {selectedEditor.status}
                  </span>
                </div>
              </div>

              <div className="reporter-profile-details">

                <div className="profile-detail-item">
                  <span>Email Address</span>
                  <strong>{selectedEditor.email || "—"}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Contact Number</span>
                  <strong>{selectedEditor.phone || "—"}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Editor ID</span>
                  <strong>{selectedEditor.editorCode}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Date Joined</span>
                  <strong>{formatDate(selectedEditor.joined)}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Average Review Time</span>
                  <strong>{selectedEditor.avgReviewTime}</strong>
                </div>

              </div>

              <div className="reporter-profile-news">
                <h3>News Performance</h3>

                <div className="profile-news-grid">

                  <div>
                    <span>Total Reviewed</span>
                    <strong>{selectedEditor.totalReviewed}</strong>
                  </div>

                  <div>
                    <span>Approved</span>
                    <strong>{selectedEditor.approved}</strong>
                  </div>

                  <div>
                    <span>Rejected</span>
                    <strong>{selectedEditor.rejected}</strong>
                  </div>

                  <div>
                    <span>Published</span>
                    <strong>{selectedEditor.published}</strong>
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

      {/* ADD EDITOR MODAL */}

      {showModal && (
        <div
          className="reporter-modal-overlay"
          onClick={closeAddEditorModal}
        >
          <div
            className="reporter-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="reporter-modal-heading">
              <h2>Add New Editor</h2>

              <button
                type="button"
                disabled={saving}
                onClick={closeAddEditorModal}
              >
                ×
              </button>
            </div>

            <form onSubmit={addEditor}>

              <label>Editor Name</label>
              <input
                required
                maxLength={100}
                value={newEditor.name}
                onChange={(e) =>
                  setNewEditor({
                    ...newEditor,
                    name: e.target.value,
                  })
                }
                placeholder="Enter editor name"
              />

              <label>Email Address</label>
              <input
                required
                type="email"
                value={newEditor.email}
                onChange={(e) =>
                  setNewEditor({
                    ...newEditor,
                    email: e.target.value,
                  })
                }
                placeholder="Enter email address"
              />

              <label>Contact Number</label>
              <input
                required
                type="tel"
                maxLength={10}
                pattern="[0-9]{10}"
                value={newEditor.phone}
                onChange={(e) =>
                  setNewEditor({
                    ...newEditor,
                    phone: e.target.value.replace(/\D/g, ""),
                  })
                }
                placeholder="Enter 10-digit contact number"
              />

              <label>Password</label>

              <div className="reporter-password-input-wrap">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={8}
                  value={newEditor.password}
                  onChange={(e) => {
                    setNewEditor({
                      ...newEditor,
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
                    setShowPassword((prev) => !prev)
                  }
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  {showPassword ? "Hide" : "Show"}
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
                value={newEditor.joined}
                onChange={(e) =>
                  setNewEditor({
                    ...newEditor,
                    joined: e.target.value,
                  })
                }
              />

              <div className="reporter-modal-actions">

                <button
                  type="button"
                  className="cancel-reporter-btn"
                  disabled={saving}
                  onClick={closeAddEditorModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-reporter-btn"
                  disabled={saving || !isEditorFormValid}
                >
                  {saving ? "Adding..." : "Add Editor"}
                </button>

              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default Editors;
