import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

import "./EditorDashboard.css";
import EditorBanner from "../../assets/EditorBanner.png";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const periods = ["Weekly", "Monthly"];

const statConfig = [
  { title: "Total News", type: "total", icon: "▤" },
  { title: "Approved", type: "approved", icon: "✓" },
  { title: "Pending Review", type: "pending", icon: "◷" },
  { title: "Rejected", type: "rejected", icon: "✕" },
  { title: "Correction Required", type: "correction", icon: "!" },
];

const statusConfig = [
  { label: "Submitted", color: "#2876e5" },
  { label: "Approved", color: "#42b883" },
  { label: "Pending", color: "#e8b83f" },
  { label: "Rejected", color: "#dc424b" },
  { label: "Correction Required", color: "#e08c15" },
  { label: "Published", color: "#873bc5" },
];

// =========================================
// SIX ACTIVITY LINES - NO DRAFT
// =========================================

const activitySeries = [
  {
    key: "submitted",
    label: "Submitted News",
    color: "#2875d7",
  },
  {
    key: "pending",
    label: "Pending News",
    color: "#e8b83f",
  },
  {
    key: "correction_required",
    label: "Correction Required News",
    color: "#dc8b18",
  },
  {
    key: "rejected",
    label: "Rejected News",
    color: "#dc424b",
  },
  {
    key: "approved",
    label: "Approved News",
    color: "#42b98b",
  },
  {
    key: "published",
    label: "Published News",
    color: "#8954c7",
  },
];

// =========================================
// STATUS BADGE
// =========================================

function StatusBadge({ status }) {
  const statusClass = {
    Submitted: "submitted",
    Approved: "approved",
    Pending: "pending",
    Rejected: "rejected",
    Published: "published",
    "Correction Required": "correction-required",
  };

  return (
    <span className={`editor-status ${statusClass[status] || ""}`}>
      {status || "Submitted"}
    </span>
  );
}

// =========================================
// FORMAT DATE
// =========================================

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// =========================================
// GET NEWS THUMBNAIL
// =========================================

function getThumbnailUrl(thumbnail) {
  if (!thumbnail) return null;

  if (typeof thumbnail === "object") {
    thumbnail =
      thumbnail.url ||
      thumbnail.fileUrl ||
      thumbnail.path ||
      thumbnail.location ||
      thumbnail.filename;
  }

  if (!thumbnail || typeof thumbnail !== "string") {
    return null;
  }

  if (/^(https?:\/\/|data:image\/)/i.test(thumbnail)) {
    return thumbnail;
  }

  const cleanPath = thumbnail.replace(/\\/g, "/").replace(/^\/+/, "");

  if (cleanPath.startsWith("uploads/")) {
    return `${API_URL}/${cleanPath}`;
  }

  return `${API_URL}/uploads/images/${encodeURIComponent(
    cleanPath.split("/").pop()
  )}`;
}

// =========================================
// GET IMAGE FROM NEWS MEDIA FILES
// =========================================

function getNewsThumbnail(news) {
  // First priority: existing thumbnail
  if (news.thumbnail) {
    const thumbnailUrl = getThumbnailUrl(news.thumbnail);
    if (thumbnailUrl) return thumbnailUrl;
  }

  let mediaFiles = news.media_files;

  // Parse JSON string if required
  if (typeof mediaFiles === "string") {
    try {
      mediaFiles = JSON.parse(mediaFiles);
    } catch {
      mediaFiles = [];
    }
  }

  if (!mediaFiles) return null;

  let images = [];

  // Object format: { images: [...] }
  if (!Array.isArray(mediaFiles) && typeof mediaFiles === "object") {
    images = [
      ...(Array.isArray(mediaFiles.images)
        ? mediaFiles.images
        : []),
      ...(Array.isArray(mediaFiles.image)
        ? mediaFiles.image
        : []),
    ];
  }

  // Array format: [{ category: "images", ... }]
  if (Array.isArray(mediaFiles)) {
    images = mediaFiles.filter((file) => {
      const category = (
        file.category ||
        file.type ||
        file.fieldname ||
        ""
      ).toLowerCase();

      const mimeType = (file.mimeType || file.mimetype || "").toLowerCase();

      return (
        category === "images" ||
        category === "image" ||
        mimeType.startsWith("image/")
      );
    });
  }

  if (images.length === 0) return null;

  return getThumbnailUrl(images[0]);
}

