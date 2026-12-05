
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Reporters.css";

function Reporters() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [dateJoined, setDateJoined] = useState("");
  const [sortBy, setSortBy] = useState("Newest First");
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeMenu, setActiveMenu] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const [reporters, setReporters] = useState([
    {
      id: "RPT-001",
      name: "Tanavi Vanjare",
      email: "tanavi.vanjare@ybit.in",
      phone: "+91 98765 43210",
      total: 32,
      published: 28,
      status: "Active",
      joined: "2025-01-15",
      avatar: "👩🏻"
    },
    {
      id: "RPT-002",
      name: "Rutuja More",
      email: "rutuja.more@ybit.in",
      phone: "+91 87654 32109",
      total: 28,
      published: 24,
      status: "Active",
      joined: "2025-01-20",
      avatar: "👩🏻"
    },
    {
      id: "RPT-003",
      name: "Snehal Pawar",
      email: "snehal.pawar@ybit.in",
      phone: "+91 91234 56789",
      total: 25,
      published: 20,
      status: "Active",
      joined: "2025-01-25",
      avatar: "👩🏻"
    },
    {
      id: "RPT-004",
      name: "Vaishnavi Desai",
      email: "vaishnavi.desai@ybit.in",
      phone: "+91 99887 76655",
      total: 20,
      published: 16,
      status: "Inactive",
      joined: "2024-12-30",
      avatar: "👩🏻"
    },
    {
      id: "RPT-005",
      name: "Karan Naik",
      email: "karan.naik@ybit.in",
      phone: "+91 90011 22334",
      total: 18,
      published: 15,
      status: "Active",
      joined: "2024-12-10",
      avatar: "👨🏻"
    },
    {
      id: "RPT-006",
      name: "Neha Patil",
      email: "neha.patil@ybit.in",
      phone: "+91 98765 12345",
      total: 48,
      published: 32,
      status: "Active",
      joined: "2025-02-05",
      avatar: "👩🏻"
    },
    {
      id: "RPT-007",
      name: "Pooja Sawant",
      email: "pooja.sawant@ybit.in",
      phone: "+91 98765 54321",
      total: 15,
      published: 10,
      status: "Inactive",
      joined: "2025-02-12",
      avatar: "👩🏻"
    }
  ]);

  const [newReporter, setNewReporter] = useState({
    name: "",
    email: "",
    phone: "",
    joined: ""
  });

  const filteredReporters = useMemo(() => {
    let result = reporters.filter((reporter) => {
      const searchMatch =
        reporter.name.toLowerCase().includes(search.toLowerCase()) ||
        reporter.email.toLowerCase().includes(search.toLowerCase()) ||
        reporter.id.toLowerCase().includes(search.toLowerCase());

      const statusMatch =
        status === "All" || reporter.status === status;

      const dateMatch =
        !dateJoined || reporter.joined === dateJoined;

      return searchMatch && statusMatch && dateMatch;
    });

    result.sort((a, b) => {
      if (sortBy === "Newest First") {
        return new Date(b.joined) - new Date(a.joined);
      }
      if (sortBy === "Oldest First") {
        return new Date(a.joined) - new Date(b.joined);
      }
      if (sortBy === "Name A-Z") {
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });

    return result;
  }, [reporters, search, status, dateJoined, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReporters.length / rowsPerPage)
  );

  const startIndex = (currentPage - 1) * rowsPerPage;
  const visibleReporters = filteredReporters.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  const activeCount = reporters.filter(
    (reporter) => reporter.status === "Active"
  ).length;

  const inactiveCount = reporters.filter(
    (reporter) => reporter.status === "Inactive"
  ).length;

  const resetFilters = () => {
    setSearch("");
    setStatus("All");
    setDateJoined("");
    setSortBy("Newest First");
    setCurrentPage(1);
  };

  const addReporter = (e) => {
    e.preventDefault();

    const nextNumber = reporters.length + 1;

    const reporter = {
      id: `RPT-${String(nextNumber).padStart(3, "0")}`,
      name: newReporter.name,
      email: newReporter.email,
      phone: newReporter.phone,
      total: 0,
      published: 0,
      status: "Active",
      joined: newReporter.joined || new Date().toISOString().slice(0, 10),
      avatar: "👤"
    };

    setReporters((prev) => [...prev, reporter]);
    setNewReporter({ name: "", email: "", phone: "", joined: "" });
    setShowModal(false);
    setCurrentPage(1);
  };

  const formatDate = (date) => {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  const toggleReporterStatus = (id) => {
    setReporters((prev) =>
      prev.map((reporter) =>
        reporter.id === id
          ? {
              ...reporter,
              status: reporter.status === "Active" ? "Inactive" : "Active"
            }
          : reporter
      )
    );
    setActiveMenu(null);
  };

  return (
    <div className="ch-reporters">

      {/* Page Header */}
      
      <div className="reporters-page-heading">
        <div>
          <h1>Reporters Management</h1>
          <p>Manage and monitor all registered reporters.</p>
        </div>

        <button
          className="add-reporter-btn"
          onClick={() => setShowModal(true)}
        >
          <span>＋</span> Add New Reporter
        </button>
      </div>

      {/* Statistics */}
      <section className="reporters-stats">
        <div className="reporter-stat-card">
          <div className="reporter-stat-icon blue-icon">👥</div>
          <div>
            <p>Total Reporters</p>
            <h2>{reporters.length + 17}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon green-icon">✓</div>
          <div>
            <p>Active Reporters</p>
            <h2>{activeCount + 15}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon red-icon">×</div>
          <div>
            <p>Inactive Reporters</p>
            <h2>{inactiveCount + 2}</h2>
          </div>
        </div>

        <div className="reporter-stat-card">
          <div className="reporter-stat-icon purple-icon">▤</div>
          <div>
            <p>Total News Submitted</p>
            <h2>152</h2>
          </div>
        </div>
      </section>

      {/* Filters */}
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

      {/* Reporters Table */}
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
              {visibleReporters.map((reporter) => (
                <tr key={reporter.id}>
                  <td>
                    <div className="reporter-avatar">
                      {reporter.avatar}
                    </div>
                  </td>
                  <td className="reporter-name">{reporter.name}</td>
                  <td>{reporter.id}</td>
                  <td>{reporter.email}</td>
                  <td>{reporter.phone}</td>
                  <td>{reporter.total}</td>
                  <td>{reporter.published}</td>
                  <td>
                    <span
                      className={`reporter-status-badge ${
                        reporter.status === "Active" ? "active" : "inactive"
                      }`}
                    >
                      <i></i>
                      {reporter.status}
                    </span>
                  </td>
                  <td>{formatDate(reporter.joined)}</td>
                  <td className="reporter-action-cell">
                    <button
                      className="reporter-action-btn"
                      onClick={() =>
                        setActiveMenu(
                          activeMenu === reporter.id ? null : reporter.id
                        )
                      }
                    >
                      ⋮
                    </button>

                    {activeMenu === reporter.id && (
                      <div className="reporter-action-menu">
                        <button
                          onClick={() => toggleReporterStatus(reporter.id)}
                        >
                          {reporter.status === "Active"
                            ? "Deactivate"
                            : "Activate"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}

              {visibleReporters.length === 0 && (
                <tr>
                  <td colSpan="10" className="no-reporters">
                    No reporters found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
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
            Showing {filteredReporters.length === 0 ? 0 : startIndex + 1}–
            {Math.min(startIndex + rowsPerPage, filteredReporters.length)} of{" "}
            {filteredReporters.length} Reporters
          </p>

          <div className="pagination-buttons">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              ‹ <span>Previous</span>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(
              (page) => (
                <button
                  key={page}
                  className={currentPage === page ? "current-page" : ""}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              )
            )}

            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
            >
              <span>Next</span> ›
            </button>
          </div>
        </div>
      </section>

      {/* Add Reporter Modal */}
      {showModal && (
        <div
          className="reporter-modal-overlay"
          onClick={() => setShowModal(false)}
        >
          <div
            className="reporter-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reporter-modal-heading">
              <h2>Add New Reporter</h2>
              <button onClick={() => setShowModal(false)}>×</button>
            </div>

            <form onSubmit={addReporter}>
              <label>Reporter Name</label>
              <input
                required
                value={newReporter.name}
                onChange={(e) =>
                  setNewReporter({ ...newReporter, name: e.target.value })
                }
                placeholder="Enter reporter name"
              />

              <label>Email Address</label>
              <input
                required
                type="email"
                value={newReporter.email}
                onChange={(e) =>
                  setNewReporter({ ...newReporter, email: e.target.value })
                }
                placeholder="Enter email address"
              />

              <label>Contact Number</label>
              <input
                required
                value={newReporter.phone}
                onChange={(e) =>
                  setNewReporter({ ...newReporter, phone: e.target.value })
                }
                placeholder="Enter contact number"
              />

              <label>Date Joined</label>
              <input
                type="date"
                value={newReporter.joined}
                onChange={(e) =>
                  setNewReporter({ ...newReporter, joined: e.target.value })
                }
              />

              <div className="reporter-modal-actions">
                <button
                  type="button"
                  className="cancel-reporter-btn"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="save-reporter-btn">
                  Add Reporter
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
