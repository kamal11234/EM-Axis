
import { useEffect, useMemo, useState, useCallback } from "react";
import { toast } from "react-toastify";
import "./AllReporter.css";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/+$/, "");

const API_URL = `${API_ORIGIN}/api/reporters`;

const getUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
  } catch {
    return {};
  }
};

// PROFILE IMAGE URL HANDLER
const getProfileImageUrl = (image) => {
  if (!image) return "";

  const value = String(image).trim();

  if (!value) return "";

  // Already a complete URL or image data
  if (
    /^https?:\/\//i.test(value) ||
    /^data:image\//i.test(value) ||
    /^blob:/i.test(value)
  ) {
    return value;
  }

  // Relative backend image path
  return `${API_ORIGIN}/${value.replace(/^\/+/, "")}`;
};

const formatDate = (date) => {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatus = (status) => {
  return String(status || "Inactive").toLowerCase() === "active"
    ? "Active"
    : "Inactive";
};

function AllReporter() {
  const [reporters, setReporters] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Status");
  const [sortBy, setSortBy] = useState("Newest First");

  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState("All");

  const [selectedReporter, setSelectedReporter] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);

  const user = getUser();
  const token = user?.token || user?.accessToken;

  // FETCH REPORTERS
  const fetchReporters = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to fetch reporters");
      }

      const data = Array.isArray(result)
        ? result
        : Array.isArray(result.reporters)
        ? result.reporters
        : Array.isArray(result.users)
        ? result.users
        : Array.isArray(result.data)
        ? result.data
        : [];

      const reporterList = data.filter(
        (item) =>
          !item.role ||
          String(item.role).toLowerCase() === "reporter"
      );

      console.log("REPORTER DATA:", reporterList);

      console.log(
        "REPORTER PROFILE IMAGES:",
        reporterList.map((reporter) => ({
          id: reporter.id,
          name: reporter.name || reporter.full_name,
          profile_image: reporter.profile_image,
          image_url: getProfileImageUrl(
            reporter.profile_image || reporter.profileImage
          ),
        }))
      );

      setReporters(reporterList);
      setCurrentPage(1);
    } catch (error) {
      console.error("Fetch reporters error:", error);
      toast.error(error.message || "Unable to load reporters");
      setReporters([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchReporters();
  }, [fetchReporters]);

  // SEARCH, FILTER AND SORT
  const filteredReporters = useMemo(() => {
    let data = [...reporters];

    if (search.trim()) {
      const query = search.toLowerCase().trim();

      data = data.filter((reporter) => {
        const name = reporter.full_name || reporter.name || "";
        const email = reporter.email || "";
        const mobile = reporter.mobile || "";
        const id = String(reporter.id || "");

        return (
          String(name).toLowerCase().includes(query) ||
          String(email).toLowerCase().includes(query) ||
          String(mobile).toLowerCase().includes(query) ||
          id.toLowerCase().includes(query)
        );
      });
    }

    if (status !== "All Status") {
      data = data.filter(
        (reporter) =>
          getStatus(reporter.account_status ?? reporter.status) === status
      );
    }

    data.sort((a, b) => {
      const dateA = new Date(
        a.joining_date || a.created_at || 0
      ).getTime();

      const dateB = new Date(
        b.joining_date || b.created_at || 0
      ).getTime();

      return sortBy === "Oldest First"
        ? dateA - dateB
        : dateB - dateA;
    });

    return data;
  }, [reporters, search, status, sortBy]);

  // STATISTICS
  const totalReporters = reporters.length;

  const activeReporters = reporters.filter(
    (reporter) =>
      getStatus(reporter.account_status ?? reporter.status) === "Active"
  ).length;

  const inactiveReporters = totalReporters - activeReporters;

  const totalNewsSubmitted = reporters.reduce(
    (total, reporter) => {
      return (
        total +
        Number(
          reporter.total ??
            reporter.total_submitted ??
            reporter.total_news ??
            reporter.news_count ??
            0
        )
      );
    },
    0
  );

  // PAGINATION
  const totalPages =
    rowsPerPage === "All"
      ? 1
      : Math.max(
          1,
          Math.ceil(filteredReporters.length / Number(rowsPerPage))
        );

  const startIndex =
    rowsPerPage === "All"
      ? 0
      : (currentPage - 1) * Number(rowsPerPage);

  const visibleReporters =
    rowsPerPage === "All"
      ? filteredReporters
      : filteredReporters.slice(
          startIndex,
          startIndex + Number(rowsPerPage)
        );

  // RESET FILTERS
  const resetFilters = () => {
    setSearch("");
    setStatus("All Status");
    setSortBy("Newest First");
    setCurrentPage(1);
  };

  // PROFILE INITIALS
  const getInitials = (name) => {
    return (name || "R")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();
  };

  // PROFILE IMAGE COMPONENT
  const renderProfileImage = (reporter, name, className = "") => {
    const imageUrl = getProfileImageUrl(
      reporter.profile_image ||
      reporter.profileImage ||
      reporter.profile_photo ||
      reporter.avatar ||
      ""
    );

    return (
      <div className={className}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            onError={(e) => {
              e.currentTarget.style.display = "none";

              const fallback =
                e.currentTarget.nextElementSibling;

              if (fallback) {
                fallback.style.display = "flex";
              }
            }}
          />
        ) : null}

        <span
          style={{
            display: imageUrl ? "none" : "flex",
          }}
        >
          {getInitials(name)}
        </span>
      </div>
    );
  };

  return (
    <div className="all-reporters-page">

      {/* PAGE HEADER */}
      <div className="reporters-page-header">
        <div className="reporters-heading-text">
          <div className="mybilling-heading-icon" aria-hidden="true">
            🎤
          </div>

          <div className="reporters-heading-copy">
            <h1>All Reporters</h1>
            <p>
              View all registered reporters and their account details.
            </p>
          </div>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="reporters-stats-grid">

        <div className="reporter-stat-card total">
          <div className="reporter-stat-icon total-icon">♙</div>
          <span className="reporter-stat-label">Total Reporters</span>
          <strong>{totalReporters}</strong>
          <p>All registered reporters</p>
        </div>

        <div className="reporter-stat-card active">
          <div className="reporter-stat-icon active-icon">✓</div>
          <span className="reporter-stat-label">Active Reporters</span>
          <strong>{activeReporters}</strong>
          <p>Currently active accounts</p>
        </div>

        <div className="reporter-stat-card inactive">
          <div className="reporter-stat-icon inactive-icon">⊘</div>
          <span className="reporter-stat-label">Inactive Reporters</span>
          <strong>{inactiveReporters}</strong>
          <p>Inactive accounts</p>
        </div>

        <div className="reporter-stat-card news">
          <div className="reporter-stat-icon news-icon">▤</div>
          <span className="reporter-stat-label">Total News Submitted</span>
          <strong>{totalNewsSubmitted}</strong>
          <p>Total reporter news count</p>
        </div>

      </div>

      {/* FILTERS */}
      <div className="reporters-filter-card">

        <div className="reporters-filter-heading">
          <div>
            <h3>Reporters List</h3>
            <p>Search and view all registered reporters.</p>
          </div>

          <span className="reporters-result-count">
            {filteredReporters.length} Reporters
          </span>
        </div>

        <div className="reporters-filters">

          <div className="reporter-search-box">
            <span>⌕</span>

            <input
              type="text"
              placeholder="Search name, email, mobile or ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="All Status">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="Newest First">Newest First</option>
            <option value="Oldest First">Oldest First</option>
          </select>

          <button
            className="reporters-reset-btn"
            onClick={resetFilters}
          >
            Reset
          </button>

        </div>
      </div>

      {/* REPORTERS TABLE */}
      <div className="reporters-table-card">

        <div className="reporters-table-wrapper">
          <table className="reporters-table">

            <thead>
              <tr>
                <th>Reporter ID</th>
                <th>Profile</th>
                <th>Reporter Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Account Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="reporters-empty-state">
                    Loading reporters...
                  </td>
                </tr>
              ) : visibleReporters.length === 0 ? (
                <tr>
                  <td colSpan="7" className="reporters-empty-state">
                    No reporters found.
                  </td>
                </tr>
              ) : (
                visibleReporters.map((reporter) => {
                  const name =
                    reporter.full_name ||
                    reporter.name ||
                    "Unknown Reporter";

                  const accountStatus = getStatus(
                    reporter.account_status ?? reporter.status
                  );

                  return (
                    <tr key={reporter.id}>

                      <td className="reporter-id-cell">
                        {reporter.reporterCode ||
                          `RPT${String(reporter.id).padStart(3, "0")}`}
                      </td>

                      <td>
                        {renderProfileImage(
                          reporter,
                          name,
                          "reporter-avatar"
                        )}
                      </td>

                      <td>
                        <strong className="reporter-name">{name}</strong>
                      </td>

                      <td className="reporter-email">
                        {reporter.email || "—"}
                      </td>

                      <td>{reporter.mobile || "—"}</td>

                      <td>
                        <span
                          className={`reporter-account-status ${accountStatus.toLowerCase()}`}
                        >
                          <span className="status-dot"></span>
                          {accountStatus}
                        </span>
                      </td>

                      <td className="reporter-action-cell">
                        <div className="reporter-action-wrapper">

                          <button
                            className="reporter-action-btn"
                            onClick={() =>
                              setOpenMenu(
                                openMenu === reporter.id
                                  ? null
                                  : reporter.id
                              )
                            }
                            aria-label="Reporter actions"
                          >
                            ⋮
                          </button>

                          {openMenu === reporter.id && (
                            <div className="reporter-action-menu">
                              <button
                                onClick={() => {
                                  setSelectedReporter(reporter);
                                  setOpenMenu(null);
                                }}
                              >
                                <span>◉</span>
                                View Details
                              </button>
                            </div>
                          )}

                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>

          </table>
        </div>

        {/* PAGINATION */}
        <div className="reporters-pagination">

          <div className="reporters-rows-select">
            <span>Rows per page</span>

            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(
                  e.target.value === "All"
                    ? "All"
                    : Number(e.target.value)
                );
                setCurrentPage(1);
              }}
            >
              <option value="All">All</option>
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="reporters-page-navigation">

            <span>
              {filteredReporters.length === 0
                ? "0"
                : `${startIndex + 1}-${Math.min(
                    startIndex + visibleReporters.length,
                    filteredReporters.length
                  )}`}{" "}
              of {filteredReporters.length}
            </span>

            <button
              disabled={currentPage === 1 || rowsPerPage === "All"}
              onClick={() => setCurrentPage((page) => page - 1)}
            >
              ‹
            </button>

            <span className="reporters-current-page">
              {currentPage}
            </span>

            <button
              disabled={
                currentPage >= totalPages || rowsPerPage === "All"
              }
              onClick={() => setCurrentPage((page) => page + 1)}
            >
              ›
            </button>

          </div>
        </div>
      </div>

      {/* REPORTER DETAILS MODAL */}
      {selectedReporter && (
        <div
          className="reporter-modal-overlay"
          onClick={() => setSelectedReporter(null)}
        >
          <div
            className="reporter-details-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="reporter-modal-header">
              <div>
                <h2>Reporter Details</h2>
                <p>Registered reporter information</p>
              </div>

              <button
                onClick={() => setSelectedReporter(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="reporter-modal-profile">

              {renderProfileImage(
                selectedReporter,
                selectedReporter.full_name ||
                  selectedReporter.name ||
                  "Unknown Reporter",
                "reporter-modal-avatar"
              )}

              <div>
                <h3>
                  {selectedReporter.full_name ||
                    selectedReporter.name ||
                    "Unknown Reporter"}
                </h3>

                <p>
                  {selectedReporter.reporterCode ||
                    `RPT${String(selectedReporter.id).padStart(3, "0")}`}
                </p>
              </div>

            </div>

            <div className="reporter-details-grid">

              <div>
                <label>Email Address</label>
                <p>{selectedReporter.email || "—"}</p>
              </div>

              <div>
                <label>Mobile Number</label>
                <p>{selectedReporter.mobile || "—"}</p>
              </div>

              <div>
                <label>Gender</label>
                <p>{selectedReporter.gender || "—"}</p>
              </div>

              <div>
                <label>Account Status</label>
                <p>
                  {getStatus(
                    selectedReporter.account_status ??
                    selectedReporter.status
                  )}
                </p>
              </div>

            </div>

            <div className="reporter-modal-footer">
              <button onClick={() => setSelectedReporter(null)}>
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default AllReporter;
