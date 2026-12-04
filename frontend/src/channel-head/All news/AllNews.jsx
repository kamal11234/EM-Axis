
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AllNews.css";

const newsData = [
  {
    id: "NWS-001",
    title: "Local Road Development Project Announced",
    category: "Local News",
    reporter: "Rohan Sharma",
    editor: "Priya Desai",
    submitted: "2026-04-24T10:30:00",
    updated: "2026-04-24T11:15:00",
    status: "Published",
    description:
      "The state government has announced a major road development project that will improve connectivity across key districts.",
    thumbnail: "🚧",
  },
  {
    id: "NWS-002",
    title: "State Level Sports Competition Begins",
    category: "Sports",
    reporter: "Aman Verma",
    editor: "Rajat Kapoor",
    submitted: "2026-04-23T16:20:00",
    updated: "2026-04-23T17:10:00",
    status: "Approved",
    description:
      "Students from different districts participated in the state-level sports competition.",
    thumbnail: "🏆",
  },
  {
    id: "NWS-003",
    title: "New Educational Policy Introduced",
    category: "Education",
    reporter: "Sneha Iyer",
    editor: "Ankit Mehta",
    submitted: "2026-04-22T12:15:00",
    updated: "2026-04-22T13:00:00",
    status: "Pending Review",
    description:
      "The government introduced a new educational policy focusing on modern learning methods.",
    thumbnail: "📚",
  },
  {
    id: "NWS-004",
    title: "Technology Exhibition Organized",
    category: "Technology",
    reporter: "Vikram Rao",
    editor: "Aditi Sharma",
    submitted: "2026-04-21T11:45:00",
    updated: "2026-04-21T12:30:00",
    status: "Published",
    description:
      "A technology exhibition showcased innovative projects and new developments.",
    thumbnail: "💻",
  },
  {
    id: "NWS-005",
    title: "City Cleanliness Campaign Launched",
    category: "Local News",
    reporter: "Kavya Nair",
    editor: "Rajat Kapoor",
    submitted: "2026-04-20T15:10:00",
    updated: "2026-04-20T16:00:00",
    status: "Rejected",
    description:
      "A city-wide cleanliness campaign was launched to encourage public participation.",
    thumbnail: "🌳",
  },
  {
    id: "NWS-006",
    title: "District Cultural Festival Announced",
    category: "Entertainment",
    reporter: "Arjun Patel",
    editor: "Priya Desai",
    submitted: "2026-04-19T13:25:00",
    updated: "2026-04-19T14:10:00",
    status: "Published",
    description:
      "The district administration announced a cultural festival featuring local artists.",
    thumbnail: "🎭",
  },
  {
    id: "NWS-007",
    title: "Important Health Awareness Programme",
    category: "Health",
    reporter: "Sneha Iyer",
    editor: "Ankit Mehta",
    submitted: "2026-04-18T09:30:00",
    updated: "2026-04-18T10:20:00",
    status: "Under Review",
    description:
      "A public health awareness programme will educate citizens about preventive healthcare.",
    thumbnail: "🏥",
  },
  {
    id: "NWS-008",
    title: "Correction Needed in Election Report",
    category: "Politics",
    reporter: "Aman Verma",
    editor: "Priya Desai",
    submitted: "2026-04-17T14:00:00",
    updated: "2026-04-17T15:30:00",
    status: "Correction Required",
    description:
      "The submitted election report requires corrections before further editorial processing.",
    thumbnail: "📰",
  },
  {
    id: "NWS-009",
    title: "National Science Fair Registration Opens",
    category: "Education",
    reporter: "Rohan Sharma",
    editor: "Aditi Sharma",
    submitted: "2026-04-16T11:00:00",
    updated: "2026-04-16T11:45:00",
    status: "Pending Review",
    description:
      "Registration for the national science fair has opened for students and institutions.",
    thumbnail: "🔬",
  },
  {
    id: "NWS-010",
    title: "New Digital Banking Services Launched",
    category: "Business",
    reporter: "Kavya Nair",
    editor: "Rajat Kapoor",
    submitted: "2026-04-15T10:15:00",
    updated: "2026-04-15T11:00:00",
    status: "Approved",
    description:
      "A new range of digital banking services has been introduced for customers.",
    thumbnail: "💳",
  },
  {
    id: "NWS-011",
    title: "Local Football Team Wins Championship",
    category: "Sports",
    reporter: "Arjun Patel",
    editor: "Ankit Mehta",
    submitted: "2026-04-14T16:00:00",
    updated: "2026-04-14T17:00:00",
    status: "Published",
    description:
      "The local football team celebrated a major victory in the district championship.",
    thumbnail: "⚽",
  },
  {
    id: "NWS-012",
    title: "Municipal Development Meeting Held",
    category: "Local News",
    reporter: "Vikram Rao",
    editor: "Priya Desai",
    submitted: "2026-04-13T12:00:00",
    updated: "2026-04-13T13:00:00",
    status: "Rejected",
    description:
      "Municipal officials discussed upcoming development projects and public facilities.",
    thumbnail: "🏛️",
  },
];

