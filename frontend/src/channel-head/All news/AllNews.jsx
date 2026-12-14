
import React, { useEffect, useMemo, useState } from "react";
import "./AllNews.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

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

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const normalizeStatus = (status) => {
  const value = String(status || "").trim().toLowerCase();

  switch (value) {
    case "pending":
    case "pending review":
      return "Pending Review";
    case "under review":
      return "Under Review";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "correction required":
      return "Correction Required";
    case "published":
      return "Published";
    default:
      return status || "Pending Review";
  }
};

const mapNewsData = (item) => {
  const format = item.format || item.news_format || "Uncategorized";

  return {
    id: item.id,
    displayId: `NWS-${String(item.id).padStart(3, "0")}`,
    title: item.title || item.news_slug || "Untitled News",
    category: item.category || format,
    reporter: item.reporter_name || "Unknown Reporter",
    editor: item.editor_name || item.editor || "—",
    submitted: item.created_at || item.submitted_at || null,
    updated: item.updated_at || item.created_at || null,
    eventDate: item.event_date || null,
    status: normalizeStatus(item.status),
    description: item.description || item.script || "No news description available.",
    script: item.script || "",
    thumbnail: "📰",
    mediaFiles: item.media_files || [],
    location: item.location || "—",
    format,
    breakingNews: item.breaking_news || false,
    feedback: item.editor_feedback || "",
    raw: item,
  };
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

// Supports both new object format and old array format
const getMediaList = (mediaFiles) => {
  let files = mediaFiles;

  if (typeof files === "string") {
    try {
      files = JSON.parse(files);
    } catch {
      files = [files];
    }
  }

  if (!files) return [];

  const normalizedFiles = [];

  const normalizeFile = (file, category = "") => {
    if (typeof file === "string") {
      return {
        url: file,
        name: file.split("/").pop() || "News attachment",
        type: category,
        mimeType: "",
        size: 0,
      };
    }

    if (file && typeof file === "object") {
      return {
        url: file.url || file.path || file.file_url || file.fileUrl || "",
        name:
          file.name ||
          file.filename ||
          file.originalname ||
          "News attachment",
        type: file.type || file.category || category || "",
        mimeType: file.mimeType || file.mimetype || file.mime_type || "",
        size: Number(file.size || 0),
      };
    }

    return null;
  };

  if (Array.isArray(files)) {
    files.forEach((file) => {
      const normalized = normalizeFile(file);

      if (normalized?.url) {
        normalizedFiles.push(normalized);
      }
    });

    return normalizedFiles;
  }

  if (typeof files === "object") {
    ["images", "video", "audio", "documents"].forEach((category) => {
      const categoryFiles = files[category];

      if (!Array.isArray(categoryFiles)) return;

      categoryFiles.forEach((file) => {
        const normalized = normalizeFile(file, category);

        if (normalized?.url) {
          normalizedFiles.push(normalized);
        }
      });
    });
  }

  return normalizedFiles;
};

// Convert relative backend paths into full URLs
const getMediaUrl = (url) => {
  if (!url) return "";

  if (/^(https?:\/\/|data:|blob:)/i.test(url)) {
    return url;
  }

  return `${API_BASE}/${url.replace(/^\/+/, "")}`;
};

// Detect media type using MIME, category and extension
const getMediaType = (file) => {
  const mime = String(file.mimeType || "").toLowerCase();
  const type = String(file.type || "").toLowerCase();
  const url = String(file.url || file.name || "").split("?")[0];

  if (
    mime.startsWith("image/") ||
    type === "images" ||
    /\.(jpg|jpeg|png|gif|webp|avif|svg|bmp)$/i.test(url)
  ) {
    return "image";
  }

  if (
    mime.startsWith("video/") ||
    type === "video" ||
    /\.(mp4|webm|ogg|mov|m4v|avi|mkv)$/i.test(url)
  ) {
    return "video";
  }

  if (
    mime.startsWith("audio/") ||
    type === "audio" ||
    /\.(mp3|wav|ogg|m4a|aac|flac|wma)$/i.test(url)
  ) {
    return "audio";
  }

  return "document";
};

const formatFileSize = (size) => {
  if (!size) return "";

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

function AllNews() {
  const [news, setNews] = useState([]);
  const [selectedNews, setSelectedNews] = useState(null);
  const [viewNews, setViewNews] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  // Fetch all news from backend
  const fetchNews = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_BASE}/api/news`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to fetch news.");
      }

      const formattedNews = (data.news || []).map(mapNewsData);

      setNews(formattedNews);

      setSelectedNews((previous) => {
        if (!previous) return formattedNews[0] || null;

        return (
          formattedNews.find((item) => item.id === previous.id) ||
          formattedNews[0] ||
          null
        );
      });
    } catch (err) {
      console.error("Fetch All News Error:", err);
      setError(err.message || "Something went wrong while loading news.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  // Filter options
  const categories = useMemo(
    () => [...new Set(news.map((item) => item.category).filter(Boolean))],
    [news]
  );

  const reporters = useMemo(
    () => [...new Set(news.map((item) => item.reporter).filter(Boolean))],
    [news]
  );

  const editors = useMemo(
    () => [...new Set(news.map((item) => item.editor).filter(Boolean))],
    [news]
  );

  // Search, filter and sort
  const filteredNews = useMemo(() => {
    let result = news.filter((item) => {
      const searchValue = search.toLowerCase().trim();

      const searchMatch =
        item.title.toLowerCase().includes(searchValue) ||
        item.displayId.toLowerCase().includes(searchValue) ||
        String(item.id).toLowerCase().includes(searchValue) ||
        item.reporter.toLowerCase().includes(searchValue) ||
        item.location.toLowerCase().includes(searchValue);

      const categoryMatch =
        category === "All Categories" || item.category === category;

      const statusMatch =
        status === "All Status" || item.status === status;

      const reporterMatch =
        reporter === "All Reporters" || item.reporter === reporter;

      const editorMatch =
        editor === "All Editors" || item.editor === editor;

      const itemDate = item.submitted ? new Date(item.submitted) : null;

      const fromMatch =
        !fromDate ||
        (itemDate && itemDate >= new Date(`${fromDate}T00:00:00`));

      const toMatch =
        !toDate ||
        (itemDate && itemDate <= new Date(`${toDate}T23:59:59`));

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

    result.sort((a, b) => {
      const dateA = new Date(a.submitted || 0).getTime();
      const dateB = new Date(b.submitted || 0).getTime();

      return sort === "newest" ? dateB - dateA : dateA - dateB;
    });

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

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredNews.length / rowsPerPage)
  );

  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedNews = filteredNews.slice(
    (safeCurrentPage - 1) * rowsPerPage,
    safeCurrentPage * rowsPerPage
  );

  // Statistics
  const counts = useMemo(
    () => ({
      total: news.length,
      pending: news.filter((item) => item.status === "Pending Review").length,
      approved: news.filter((item) => item.status === "Approved").length,
      rejected: news.filter((item) => item.status === "Rejected").length,
      published: news.filter((item) => item.status === "Published").length,
    }),
    [news]
  );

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

  // Export CSV
  const exportCSV = () => {
    const headers = [
      "News ID",
      "News Title",
      "Category",
      "Reporter",
      "Editor",
      "Location",
      "Submitted Date",
      "Last Updated",
      "Status",
    ];

    const rows = filteredNews.map((item) => [
      item.displayId,
      item.title,
      item.category,
      item.reporter,
      item.editor,
      item.location,
      formatDate(item.submitted),
      formatDate(item.updated),
      item.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "EM-AXIS-All-News.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const changePage = (page) => {
    setCurrentPage(Math.min(Math.max(page, 1), totalPages));
  };

  // Open full news details
  const openNewsDetails = (item) => {
    setSelectedNews(item);
    setViewNews(item);
  };

  // Close details popup
  const closeNewsDetails = () => {
    setViewNews(null);
  };

  // Close popup with Escape key
  useEffect(() => {
    if (!viewNews) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        closeNewsDetails();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [viewNews]);

  // News table and preview thumbnail
  const renderThumbnail = (item) => {
    const media = getMediaList(item.mediaFiles);
    const firstImage = media.find(
      (file) => getMediaType(file) === "image"
    );

    if (firstImage) {
      return (
        <img
          src={getMediaUrl(firstImage.url)}
          alt="News thumbnail"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      );
    }

    return item.thumbnail;
  };

  const detailMedia = viewNews
    ? getMediaList(viewNews.mediaFiles)
    : [];

  return (
    <div className="all-news-page">

      {/* HEADING */}
      <div className="all-news-heading">
        <div>
          <div className="all-news-breadcrumb"></div>
          <div className="all-news-main-icon">📰</div>
          <h1>All News Management</h1>
          <p>
            Monitor and track all news submissions and editorial activities.
          </p>
        </div>

        <button
          className="all-news-export"
          onClick={exportCSV}
          disabled={loading || news.length === 0}
        >
          <span>⇩</span> Export Report
        </button>
      </div>

      {/* STATISTICS */}
      <div className="all-news-stats">
        <button
          className={`news-stat-card blue ${
            status === "All Status" ? "selected" : ""
          }`}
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

      {/* FILTERS */}
      <div className="all-news-filters">
        <div className="filter-row">
          <div className="news-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search news by title, News ID, Reporter Name or Location..."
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
                <option key={item} value={item}>
                  {item}
                </option>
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
                <option key={item} value={item}>
                  {item}
                </option>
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
                <option key={item} value={item}>
                  {item}
                </option>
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
                <option key={item} value={item}>
                  {item}
                </option>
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
                onChange={() => {
                  setSort("newest");
                  setCurrentPage(1);
                }}
              />
              Newest First
            </label>

            <label>
              <input
                type="radio"
                name="newsSort"
                checked={sort === "oldest"}
                onChange={() => {
                  setSort("oldest");
                  setCurrentPage(1);
                }}
              />
              Oldest First
            </label>
          </div>

          <button className="reset-filter" onClick={resetFilters}>
            ↻ Reset Filters
          </button>
        </div>
      </div>

      {/* NEWS TABLE */}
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
            {loading && (
              <tr>
                <td colSpan="10" className="no-news-found">
                  Loading news from database...
                </td>
              </tr>
            )}

            {!loading && error && (
              <tr>
                <td colSpan="10" className="no-news-found">
                  {error}
                  <br />
                  <button
                    className="reset-filter"
                    style={{ marginTop: "12px" }}
                    onClick={fetchNews}
                  >
                    Retry
                  </button>
                </td>
              </tr>
            )}

            {!loading &&
              !error &&
              paginatedNews.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedNews?.id === item.id ? "active-news-row" : ""
                  }
                  onClick={() => setSelectedNews(item)}
                >
                  <td className="news-id">{item.displayId}</td>

                  <td>
                    <div className="news-thumbnail">
                      {renderThumbnail(item)}
                    </div>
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
                    <span
                      className={`news-status ${getStatusClass(item.status)}`}
                    >
                      {item.status === "Published" && "✓ "}
                      {item.status === "Approved" && "✓ "}
                      {item.status === "Rejected" && "✕ "}
                      {item.status === "Pending Review" && "◷ "}
                      {item.status}
                    </span>
                  </td>

                  <td>
                    <button
                      type="button"
                      className="news-view-action"
                      title="View complete news details"
                      onClick={(e) => {
                        e.stopPropagation();
                        openNewsDetails(item);
                      }}
                    >
                      <span>View News</span>
                    </button>
                  </td>
                </tr>
              ))}

            {!loading && !error && paginatedNews.length === 0 && (
              <tr>
                <td colSpan="10" className="no-news-found">
                  No news found matching your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* NEWS PREVIEW */}
      {selectedNews && !loading && !error && (
        <div className="news-preview-panel">
          <div className="preview-main">
            <h3>♢ News Details Preview</h3>

            <div className="preview-content">
              <div className="preview-image">
                {renderThumbnail(selectedNews)}
              </div>

              <div className="preview-description">
                <h4>{selectedNews.title}</h4>
                <p>{selectedNews.description}</p>
                <span>{selectedNews.displayId}</span>
              </div>
            </div>
          </div>

          <div className="preview-metadata">
            <p>♙ <strong>Reporter:</strong> {selectedNews.reporter}</p>
            <p>♙ <strong>Editor:</strong> {selectedNews.editor}</p>
            <p>⌖ <strong>Location:</strong> {selectedNews.location}</p>
            <p>▣ <strong>Submitted:</strong> {formatDate(selectedNews.submitted)}</p>
            <p>✓ <strong>Last Updated:</strong> {formatDate(selectedNews.updated)}</p>
            <p>▣ <strong>Category:</strong> {selectedNews.category}</p>
          </div>

          <div className="preview-status">
            <span
              className={`news-status ${getStatusClass(selectedNews.status)}`}
            >
              {selectedNews.status}
            </span>
            <p>Current editorial status of this news article.</p>
            <span className="view-only-label">
              Channel Head · View Only
            </span>
          </div>
        </div>
      )}

      {/* PAGINATION */}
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
            Showing{" "}
            {filteredNews.length === 0
              ? 0
              : (safeCurrentPage - 1) * rowsPerPage + 1}
            –
            {Math.min(
              safeCurrentPage * rowsPerPage,
              filteredNews.length
            )}{" "}
            of {filteredNews.length} news
          </span>
        </div>

        <div className="pagination-buttons">
          <button
            disabled={safeCurrentPage === 1}
            onClick={() => changePage(safeCurrentPage - 1)}
          >
            ‹ Previous
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter(
              (page) =>
                page === 1 ||
                page === totalPages ||
                Math.abs(page - safeCurrentPage) <= 1
            )
            .map((page, index, array) => (
              <React.Fragment key={page}>
                {index > 0 && page - array[index - 1] > 1 && (
                  <span className="pagination-dots">...</span>
                )}

                <button
                  className={
                    safeCurrentPage === page ? "current-page" : ""
                  }
                  onClick={() => changePage(page)}
                >
                  {page}
                </button>
              </React.Fragment>
            ))}

          <button
            disabled={safeCurrentPage === totalPages}
            onClick={() => changePage(safeCurrentPage + 1)}
          >
            Next ›
          </button>
        </div>
      </div>

      {/* COMPLETE NEWS DETAILS POPUP */}
      {viewNews && (
        <div
          className="news-details-overlay"
          onClick={closeNewsDetails}
        >
          <div
            className="news-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="news-details-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="news-details-header">
              <div>
                <span className="news-details-subtitle">
                  EM-AXIS · NEWS INFORMATION
                </span>
                <h2 id="news-details-title">Complete News Details</h2>
                <p>{viewNews.displayId}</p>
              </div>

              <button
                type="button"
                className="news-details-close"
                onClick={closeNewsDetails}
                aria-label="Close news details"
              >
                ×
              </button>
            </div>

            <div className="news-details-body">
              <div className="news-details-title-section">
                <div>
                  <span className="news-details-label">NEWS HEADLINE</span>
                  <h3>{viewNews.title}</h3>
                </div>

                <span
                  className={`news-status ${getStatusClass(viewNews.status)}`}
                >
                  {viewNews.status}
                </span>
              </div>

              <div className="news-details-grid">
                <div className="news-detail-item">
                  <span>Reporter Name</span>
                  <strong>{viewNews.reporter}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Editor Name</span>
                  <strong>{viewNews.editor}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Category / Format</span>
                  <strong>{viewNews.category}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Location</span>
                  <strong>{viewNews.location}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Submitted Date</span>
                  <strong>{formatDate(viewNews.submitted)}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Last Updated</span>
                  <strong>{formatDate(viewNews.updated)}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Event Date</span>
                  <strong>{formatDate(viewNews.eventDate)}</strong>
                </div>

                <div className="news-detail-item">
                  <span>Breaking News</span>
                  <strong>{viewNews.breakingNews ? "Yes" : "No"}</strong>
                </div>
              </div>

              <div className="news-detail-section">
                <h3>News Description / Script</h3>
                <div className="news-detail-text">
                  {viewNews.script || viewNews.description || "No script available."}
                </div>
              </div>

              {viewNews.feedback && (
                <div className="news-detail-section">
                  <h3>Editor Feedback</h3>
                  <div className="news-detail-text">
                    {viewNews.feedback}
                  </div>
                </div>
              )}

              {/* ATTACHED MEDIA */}
              <div className="news-detail-section">
                <h3>Attached Media</h3>

                {detailMedia.length > 0 ? (
                  <div className="news-detail-media">
                    {detailMedia.map((file, index) => {
                      const url = getMediaUrl(file.url);
                      const mediaType = getMediaType(file);

                      return (
                        <div
                          className="news-detail-media-item"
                          key={`${file.url}-${index}`}
                        >
                          <div className="channel-media-name">
                            <strong title={file.name}>
                              {file.name}
                            </strong>

                            <small>
                              {mediaType.toUpperCase()}
                              {file.size > 0
                                ? ` · ${formatFileSize(file.size)}`
                                : ""}
                            </small>
                          </div>

                          {mediaType === "image" && (
                            <div className="channel-media-preview">
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <img
                                  src={url}
                                  alt={file.name}
                                  loading="lazy"
                                />
                              </a>
                            </div>
                          )}

                          {mediaType === "video" && (
                            <div className="channel-media-preview">
                              <video
                                controls
                                preload="metadata"
                                src={url}
                              >
                                Your browser does not support video playback.
                              </video>
                            </div>
                          )}

                          {mediaType === "audio" && (
                            <div className="channel-media-preview">
                              <audio
                                controls
                                preload="metadata"
                                src={url}
                              >
                                Your browser does not support audio playback.
                              </audio>
                            </div>
                          )}

                          {mediaType === "document" && (
                            <div className="channel-document-preview">
                              <span className="channel-document-icon">📄</span>
                              <span className="channel-document-label">
                                Document Attachment
                              </span>
                            </div>
                          )}

                          <div className="channel-media-actions">
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open
                            </a>

                            <a
                              href={url}
                              download={file.name}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Download
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="news-no-media">
                    No media files attached to this news.
                  </p>
                )}
              </div>
            </div>

            <div className="news-details-footer">
              <span>Channel Head · View Only</span>

              <button
                type="button"
                onClick={closeNewsDetails}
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

export default AllNews;
