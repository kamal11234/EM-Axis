
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import "./EditorDashboard.css";
import RepoBanner from "../../assets/RepoBanner.png";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const periods = ["Weekly", "Monthly"];

const statConfig = [
  { title: "Total News", type: "total", icon: "▤" },
  { title: "Approved", type: "approved", icon: "✓" },
  { title: "Pending Review", type: "pending", icon: "◷" },
  { title: "Rejected", type: "rejected", icon: "✕" },
  { title: "Correction Required", type: "correction", icon: "!" },
];

const statusConfig = [
  { label: "Submitted", color: "#2875d7" },
  { label: "Approved", color: "#23965d" },
  { label: "Pending", color: "#bd8b17" },
  { label: "Rejected", color: "#dc424b" },
  { label: "Correction Required", color: "#e08c15" },
  { label: "Published", color: "#8954c7" },
];

const activitySeries = [
  {
    key: "submitted",
    label: "Submitted News",
    color: "#2875d7",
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
  {
    key: "pending",
    label: "Pending News",
    color: "#f2a51a",
  },
  {
    key: "correction_required",
    label: "Correction Required",
    color: "#e58b24",
  },
  {
    key: "rejected",
    label: "Rejected News",
    color: "#dc424b",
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
// THUMBNAIL URL
// =========================================

function getThumbnailUrl(thumbnail) {
  if (!thumbnail || typeof thumbnail !== "string") {
    return null;
  }

  if (/^https?:\/\//i.test(thumbnail)) {
    return thumbnail;
  }

  const cleanPath = thumbnail.replace(/^\/+/, "");

  const imagePath = cleanPath.startsWith("uploads/")
    ? cleanPath
    : `uploads/images/${cleanPath}`;

  return `${API_URL.replace(/\/+$/, "")}/${imagePath}`;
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

        // UI period -> existing backend period values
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

        setActivityData(
          Array.isArray(data.activity)
            ? data.activity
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
  // LINE CHART DATA
  // =========================================

  const chartWidth = 760;
  const chartHeight = 250;

  const chartPadding = {
    left: 48,
    right: 18,
    top: 24,
    bottom: 42,
  };

  const highestActivity = Math.max(
    0,
    ...activityData.flatMap((item) =>
      activitySeries.map((series) =>
        getActivityValue(item, series.key)
      )
    )
  );

  const maxActivity = Math.max(
    10,
    Math.ceil(highestActivity / 5) * 5
  );

  const lineChartData = useMemo(() => {
    const chartAreaWidth =
      chartWidth - chartPadding.left - chartPadding.right;

    const chartAreaHeight =
      chartHeight - chartPadding.top - chartPadding.bottom;

    return activitySeries.map((series) => {
      const points = activityData.map((item, index) => {
        const value = getActivityValue(item, series.key);

        const x =
          activityData.length <= 1
            ? chartPadding.left + chartAreaWidth / 2
            : chartPadding.left +
              (index / (activityData.length - 1)) *
                chartAreaWidth;

        const y =
          chartPadding.top +
          chartAreaHeight -
          (value / maxActivity) * chartAreaHeight;

        return {
          x,
          y,
          value,
          date: item.date,
          index,
        };
      });

      return {
        ...series,
        points,
        coordinates: points
          .map((point) => `${point.x},${point.y}`)
          .join(" "),
      };
    });
  }, [activityData, maxActivity]);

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

  const openNews = (newsId) => {
    window.location.href = `/editor/news/${newsId}`;
  };

  const openAllNews = () => {
    window.location.href = "/editor/all-news";
  };

  // =========================================
  // RENDER
  // =========================================

  return (
    <div className="editor-dashboard-content">

      {/* WELCOME BANNER */}

      <section className="editor-welcome">
        <img
          src={RepoBanner}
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
            <h2>
              <span className="activity-heading-icon">▥</span>
              News Activity
            </h2>

            <div className="editor-chart-controls">

              <div className="editor-period-toggle">
                {periods.map((item) => (
                  <button
                    key={item}
                    className={period === item ? "active" : ""}
                    onClick={() => setPeriod(item)}
                    disabled={loading}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <button
                className="editor-refresh-btn"
                onClick={() => fetchDashboard(true)}
                disabled={loading || refreshing}
                title="Refresh dashboard"
              >
                {refreshing ? "↻" : "⟳"}
              </button>

            </div>
          </div>

          {/* SIX LINE LEGEND */}

          <div className="chart-legend">
            {activitySeries.map((series) => (
              <span key={series.key}>
                <i
                  style={{ background: series.color }}
                />
                {series.label}
              </span>
            ))}
          </div>

          {/* LINE CHART */}

          <div className="editor-line-chart">

            {loading ? (
              <div className="editor-empty-state">
                <h3>Loading Activity...</h3>
              </div>
            ) : activityData.length > 0 ? (

              <div className="editor-svg-chart-wrapper">

                <svg
                  className="editor-svg-line-chart"
                  viewBox="0 0 760 250"
                  role="img"
                  aria-label="News activity showing six news statuses"
                >

                  {/* HORIZONTAL GRID LINES */}

                  {[0, 1, 2, 3, 4].map((value) => {
                    const y = 208 - value * 46;

                    const label = Number(
                      (maxActivity / 4) * value
                    )
                      .toFixed(1)
                      .replace(/\.0$/, "");

                    return (
                      <g key={value}>
                        <line
                          x1="48"
                          y1={y}
                          x2="742"
                          y2={y}
                          stroke="#e9edf3"
                          strokeWidth="1"
                        />

                        <text
                          x="36"
                          y={y + 4}
                          textAnchor="end"
                          className="line-chart-axis-label"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}

                  {/* VERTICAL GRID LINES */}

                  {activityData.map((item, index) => {
                    const width =
                      chartWidth -
                      chartPadding.left -
                      chartPadding.right;

                    const x =
                      activityData.length <= 1
                        ? 48 + width / 2
                        : 48 +
                          (index / (activityData.length - 1)) *
                            width;

                    return (
                      <line
                        key={`vertical-${index}`}
                        x1={x}
                        y1="24"
                        x2={x}
                        y2="208"
                        stroke="#f0f2f6"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* X AXIS */}

                  <line
                    x1="48"
                    y1="208"
                    x2="742"
                    y2="208"
                    stroke="#dce3ed"
                    strokeWidth="1"
                  />

                  {/* SIX LINE SERIES */}

                  {lineChartData.map((series) => (
                    <g key={series.key}>

                      {/* CONNECTING LINE */}

                      {series.points.length > 1 && (
                        <polyline
                          points={series.coordinates}
                          fill="none"
                          stroke={series.color}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {/* CIRCULAR DATA POINTS */}

                      {series.points.map((point) => (
                        <circle
                          key={`${series.key}-${point.index}`}
                          cx={point.x}
                          cy={point.y}
                          r="4"
                          fill={series.color}
                          stroke="#ffffff"
                          strokeWidth="1"
                        >
                          <title>
                            {series.label}: {point.value} ({point.date})
                          </title>
                        </circle>
                      ))}

                    </g>
                  ))}

                  {/* WEEKDAY / DATE LABELS */}

                  {activityData.map((item, index) => {
                    const width = 694;

                    const x =
                      activityData.length <= 1
                        ? 395
                        : 48 +
                          (index / (activityData.length - 1)) *
                            width;

                    return (
                      <text
                        key={`day-${index}`}
                        x={x}
                        y="232"
                        textAnchor="middle"
                        className="line-chart-axis-label"
                      >
                        {item.date}
                      </text>
                    );
                  })}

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

                {/* DONUT */}

                <div
                  className="editor-donut-chart"
                  style={{
                    background: donutGradient,
                  }}
                >
                  <div className="editor-donut-center">
                    <strong>{distributionTotal}</strong>
                    <span>Total</span>
                  </div>
                </div>

                {/* STATUS LEGEND */}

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

                    const thumbnailUrl = getThumbnailUrl(
                      news.thumbnail
                    );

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
                            onClick={() => openNews(news.id)}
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
            Showing {filteredNews.length} of {recentNews.length} news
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
