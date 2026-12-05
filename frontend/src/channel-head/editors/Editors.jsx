
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Editors.css";

function Editors() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [department, setDepartment] = useState("All Departments");
  const [dateJoined, setDateJoined] = useState("");
  const [sortBy, setSortBy] = useState("Newest First");
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeMenu, setActiveMenu] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const [editors, setEditors] = useState([
    {
      id: "EDT-001",
      name: "Neha Deshpande",
      email: "neha.deshpande@ybit.in",
      phone: "+91 87654 32109",
      total: 78,
      approved: 65,
      rejected: 13,
      status: "Active",
      department: "General",
      joined: "2025-01-12",
      avatar: "👩🏻"
    },
    {
      id: "EDT-002",
      name: "Siddharth Kulkarni",
      email: "siddharth.kulkarni@ybit.in",
      phone: "+91 98234 56789",
      total: 72,
      approved: 60,
      rejected: 12,
      status: "Active",
      department: "Sports",
      joined: "2025-02-18",
      avatar: "👨🏻"
    },
    {
      id: "EDT-003",
      name: "Pooja Sawant",
      email: "pooja.sawant@ybit.in",
      phone: "+91 91345 67890",
      total: 68,
      approved: 55,
      rejected: 13,
      status: "Active",
      department: "Regional",
      joined: "2025-02-25",
      avatar: "👩🏻"
    },
    {
      id: "EDT-004",
      name: "Kunal Patil",
      email: "kunal.patil@ybit.in",
      phone: "+91 87612 34567",
      total: 54,
      approved: 48,
      rejected: 6,
      status: "Inactive",
      department: "General",
      joined: "2025-03-10",
      avatar: "👨🏻"
    },
    {
      id: "EDT-005",
      name: "Vaishnavi Naik",
      email: "vaishnavi.naik@ybit.in",
      phone: "+91 90123 45678",
      total: 50,
      approved: 44,
      rejected: 6,
      status: "Active",
      department: "Education",
      joined: "2025-03-20",
      avatar: "👩🏻"
    },
    {
      id: "EDT-006",
      name: "Rohan Patil",
      email: "rohan.patil@ybit.in",
      phone: "+91 98765 43210",
      total: 45,
      approved: 38,
      rejected: 7,
      status: "Active",
      department: "Sports",
      joined: "2025-04-05",
      avatar: "👨🏻"
    },
    {
      id: "EDT-007",
      name: "Sneha Desai",
      email: "sneha.desai@ybit.in",
      phone: "+91 98765 11223",
      total: 42,
      approved: 30,
      rejected: 12,
      status: "Inactive",
      department: "Regional",
      joined: "2025-04-15",
      avatar: "👩🏻"
    },
    {
      id: "EDT-008",
      name: "Vivek Sharma",
      email: "vivek.sharma@ybit.in",
      phone: "+91 98765 99887",
      total: 38,
      approved: 32,
      rejected: 6,
      status: "Active",
      department: "General",
      joined: "2025-05-10",
      avatar: "👨🏻"
    }
  ]);

  const [newEditor, setNewEditor] = useState({
    name: "",
    email: "",
    phone: "",
    department: "General",
    joined: ""
  });

  const filteredEditors = useMemo(() => {
    let result = editors.filter((editor) => {
      const searchMatch =
        editor.name.toLowerCase().includes(search.toLowerCase()) ||
        editor.email.toLowerCase().includes(search.toLowerCase()) ||
        editor.id.toLowerCase().includes(search.toLowerCase());

      const statusMatch =
        status === "All" || editor.status === status;

      const departmentMatch =
        department === "All Departments" ||
        editor.department === department;

      const dateMatch =
        !dateJoined || editor.joined === dateJoined;

      return (
        searchMatch &&
        statusMatch &&
        departmentMatch &&
        dateMatch
      );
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

      return 0;
    });

    return result;
  }, [editors, search, status, department, dateJoined, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEditors.length / rowsPerPage)
  );

  const startIndex = (currentPage - 1) * rowsPerPage;

  const visibleEditors = filteredEditors.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  const activeCount = editors.filter(
    (editor) => editor.status === "Active"
  ).length;

  const inactiveCount = editors.filter(
    (editor) => editor.status === "Inactive"
  ).length;

  const totalReviewed = editors.reduce(
    (sum, editor) => sum + editor.total,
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

  const mostActiveEditor = [...editors].sort(
    (a, b) => b.total - a.total
  )[0];

  const averageReviewed = editors.length
    ? (totalReviewed / editors.length).toFixed(1)
    : "0.0";

  const resetFilters = () => {
    setSearch("");
    setStatus("All");
    setDepartment("All Departments");
    setDateJoined("");
    setSortBy("Newest First");
    setCurrentPage(1);
  };

  const addEditor = (e) => {
    e.preventDefault();

    const nextNumber =
      Math.max(
        0,
        ...editors.map((editor) =>
          Number(editor.id.split("-")[1])
        )
      ) + 1;

    const editor = {
      id: `EDT-${String(nextNumber).padStart(3, "0")}`,
      name: newEditor.name,
      email: newEditor.email,
      phone: newEditor.phone,
      total: 0,
      approved: 0,
      rejected: 0,
      status: "Active",
      department: newEditor.department,
      joined:
        newEditor.joined ||
        new Date().toISOString().slice(0, 10),
      avatar: "👤"
    };

    setEditors((prev) => [...prev, editor]);
    setNewEditor({
      name: "",
      email: "",
      phone: "",
      department: "General",
      joined: ""
    });
    setShowModal(false);
    setCurrentPage(1);
  };

  const toggleEditorStatus = (id) => {
    setEditors((prev) =>
      prev.map((editor) =>
        editor.id === id
          ? {
              ...editor,
              status:
                editor.status === "Active" ? "Inactive" : "Active"
            }
          : editor
      )
    );

    setActiveMenu(null);
  };

  const formatDate = (date) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });

  return (
    <div className="ch-editors">

      {/* Page Heading */}
      <div className="editors-page-heading">
        <div>
          <h1>Editors Management</h1>
          <p>Manage editors and monitor their editorial activities.</p>
        </div>

        <button
          className="add-editor-btn"
          onClick={() => setShowModal(true)}
        >
          <span>＋</span> Add New Editor
        </button>
      </div>

      {/* Statistics */}
      <section className="editors-stats-grid">
        <div className="editor-stat-card">
          <div className="editor-stat-icon blue">👥</div>
          <div className="editor-stat-info">
            <p>Total Editors</p>
            <h2>{editors.length}</h2>
          </div>
          <span className="editor-stat-arrow">›</span>
        </div>

        <div className="editor-stat-card">
          <div className="editor-stat-icon green">✓</div>
          <div className="editor-stat-info">
            <p>Active Editors</p>
            <h2>{activeCount}</h2>
          </div>
          <span className="editor-stat-arrow">›</span>
        </div>

        <div className="editor-stat-card">
          <div className="editor-stat-icon red">×</div>
          <div className="editor-stat-info">
            <p>Inactive Editors</p>
            <h2>{inactiveCount}</h2>
          </div>
          <span className="editor-stat-arrow">›</span>
        </div>

        <div className="editor-stat-card">
          <div className="editor-stat-icon purple">▤</div>
          <div className="editor-stat-info">
            <p>Total News Reviewed</p>
            <h2>{totalReviewed}</h2>
          </div>
          <span className="editor-stat-arrow">›</span>
        </div>
      </section>

      {/* Filters */}
      <section className="editors-filter-panel">
        <div className="editor-search-box">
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

        <div className="editor-status-filter">
          <strong>Status:</strong>
          <div className="editor-status-buttons">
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

        <div className="editor-department-filter">
          <label>Department:</label>
          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option>All Departments</option>
            <option>General</option>
            <option>Sports</option>
            <option>Regional</option>
            <option>Education</option>
          </select>
        </div>

        <div className="editor-date-filter">
          <label>Date Joined:</label>
          <input
            type="date"
            value={dateJoined}
            onChange={(e) => {
              setDateJoined(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="editor-sort-filter">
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

        <button className="editor-reset-btn" onClick={resetFilters}>
          ⟳ <span>Reset Filters</span>
        </button>
      </section>

      {/* Editors Table */}
      <section className="editors-table-panel">
        <div className="editors-table-scroll">
          <table className="editors-table">
            <thead>
              <tr>
                <th>Profile</th>
                <th>Editor Name</th>
                <th>Editor ID</th>
                <th>Email Address</th>
                <th>Contact Number</th>
                <th>Total News<br />Reviewed</th>
                <th>Approved<br />News</th>
                <th>Rejected<br />News</th>
                <th>Status</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visibleEditors.map((editor) => (
                <tr key={editor.id}>
                  <td>
                    <div className="editor-avatar">
                      {editor.avatar}
                    </div>
                  </td>

                  <td className="editor-name">{editor.name}</td>
                  <td>{editor.id}</td>
                  <td>{editor.email}</td>
                  <td>{editor.phone}</td>
                  <td>{editor.total}</td>
                  <td>{editor.approved}</td>
                  <td>{editor.rejected}</td>

                  <td>
                    <span
                      className={`editor-status-badge ${
                        editor.status === "Active" ? "active" : "inactive"
                      }`}
                    >
                      <i></i>
                      {editor.status}
                    </span>
                  </td>

                  <td>{formatDate(editor.joined)}</td>

                  <td className="editor-action-cell">
                    <button
                      className="editor-action-btn"
                      onClick={() =>
                        setActiveMenu(
                          activeMenu === editor.id ? null : editor.id
                        )
                      }
                    >
                      ⋮
                    </button>

                    {activeMenu === editor.id && (
                      <div className="editor-action-menu">
                        <button
                          onClick={() => toggleEditorStatus(editor.id)}
                        >
                          {editor.status === "Active"
                            ? "Deactivate"
                            : "Activate"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}

              {visibleEditors.length === 0 && (
                <tr>
                  <td colSpan="11" className="no-editors">
                    No editors found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Performance Cards */}
      <section className="editor-performance-grid">

        <div className="editor-performance-card most-active-card">
          <div className="performance-heading">
            <span className="performance-icon trophy">🏆</span>
            <h3>Most Active Editor</h3>
          </div>

          <div className="most-active-content">
            <div className="most-active-avatar">
              {mostActiveEditor?.avatar || "👤"}
            </div>
            <div>
              <strong>{mostActiveEditor?.name || "No Editor"}</strong>
              <p>{mostActiveEditor?.total || 0} News Reviewed</p>
            </div>
          </div>
        </div>

        <div className="editor-performance-card">
          <div className="performance-heading">
            <span className="performance-icon approved">✓</span>
            <h3>Total News Approved</h3>
          </div>
          <div className="performance-number">
            <strong>{totalApproved}</strong>
            <span className="performance-growth green-growth">↑ 70%</span>
            <div className="performance-bars">
              {[15, 22, 30, 38, 47, 56].map((height, i) => (
                <i key={i} style={{ height: `${height}px` }}></i>
              ))}
            </div>
          </div>
        </div>

        <div className="editor-performance-card">
          <div className="performance-heading">
            <span className="performance-icon rejected">×</span>
            <h3>Total News Rejected</h3>
          </div>
          <div className="performance-number">
            <strong>{totalRejected}</strong>
            <span className="performance-growth red-growth">↑ 18%</span>
            <div className="performance-bars">
              {[15, 22, 30, 38, 47, 56].map((height, i) => (
                <i key={i} style={{ height: `${height}px` }}></i>
              ))}
            </div>
          </div>
        </div>

        <div className="editor-performance-card">
          <div className="performance-heading">
            <span className="performance-icon review">▥</span>
            <h3>Average News Review Count</h3>
          </div>
          <div className="performance-number">
            <strong>{averageReviewed}</strong>
            <div className="performance-bars">
              {[15, 22, 30, 38, 47, 56].map((height, i) => (
                <i key={i} style={{ height: `${height}px` }}></i>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pagination */}
      <div className="editors-pagination">
        <div className="editor-rows-select">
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
          Showing {filteredEditors.length === 0 ? 0 : startIndex + 1}–
          {Math.min(startIndex + rowsPerPage, filteredEditors.length)} of{" "}
          {filteredEditors.length} Editors
        </p>

        <div className="editor-pagination-buttons">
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
                className={currentPage === page ? "current" : ""}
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

      {/* Add Editor Modal */}
      {showModal && (
        <div
          className="editor-modal-overlay"
          onClick={() => setShowModal(false)}
        >
          <div
            className="editor-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="editor-modal-heading">
              <h2>Add New Editor</h2>
              <button onClick={() => setShowModal(false)}>×</button>
            </div>

            <form onSubmit={addEditor}>
              <label>Editor Name</label>
              <input
                required
                type="text"
                placeholder="Enter editor name"
                value={newEditor.name}
                onChange={(e) =>
                  setNewEditor({ ...newEditor, name: e.target.value })
                }
              />

              <label>Email Address</label>
              <input
                required
                type="email"
                placeholder="Enter email address"
                value={newEditor.email}
                onChange={(e) =>
                  setNewEditor({ ...newEditor, email: e.target.value })
                }
              />

              <label>Contact Number</label>
              <input
                required
                type="text"
                placeholder="Enter contact number"
                value={newEditor.phone}
                onChange={(e) =>
                  setNewEditor({ ...newEditor, phone: e.target.value })
                }
              />

              <label>Department</label>
              <select
                value={newEditor.department}
                onChange={(e) =>
                  setNewEditor({
                    ...newEditor,
                    department: e.target.value
                  })
                }
              >
                <option>General</option>
                <option>Sports</option>
                <option>Regional</option>
                <option>Education</option>
              </select>

              <label>Date Joined</label>
              <input
                type="date"
                value={newEditor.joined}
                onChange={(e) =>
                  setNewEditor({ ...newEditor, joined: e.target.value })
                }
              />

              <div className="editor-modal-actions">
                <button
                  type="button"
                  className="cancel-editor-btn"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="save-editor-btn">
                  Add Editor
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