const statusOptions = [
  "Pending Review",
  "Under Review",
  "Approved",
  "Rejected",
  "Correction Required",
  "Published",
];

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const getStatusClass = (status) => {
  switch (status) {
    case "Published":
      return "published";
    case "Approved":
      return "approved";
    case "Rejected":
      return "rejected";
    case "Pending Review":
      return "pending";
    case "Under Review":
      return "review";
    case "Correction Required":
      return "correction";
    default:
      return "";
  }
};

function AllNews() {
  const navigate = useNavigate();

  const [news] = useState(newsData);
  const [selectedNews, setSelectedNews] = useState(newsData[0]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [status, setStatus] = useState("All Status");
  const [reporter, setReporter] = useState("All Reporters");
  const [editor, setEditor] = useState("All Editors");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState("newest");
  const [rowsPerPage, setRowsPerPage] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);

  const categories = useMemo(
    () => [...new Set(news.map((item) => item.category))],
    [news]
  );

  const reporters = useMemo(
    () => [...new Set(news.map((item) => item.reporter))],
    [news]
  );

  const editors = useMemo(
    () => [...new Set(news.map((item) => item.editor))],
    [news]
  );

  const filteredNews = useMemo(() => {
    let result = news.filter((item) => {
      const searchMatch =
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.id.toLowerCase().includes(search.toLowerCase()) ||
        item.reporter.toLowerCase().includes(search.toLowerCase());

      const categoryMatch =
        category === "All Categories" || item.category === category;

      const statusMatch =
        status === "All Status" || item.status === status;

      const reporterMatch =
        reporter === "All Reporters" || item.reporter === reporter;

      const editorMatch =
        editor === "All Editors" || item.editor === editor;

      const itemDate = new Date(item.submitted);
      const fromMatch = !fromDate || itemDate >= new Date(fromDate + "T00:00:00");
      const toMatch = !toDate || itemDate <= new Date(toDate + "T23:59:59");

      return (
        searchMatch &&
        categoryMatch &&
        statusMatch &&
        reporterMatch &&
        editorMatch &&
        fromMatch &&
        toMatch
      );
    });

    result.sort((a, b) =>
      sort === "newest"
        ? new Date(b.submitted) - new Date(a.submitted)
        : new Date(a.submitted) - new Date(b.submitted)
    );

    return result;
  }, [
    news,
    search,
    category,
    status,
    reporter,
    editor,
    fromDate,
    toDate,
    sort,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredNews.length / rowsPerPage));

  const paginatedNews = filteredNews.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const counts = {
    total: news.length,
    pending: news.filter((n) => n.status === "Pending Review").length,
    approved: news.filter((n) => n.status === "Approved").length,
    rejected: news.filter((n) => n.status === "Rejected").length,
    published: news.filter((n) => n.status === "Published").length,
  };

  const resetFilters = () => {
    setSearch("");
    setCategory("All Categories");
    setStatus("All Status");
    setReporter("All Reporters");
    setEditor("All Editors");
    setFromDate("");
    setToDate("");
    setSort("newest");
    setCurrentPage(1);
  };

  const handleStatusCard = (value) => {
    setStatus(value);
    setCurrentPage(1);
  };

  const exportCSV = () => {
    const headers = [
      "News ID",
      "News Title",
      "Category",
      "Reporter",
      "Editor",
      "Submitted Date",
      "Last Updated",
      "Status",
    ];

    const rows = filteredNews.map((item) => [
      item.id,
      item.title,
      item.category,
      item.reporter,
      item.editor,
      formatDate(item.submitted),
      formatDate(item.updated),
      item.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "EM-AXIS-All-News.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const changePage = (page) => {
    setCurrentPage(Math.min(Math.max(page, 1), totalPages));
  };

  return (
    <div className="all-news-page">
      <div className="all-news-heading">
        <div>
          <div className="all-news-breadcrumb">
           
            
          </div>

          <h1>All News Management</h1>
          <p>Monitor and track all news submissions and editorial activities.</p>
        </div>

        <button className="all-news-export" onClick={exportCSV}>
          <span>⇩</span> Export Report
        </button>
      </div>

      {/* Statistics */}
      <div className="all-news-stats">
        <button
          className={`news-stat-card blue ${status === "All Status" ? "selected" : ""}`}
          onClick={() => handleStatusCard("All Status")}
        >
          <span className="stat-icon">▤</span>
          <span className="stat-info">
            <strong>{counts.total}</strong>
            <small>Total News</small>
          </span>
        </button>

        <button
          className="news-stat-card orange"
          onClick={() => handleStatusCard("Pending Review")}
        >
          <span className="stat-icon">◷</span>
          <span className="stat-info">
            <strong>{counts.pending}</strong>
            <small>Pending Review</small>
          </span>
        </button>

        <button
          className="news-stat-card blue"
          onClick={() => handleStatusCard("Approved")}
        >
          <span className="stat-icon">✓</span>
          <span className="stat-info">
            <strong>{counts.approved}</strong>
            <small>Approved News</small>
          </span>
        </button>

        <button
          className="news-stat-card red"
          onClick={() => handleStatusCard("Rejected")}
        >
          <span className="stat-icon">✕</span>
          <span className="stat-info">
            <strong>{counts.rejected}</strong>
            <small>Rejected News</small>
          </span>
        </button>

        <button
          className="news-stat-card green"
          onClick={() => handleStatusCard("Published")}
        >
          <span className="stat-icon">✓</span>
          <span className="stat-info">
            <strong>{counts.published}</strong>
            <small>Published News</small>
          </span>
        </button>
      </div>

      {/* Filters */}
      <div className="all-news-filters">
        <div className="filter-row">
          <div className="news-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search news by title, News ID or Reporter Name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <label>
            Category:
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option>All Categories</option>
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label>
            Status:
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option>All Status</option>
              {statusOptions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label>
            Reporter:
            <select
              value={reporter}
              onChange={(e) => {
                setReporter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option>All Reporters</option>
              {reporters.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="filter-row second-filter-row">
          <label>
            Editor:
            <select
              value={editor}
              onChange={(e) => {
                setEditor(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option>All Editors</option>
              {editors.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <div className="date-filter">
            <strong>Date Range:</strong>
            <input
              aria-label="From date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setCurrentPage(1);
              }}
            />
            <span>to</span>
            <input
              aria-label="To date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="sort-filter">
            <strong>Sort By:</strong>
            <label>
              <input
                type="radio"
                name="newsSort"
                checked={sort === "newest"}
                onChange={() => setSort("newest")}
              />
              Newest First
            </label>
            <label>
              <input
                type="radio"
                name="newsSort"
                checked={sort === "oldest"}
                onChange={() => setSort("oldest")}
              />
              Oldest First
            </label>
          </div>

          <button className="reset-filter" onClick={resetFilters}>
            ↻ Reset Filters
          </button>
        </div>
      </div>

      {/* News Table */}
      <div className="all-news-table-wrapper">
        <table className="all-news-table">
          <thead>
            <tr>
              <th>News ID</th>
              <th>Thumbnail</th>
              <th>News Title</th>
              <th>Category</th>
              <th>Reporter Name</th>
              <th>Editor Name</th>
              <th>Submitted Date</th>
              <th>Last Updated</th>
              <th>Current Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {paginatedNews.map((item) => (
              <tr
                key={item.id}
                className={
                  selectedNews?.id === item.id ? "active-news-row" : ""
                }
                onClick={() => setSelectedNews(item)}
              >
                <td className="news-id">{item.id}</td>
                <td>
                  <div className="news-thumbnail">{item.thumbnail}</div>
                </td>
                <td className="news-title-cell">{item.title}</td>
                <td>
                  <span className="category-badge">
                    {item.category}
                  </span>
                </td>
                <td>{item.reporter}</td>
                <td>{item.editor}</td>
                <td>{formatDate(item.submitted)}</td>
                <td>{formatDate(item.updated)}</td>
                <td>
                  <span className={`news-status ${getStatusClass(item.status)}`}>
                    {item.status === "Published" && "✓ "}
                    {item.status === "Approved" && "✓ "}
                    {item.status === "Rejected" && "✕ "}
                    {item.status === "Pending Review" && "◷ "}
                    {item.status}
                  </span>
                </td>
                <td>
                  <button
                    className="news-view-action"
                    title="View news details"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNews(item);
                    }}
                  >
                    ⋮
                  </button>
                </td>
              </tr>
            ))}

            {paginatedNews.length === 0 && (
              <tr>
                <td colSpan="10" className="no-news-found">
                  No news found matching your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* News Preview */}
      {selectedNews && (
        <div className="news-preview-panel">
          <div className="preview-main">
            <h3>♢ News Details Preview</h3>

            <div className="preview-content">
              <div className="preview-image">
                {selectedNews.thumbnail}
              </div>

              <div className="preview-description">
                <h4>{selectedNews.title}</h4>
                <p>{selectedNews.description}</p>
                <span>{selectedNews.id}</span>
              </div>
            </div>
          </div>

          <div className="preview-metadata">
            <p>♙ <strong>Reporter:</strong> {selectedNews.reporter}</p>
            <p>♙ <strong>Editor:</strong> {selectedNews.editor}</p>
            <p>▣ <strong>Submitted:</strong> {formatDate(selectedNews.submitted)}</p>
            <p>✓ <strong>Last Updated:</strong> {formatDate(selectedNews.updated)}</p>
            <p>▣ <strong>Category:</strong> {selectedNews.category}</p>
          </div>

          <div className="preview-status">
            <span className={`news-status ${getStatusClass(selectedNews.status)}`}>
              {selectedNews.status}
            </span>
            <p>Current editorial status of this news article.</p>
            <span className="view-only-label">Channel Head · View Only</span>
          </div>
        </div>
      )}

      {/* Pagination */}
      <div className="all-news-pagination">
        <div className="pagination-left">
          <span>Rows per page:</span>
          <select
            value={rowsPerPage}
            onChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
          >
            <option value={6}>6</option>
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={20}>20</option>
          </select>

          <span>
            Showing {filteredNews.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1}
            –
            {Math.min(currentPage * rowsPerPage, filteredNews.length)}
            {" "}of {filteredNews.length} news
          </span>
        </div>

        <div className="pagination-buttons">
          <button
            disabled={currentPage === 1}
            onClick={() => changePage(currentPage - 1)}
          >
            ‹ Previous
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
            .map((page, index, array) => (
              <React.Fragment key={page}>
                {index > 0 && page - array[index - 1] > 1 && (
                  <span className="pagination-dots">...</span>
                )}
                <button
                  className={currentPage === page ? "current-page" : ""}
                  onClick={() => changePage(page)}
                >
                  {page}
                </button>
              </React.Fragment>
            ))}

          <button
            disabled={currentPage === totalPages}
            onClick={() => changePage(currentPage + 1)}
          >
            Next ›
          </button>
        </div>
      </div>
    </div>
  );
}

export default AllNews;