// =========================================
// NEWS STATUS
// =========================================

function getNewsStatus(news) {
  if (news.review_status) {
    return news.review_status;
  }

  if (news.status === "Pending") {
    return "Submitted";
  }

  return news.status || "Submitted";
}

// =========================================
// ACTIVITY VALUE HELPER
// =========================================

function getActivityValue(item, key) {
  const value =
    item[key] ??
    (key === "correction_required" ? item.correction : undefined);

  return Number(value) || 0;
}

// =========================================
// EDITOR DASHBOARD
// =========================================

function EditorDashboard() {
  const navigate = useNavigate();

  const [period, setPeriod] = useState("Weekly");

  const [editor, setEditor] = useState(null);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [recentNews, setRecentNews] = useState([]);
  const [activityData, setActivityData] = useState([]);
  const [statusDistribution, setStatusDistribution] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // =========================================
  // FETCH DASHBOARD DATA
  // =========================================

  const fetchDashboard = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        const storedUser = JSON.parse(
          sessionStorage.getItem("emAxisUser") || "{}"
        );

        const currentUser = storedUser.user || storedUser;
        const token = storedUser.token || currentUser.token;

        if (!token) {
          throw new Error(
            "Authentication token not found. Please login again."
          );
        }

        const apiPeriod =
          period === "Weekly" ? "Last 7 Days" : "Last 30 Days";

        const response = await fetch(
          `${API_URL}/api/editor/dashboard?period=${encodeURIComponent(
            apiPeriod
          )}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load editor dashboard."
          );
        }

        setEditor(data.editor || null);
        setDashboardStats(data.stats || {});

        setRecentNews(
          Array.isArray(data.recentNews)
            ? data.recentNews
            : []
        );

        // SIX STATUS ACTIVITY DATA
        // Draft intentionally excluded.

        setActivityData(
          Array.isArray(data.activity)
            ? data.activity.map((item) => ({
                ...item,
                submitted: Number(item.submitted) || 0,
                approved: Number(item.approved) || 0,
                published: Number(item.published) || 0,
                pending: Number(item.pending) || 0,
                correction_required:
                  Number(
                    item.correction_required ?? item.correction
                  ) || 0,
                rejected: Number(item.rejected) || 0,
              }))
            : []
        );

        const distribution = (
          Array.isArray(data.statusDistribution)
            ? data.statusDistribution
            : []
        ).map((item) => {
          const config = statusConfig.find(
            (status) => status.label === item.status
          );

          return {
            label: item.status,
            value: Number(item.count) || 0,
            color: config?.color || "#788393",
          };
        });

        setStatusDistribution(distribution);
      } catch (err) {
        console.error("EDITOR DASHBOARD ERROR:", err);
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // =========================================
  // STATISTICS
  // =========================================

  const statsValues = {
    total: Number(dashboardStats?.total_news) || 0,
    approved: Number(dashboardStats?.approved) || 0,
    pending: Number(dashboardStats?.pending) || 0,
    rejected: Number(dashboardStats?.rejected) || 0,
    correction:
      Number(dashboardStats?.correction_required) || 0,
  };

  // =========================================
  // DONUT CHART DATA
  // =========================================

  const distributionTotal = useMemo(() => {
    return statusDistribution.reduce(
      (total, item) => total + item.value,
      0
    );
  }, [statusDistribution]);

  const donutGradient = useMemo(() => {
    if (!distributionTotal) {
      return "#e9edf3";
    }

    let currentPercentage = 0;

    const segments = statusDistribution
      .filter((item) => item.value > 0)
      .map((item) => {
        const start = currentPercentage;

        currentPercentage +=
          (item.value / distributionTotal) * 100;

        return `${item.color} ${start}% ${currentPercentage}%`;
      });

    return `conic-gradient(${segments.join(", ")})`;
  }, [statusDistribution, distributionTotal]);

  // =========================================
  // REPORTER-STYLE LINE CHART
  // =========================================

  const chartValues = activityData.flatMap((item) =>
    activitySeries.map((series) =>
      getActivityValue(item, series.key)
    )
  );

  const highestActivity = Math.max(10, ...chartValues);
  const chartMax = Math.ceil(highestActivity / 10) * 10;

  const getChartX = (index, length) => {
    if (length <= 1) return 412;
    return 42 + (index * 740) / (length - 1);
  };

  const getChartY = (value) => {
    return 190 - (Number(value || 0) / chartMax) * 170;
  };

  const getChartPoints = (key) =>
    activityData
      .map((item, index) => {
        const x = getChartX(index, activityData.length);
        const y = getChartY(getActivityValue(item, key));
        return `${x},${y}`;
      })
      .join(" ");

  const getActivityDateLabel = (item) => {
    const rawDate = item.date || item.day || item.label || "";

    if (!rawDate) return "";

    const parsedDate = new Date(rawDate);

    if (!Number.isNaN(parsedDate.getTime())) {
      if (period === "Weekly") {
        return parsedDate.toLocaleDateString("en-US", {
          weekday: "short",
        });
      }

      return parsedDate.toLocaleDateString("en-US", {
        day: "2-digit",
      });
    }

    return rawDate;
  };

  // =========================================
  // RECENT NEWS SEARCH AND FILTER
  // =========================================

  const filteredNews = useMemo(() => {
    return recentNews.filter((news) => {
      const currentStatus = getNewsStatus(news);
      const searchText = search.toLowerCase();

      const matchesSearch =
        (news.news_slug || "")
          .toLowerCase()
          .includes(searchText) ||
        (news.reporter_name || "")
          .toLowerCase()
          .includes(searchText);

      const matchesStatus =
        statusFilter === "All" ||
        currentStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [recentNews, search, statusFilter]);

  const userName = editor?.full_name || "Editor";

  // =========================================
  // NAVIGATION
  // =========================================

  // Open NewsReview page and pass the selected news record.
  // NewsReview.jsx reads it using: location.state?.news
  const openNews = (selectedNews) => {
    if (!selectedNews?.id) {
      console.error("Selected news record is missing its ID:", selectedNews);
      return;
    }

    navigate("/editor/news-review", {
      state: { news: selectedNews },
    });
  };

  const openAllNews = () => {
    navigate("/editor/all-news");
  };

  // =========================================
  // RENDER
  // =========================================

  return (
    <div className="editor-dashboard-content">

      {/* WELCOME BANNER */}

      <section className="editor-welcome">
        <img
          src={EditorBanner}
          alt="EM-AXIS Editor Banner"
          className="editor-welcome-image"
        />

        <div className="editor-welcome-text">
          <h1>Welcome to EM-AXIS</h1>
          <h3>{userName}</h3>
          <p>
            Review, manage and track news stories
            <br />
            from one place.
          </p>
        </div>
      </section>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="editor-dashboard-error">
          <span>{error}</span>

          <button onClick={() => fetchDashboard()}>
            Retry
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className="editor-stats-grid">
        {statConfig.map((stat) => (
          <article
            className={`editor-stat-card ${stat.type}`}
            key={stat.title}
          >
            <div className="editor-stat-card-top">
              <span className="editor-stat-icon">
                {stat.icon}
              </span>

              <span className="editor-stat-label">
                {stat.title}
              </span>
            </div>

            <strong>
              {loading ? "..." : statsValues[stat.type]}
            </strong>

            <p>
              {stat.type === "total"
                ? "Total news records"
                : stat.title === "Pending Review"
                ? "Awaiting review"
                : `${stat.title} news`}
            </p>
          </article>
        ))}
      </section>

      {/* CHART SECTION */}

      <section className="editor-chart-grid">

        {/* NEWS ACTIVITY LINE CHART */}

        <div className="editor-panel overview-panel">

          <div className="panel-heading">
            <div>
              <h2>
                <span className="activity-heading-icon">▥</span>
                News Activity
              </h2>

              <p>
                Your news activity over the last{" "}
                {period === "Weekly" ? "7 days" : "30 days"}
              </p>
            </div>

            <div className="editor-chart-controls">

              <div className="editor-period-toggle">
                {periods.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={period === item ? "active" : ""}
                    onClick={() => setPeriod(item)}
                    disabled={loading}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="editor-refresh-btn"
                onClick={() => fetchDashboard(true)}
                disabled={loading || refreshing}
                title="Refresh dashboard"
              >
                {refreshing ? "↻" : "⟳"}
              </button>

            </div>
          </div>

          {/* SIX LEGENDS - NO DRAFT */}

          <div className="chart-legend">
            {activitySeries.map((series) => (
              <span key={series.key}>
                <i style={{ backgroundColor: series.color }} />
                {series.label}
              </span>
            ))}
          </div>

          {/* LINE CHART */}

          <div className="editor-line-chart">

            {loading ? (
              <p className="chart-message">
                Loading news activity...
              </p>
            ) : activityData.length > 0 ? (

              <div className="editor-svg-chart-wrapper">

                <svg
                  className="editor-svg-line-chart"
                  viewBox="0 0 810 245"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`${period} editor news activity chart`}
                >

                  {/* HORIZONTAL GRID LINES */}

                  {[0, 1, 2, 3, 4].map((i) => {
                    const y = 20 + i * 42.5;

                    const value = Math.round(
                      chartMax * (1 - i / 4)
                    );

                    return (
                      <g key={`horizontal-${i}`}>

                        <line
                          x1="42"
                          y1={y}
                          x2="782"
                          y2={y}
                          stroke="#e5eaf2"
                          strokeWidth="1"
                        />

                        <text
                          x="25"
                          y={y + 4}
                          textAnchor="end"
                          fill="#718096"
                          fontSize="12"
                        >
                          {value}
                        </text>

                      </g>
                    );
                  })}

                  {/* VERTICAL GRID LINES AND DATE LABELS */}

                  {activityData.map((item, index) => {
                    const x = getChartX(
                      index,
                      activityData.length
                    );

                    return (
                      <g key={`${item.date}-${index}`}>

                        <line
                          x1={x}
                          y1="20"
                          x2={x}
                          y2="190"
                          stroke="#edf0f5"
                          strokeWidth="1"
                        />

                        <text
                          x={x}
                          y="220"
                          textAnchor="middle"
                          fill="#34445c"
                          fontSize="12"
                        >
                          {getActivityDateLabel(item)}
                        </text>

                      </g>
                    );
                  })}

                  {/* SIX ACTIVITY LINES */}

                  {activitySeries.map((series) => (
                    <g key={series.key}>

                      <polyline
                        points={getChartPoints(series.key)}
                        fill="none"
                        stroke={series.color}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {activityData.map((item, index) => (
                        <circle
                          key={`${series.key}-${index}`}
                          cx={getChartX(
                            index,
                            activityData.length
                          )}
                          cy={getChartY(
                            getActivityValue(item, series.key)
                          )}
                          r="3.5"
                          fill={series.color}
                        >
                          <title>
                            {series.label}:{" "}
                            {getActivityValue(item, series.key)}{" "}
                            ({getActivityDateLabel(item)})
                          </title>
                        </circle>
                      ))}

                    </g>
                  ))}

                </svg>

              </div>

            ) : (
              <div className="editor-empty-state">
                <span>▥</span>
                <h3>No Activity Data Available</h3>
                <p>News activity will appear here.</p>
              </div>
            )}

          </div>
        </div>

        {/* NEWS STATUS DONUT CHART */}

        <div className="editor-panel distribution-panel">

          <div className="panel-heading">
            <h2>◕ &nbsp; News Status Overview</h2>
          </div>

          <div className="distribution-content">

            {loading ? (
              <div className="editor-empty-state">
                <h3>Loading Status Data...</h3>
              </div>
            ) : statusDistribution.length > 0 ? (

              <div className="editor-donut-layout">

                <div
                  className="editor-donut-chart"
                  style={{
                    background: donutGradient,
                  }}
                >
                  <div className="editor-donut-center">
                    <strong>{distributionTotal}</strong>
                    <span>Total News</span>
                  </div>
                </div>

                <div className="distribution-legend">

                  {statusDistribution.map((item) => {
                    const percentage = distributionTotal
                      ? (
                          (item.value / distributionTotal) * 100
                        ).toFixed(1)
                      : "0.0";

                    return (
                      <div
                        className="editor-donut-legend-item"
                        key={item.label}
                      >
                        <span className="editor-donut-label">
                          <i
                            style={{
                              background: item.color,
                            }}
                          />
                          {item.label}
                        </span>

                        <strong>{item.value}</strong>

                        <small>{percentage}%</small>
                      </div>
                    );
                  })}

                </div>
              </div>

            ) : (
              <div className="editor-empty-state">
                <span>◉</span>
                <h3>No Status Data Available</h3>
                <p>Status distribution will appear here.</p>
              </div>
            )}

          </div>
        </div>

      </section>

      {/* RECENT NEWS AND QUICK ACTIONS */}

      <section className="editor-bottom-grid">

        {/* RECENT NEWS */}

        <div className="editor-panel recent-news-panel">

          <div className="panel-heading">
            <h2>♧ &nbsp; Recent News Activity</h2>

            <button
              className="view-all-btn"
              onClick={openAllNews}
            >
              View All →
            </button>
          </div>

          {/* SEARCH AND FILTER */}

          <div className="editor-news-filters">

            <input
              type="text"
              placeholder="Search news or reporter..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Status</option>

              {statusConfig.map((item) => (
                <option
                  key={item.label}
                  value={item.label}
                >
                  {item.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("All");
              }}
            >
              Clear
            </button>

          </div>

          {/* NEWS TABLE */}

          <div className="editor-table-wrapper">

            <table className="editor-news-table">

              <thead>
                <tr>
                  <th>News ID</th>
                  <th>Thumbnail</th>
                  <th>News Slug</th>
                  <th>Reporter</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {loading ? (
                  <tr>
                    <td colSpan="7" className="empty-table-cell">
                      Loading recent news...
                    </td>
                  </tr>
                ) : filteredNews.length > 0 ? (

                  filteredNews.map((news) => {
                    const currentStatus = getNewsStatus(news);

                    const thumbnailUrl = getNewsThumbnail(news);

                    return (
                      <tr key={news.id}>

                        <td>{news.id}</td>

                        <td>
                          <div className="news-thumbnail">

                            {thumbnailUrl ? (
                              <img
                                src={thumbnailUrl}
                                alt="News"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              "▤"
                            )}

                          </div>
                        </td>

                        <td className="news-title-cell">
                          <strong>
                            {news.news_slug || "Untitled News"}
                          </strong>

                          <small>
                            {news.news_format || "—"}
                          </small>
                        </td>

                        <td>
                          {news.reporter_name || "Unknown"}
                        </td>

                        <td>
                          <StatusBadge status={currentStatus} />
                        </td>

                        <td>
                          {formatDate(
                            news.updated_at || news.created_at
                          )}
                        </td>

                        <td>
                          <button
                            className="review-btn"
                            type="button"
                            onClick={() => openNews(news)}
                          >
                            Review
                          </button>
                        </td>

                      </tr>
                    );
                  })

                ) : (
                  <tr>
                    <td colSpan="7" className="empty-table-cell">
                      <div className="editor-empty-state">
                        <span>▤</span>
                        <h3>No News Found</h3>
                        <p>
                          No news matches your search or selected status.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}

              </tbody>
            </table>
          </div>

          <div className="editor-table-footer">
            <span>
              Showing <strong>{filteredNews.length}</strong> of{" "}
              <strong>{recentNews.length}</strong> recent news
            </span>

            <span>
              Total News: <strong>{statsValues.total}</strong>
            </span>
          </div>

        </div>

        {/* QUICK ACTIONS */}

        <div className="editor-panel quick-actions-panel">

          <div className="panel-heading">
            <h2>ϟ &nbsp; Quick Actions</h2>
          </div>

          <div className="quick-actions-grid">

            <button
              className="quick-action review-action"
              onClick={openAllNews}
            >
              <span>▤</span>
              Review News
            </button>

            <button
              className="quick-action approve-action"
              onClick={openAllNews}
            >
              <span>✓</span>
              Approve News
            </button>

            <button
              className="quick-action reject-action"
              onClick={openAllNews}
            >
              <span>✕</span>
              Reject News
            </button>

            <button
              className="quick-action correction-action"
              onClick={openAllNews}
            >
              <span>✎</span>
              Add Feedback
            </button>

          </div>
        </div>

      </section>

    </div>
  );
}

export default EditorDashboard;