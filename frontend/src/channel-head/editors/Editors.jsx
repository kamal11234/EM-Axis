import React, { useEffect, useMemo, useState } from "react";
import "./Editors.css";

const API_URL = "http://localhost:5000";

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function Editors() {
  const [editors, setEditors] = useState([]);
  const [summary, setSummary] = useState({
    totalEditors: 0,
    activeEditors: 0,
    inactiveEditors: 0,
    totalReviewed: 0,
    totalApproved: 0,
    totalRejected: 0,
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [dateJoined, setDateJoined] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    mobile: "",
    password: "",
    joining_date: new Date().toISOString().slice(0, 10),
  });

  const itemsPerPage = 8;

  // =====================================
  // FETCH EDITORS
  // =====================================
  const fetchEditors = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/api/channel-head/editors`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to fetch editors.");
      }

      setEditors(data.editors || []);
      setSummary(
        data.summary || {
          totalEditors: 0,
          activeEditors: 0,
          inactiveEditors: 0,
          totalReviewed: 0,
          totalApproved: 0,
          totalRejected: 0,
        }
      );
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEditors();
  }, []);

  // =====================================
  // SEARCH, FILTER AND SORT
  // =====================================
  const filteredEditors = useMemo(() => {
    let result = [...editors];

    const searchValue = search.trim().toLowerCase();

    if (searchValue) {
      result = result.filter((editor) => {
        return (
          String(editor.name || "").toLowerCase().includes(searchValue) ||
          String(editor.email || "").toLowerCase().includes(searchValue) ||
          String(editor.editorCode || "").toLowerCase().includes(searchValue) ||
          String(editor.mobile || "").includes(searchValue)
        );
      });
    }

    if (status !== "All") {
      result = result.filter(
        (editor) =>
          String(editor.status || "").toLowerCase() ===
          status.toLowerCase()
      );
    }

    if (dateJoined) {
      result = result.filter((editor) => {
        if (!editor.joining_date) return false;

        return (
          new Date(editor.joining_date).toISOString().slice(0, 10) ===
          dateJoined
        );
      });
    }

    if (sortBy === "newest") {
      result.sort((a, b) => Number(b.id) - Number(a.id));
    } else if (sortBy === "oldest") {
      result.sort((a, b) => Number(a.id) - Number(b.id));
    } else if (sortBy === "name-asc") {
      result.sort((a, b) =>
        String(a.name).localeCompare(String(b.name))
      );
    } else if (sortBy === "name-desc") {
      result.sort((a, b) =>
        String(b.name).localeCompare(String(a.name))
      );
    } else if (sortBy === "most-reviewed") {
      result.sort(
        (a, b) =>
          Number(b.total_reviewed) - Number(a.total_reviewed)
      );
    }

    return result;
  }, [editors, search, status, dateJoined, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, status, dateJoined, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEditors.length / itemsPerPage)
  );

  const paginatedEditors = filteredEditors.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // =====================================
  // FORM INPUT HANDLER
  // =====================================
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // =====================================
  // ADD EDITOR
  // =====================================
  const handleAddEditor = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/api/channel-head/editors`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to add editor.");
      }

      setSuccess("Editor added successfully.");
      setShowAddModal(false);

      setFormData({
        full_name: "",
        email: "",
        mobile: "",
        password: "",
        joining_date: new Date().toISOString().slice(0, 10),
      });

      await fetchEditors();
    } catch (err) {
      setError(err.message || "Unable to add editor.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // ACTIVATE / DEACTIVATE EDITOR
  // =====================================
  const handleStatusChange = async (editor) => {
    const currentStatus = String(editor.status || "").toLowerCase();
    const newStatus =
      currentStatus === "active" ? "Inactive" : "Active";

    const confirmed = window.confirm(
      `Are you sure you want to ${newStatus.toLowerCase()} ${editor.name}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(editor.id);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/api/channel-head/editors/${editor.id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update status.");
      }

      setSuccess(data.message || "Editor status updated.");
      await fetchEditors();
    } catch (err) {
      setError(err.message || "Unable to update editor status.");
    } finally {
      setUpdatingId(null);
    }
  };

  // =====================================
  // RESET FILTERS
  // =====================================
  const resetFilters = () => {
    setSearch("");
    setStatus("All");
    setDateJoined("");
    setSortBy("newest");
    setCurrentPage(1);
  };

  return (
    <div className="ch-editors">
      {/* PAGE HEADER */}
      <div className="ch-editors-header">
        <div>
          <h1>Editors Management</h1>
          <p>Manage your editorial team and monitor performance.</p>
        </div>

        <button
          className="ch-add-editor-btn"
          onClick={() => {
            setError("");
            setSuccess("");
            setShowAddModal(true);
          }}
        >
          <span>+</span> Add Editor
        </button>
      </div>

      {/* ALERTS */}
      {error && (
        <div className="ch-editor-alert error">
          <span>{error}</span>
          <button onClick={() => setError("")}>×</button>
        </div>
      )}

      {success && (
        <div className="ch-editor-alert success">
          <span>{success}</span>
          <button onClick={() => setSuccess("")}>×</button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="ch-editor-stats">
        <div className="ch-editor-stat-card">
          <div className="ch-editor-stat-icon blue">♙</div>
          <div>
            <p>Total Editors</p>
            <h2>{summary.totalEditors}</h2>
          </div>
        </div>

        <div className="ch-editor-stat-card">
          <div className="ch-editor-stat-icon green">✓</div>
          <div>
            <p>Active Editors</p>
            <h2>{summary.activeEditors}</h2>
          </div>
        </div>

        <div className="ch-editor-stat-card">
          <div className="ch-editor-stat-icon orange">◷</div>
          <div>
            <p>Total News Reviewed</p>
            <h2>{summary.totalReviewed}</h2>
          </div>
        </div>

        <div className="ch-editor-stat-card">
          <div className="ch-editor-stat-icon purple">★</div>
          <div>
            <p>Approved News</p>
            <h2>{summary.totalApproved}</h2>
          </div>
        </div>
      </div>

      {/* EDITOR LIST */}
      <div className="ch-editor-list-card">
        <div className="ch-editor-list-heading">
          <div>
            <h2>All Editors</h2>
            <p>View and manage registered editors</p>
          </div>

          <span className="ch-editor-count">
            {filteredEditors.length} Editors
          </span>
        </div>

        {/* FILTERS */}
        <div className="ch-editor-filters">
          <div className="ch-editor-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search name, email, editor ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <input
            type="date"
            value={dateJoined}
            onChange={(e) => setDateJoined(e.target.value)}
            title="Filter by joining date"
          />

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name-asc">Name A-Z</option>
            <option value="name-desc">Name Z-A</option>
            <option value="most-reviewed">Most Reviewed</option>
          </select>

          <button
            className="ch-reset-filter-btn"
            onClick={resetFilters}
          >
            Reset
          </button>
        </div>

        {/* TABLE */}
        <div className="ch-editor-table-wrapper">
          <table className="ch-editor-table">
            <thead>
              <tr>
                <th>EDITOR</th>
                <th>CONTACT</th>
                <th>JOINING DATE</th>
                <th>NEWS REVIEWED</th>
                <th>APPROVED</th>
                <th>REJECTED</th>
                <th>AVG. REVIEW TIME</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="ch-editor-empty">
                    Loading editors...
                  </td>
                </tr>
              ) : paginatedEditors.length === 0 ? (
                <tr>
                  <td colSpan="9" className="ch-editor-empty">
                    No editors found.
                  </td>
                </tr>
              ) : (
                paginatedEditors.map((editor) => (
                  <tr key={editor.id}>
                    <td>
                      <div className="ch-editor-person">
                        <div className="ch-editor-avatar">
                          {String(editor.name || "E")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <strong>{editor.name}</strong>
                          <span>{editor.editorCode}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="ch-editor-contact">
                        <span>{editor.email}</span>
                        <small>{editor.mobile || "—"}</small>
                      </div>
                    </td>

                    <td>{formatDate(editor.joining_date)}</td>

                    <td>
                      <strong>{editor.total_reviewed}</strong>
                    </td>

                    <td>
                      <span className="ch-editor-number approved">
                        {editor.approved}
                      </span>
                    </td>

                    <td>
                      <span className="ch-editor-number rejected">
                        {editor.rejected}
                      </span>
                    </td>

                    <td>{editor.avg_review_time || "N/A"}</td>

                    <td>
                      <span
                        className={`ch-editor-status ${
                          String(editor.status).toLowerCase() === "active"
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {editor.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className={`ch-editor-action ${
                          String(editor.status).toLowerCase() === "active"
                            ? "deactivate"
                            : "activate"
                        }`}
                        disabled={updatingId === editor.id}
                        onClick={() => handleStatusChange(editor)}
                      >
                        {updatingId === editor.id
                          ? "Updating..."
                          : String(editor.status).toLowerCase() === "active"
                          ? "Deactivate"
                          : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {!loading && filteredEditors.length > 0 && (
          <div className="ch-editor-pagination">
            <span>
              Showing{" "}
              {(currentPage - 1) * itemsPerPage + 1}–
              {Math.min(
                currentPage * itemsPerPage,
                filteredEditors.length
              )}{" "}
              of {filteredEditors.length} editors
            </span>

            <div>
              <button
                disabled={currentPage === 1}
                onClick={() =>
                  setCurrentPage((page) => Math.max(1, page - 1))
                }
              >
                Previous
              </button>

              <span className="ch-editor-page-number">
                {currentPage} / {totalPages}
              </span>

              <button
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((page) =>
                    Math.min(totalPages, page + 1)
                  )
                }
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ADD EDITOR MODAL */}
      {showAddModal && (
        <div
          className="ch-editor-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setShowAddModal(false);
            }
          }}
        >
          <div className="ch-editor-modal">
            <div className="ch-editor-modal-header">
              <div>
                <h2>Add New Editor</h2>
                <p>Enter the details to create an editor account.</p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddEditor}>
              <div className="ch-editor-form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="full_name"
                  placeholder="Enter full name"
                  value={formData.full_name}
                  onChange={handleInputChange}
                  maxLength="100"
                  required
                />
              </div>

              <div className="ch-editor-form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  placeholder="Enter email address"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="ch-editor-form-group">
                <label>Mobile Number *</label>
                <input
                  type="tel"
                  name="mobile"
                  placeholder="10-digit mobile number"
                  value={formData.mobile}
                  onChange={handleInputChange}
                  pattern="[0-9]{10}"
                  maxLength="10"
                  required
                />
              </div>

              <div className="ch-editor-form-group">
                <label>Password *</label>
                <input
                  type="password"
                  name="password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={handleInputChange}
                  minLength="8"
                  required
                />
                <small>
                  Use uppercase, lowercase, number and special character.
                </small>
              </div>

              <div className="ch-editor-form-group">
                <label>Joining Date *</label>
                <input
                  type="date"
                  name="joining_date"
                  value={formData.joining_date}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="ch-editor-modal-actions">
                <button
                  type="button"
                  className="ch-editor-cancel-btn"
                  onClick={() => setShowAddModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ch-editor-save-btn"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Add Editor"}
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