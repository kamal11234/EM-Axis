
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import headbanner2 from "../../assets/headbanner2.png";
import "./Headdashboard.css";

const API_URL = "http://localhost:5000";

function Headdashboard() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("Weekly");

  const [stats, setStats] = useState([
    { title: "Total Reporters", value: "...", icon: "👥", color: "blue" },
    { title: "Total Editors", value: "...", icon: "📝", color: "purple" },
    { title: "Total News Submitted", value: "...", icon: "▤", color: "green" },
    { title: "Total Published News", value: "...", icon: "✓", color: "orange" }
  ]);

  const [chart, setChart] = useState({
    labels: [],
    submitted: [],
    approved: [],
    published: []
  });

  const [chartLoading, setChartLoading] = useState(true);
  const [statusData, setStatusData] = useState([]);
  const [statusTotal, setStatusTotal] = useState(0);
  const [statusLoading, setStatusLoading] = useState(true);
  const [news, setNews] = useState([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [reporters, setReporters] = useState([]);
  const [reportersLoading, setReportersLoading] = useState(true);
  const [editors, setEditors] = useState([]);
  const [editorsLoading, setEditorsLoading] = useState(true);

  const storedUser = JSON.parse(
    sessionStorage.getItem("emAxisUser") || "{}"
  );

  const token =
    storedUser.token ||
    storedUser.accessToken ||
    storedUser.data?.token;

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  const currentDate = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  const getStatPath = (title) => {
    const paths = {
      "Total Reporters": "/channel-head/reporters",
      "Total Editors": "/channel-head/editors",
      "Total News Submitted": "/channel-head/all-news",
      "Total Published News": "/channel-head/all-news"
    };

    return paths[title];
  };

  // Profile image URL / Base64 handling
  const getProfileImage = (image) => {
    if (!image) return "";

    const value = String(image).trim();

    if (!value) return "";

    if (
      value.startsWith("data:image/") ||
      value.startsWith("http://") ||
      value.startsWith("https://")
    ) {
      return value;
    }

    if (value.startsWith("/")) {
      return `${API_URL}${value}`;
    }

    // Base64 image stored in database
    return `data:image/jpeg;base64,${value}`;
  };

  // Fetch Dashboard Statistics
  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const response = await fetch(
          `${API_URL}/api/channel-head/dashboard-stats`
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to fetch dashboard statistics");
        }

        const {
          total_reporters,
          total_editors,
          total_news_submitted,
          total_published_news
        } = data.stats;

        setStats([
          { title: "Total Reporters", value: total_reporters, icon: "👥", color: "blue" },
          { title: "Total Editors", value: total_editors, icon: "📝", color: "purple" },
          { title: "Total News Submitted", value: total_news_submitted, icon: "▤", color: "green" },
          { title: "Total Published News", value: total_published_news, icon: "✓", color: "orange" }
        ]);
      } catch (error) {
        console.error("Dashboard Stats Error:", error);
        setStats((previous) =>
          previous.map((item) => ({ ...item, value: "—" }))
        );
      }
    };

    fetchDashboardStats();
  }, []);

  // Fetch Weekly / Monthly News Activity
  useEffect(() => {
    const fetchNewsActivity = async () => {
      setChartLoading(true);

      try {
        const response = await fetch(
          `${API_URL}/api/channel-head/news-activity?period=${period}`
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to fetch news activity");
        }

        setChart(data.activity);
      } catch (error) {
        console.error("News Activity Error:", error);
        setChart({
          labels: [],
          submitted: [],
          approved: [],
          published: []
        });
      } finally {
        setChartLoading(false);
      }
    };

    fetchNewsActivity();
  }, [period]);

  // Fetch News Status Overview
  useEffect(() => {
    const fetchNewsStatus = async () => {
      setStatusLoading(true);

      try {
        const response = await fetch(
          `${API_URL}/api/channel-head/news-status`
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to fetch news status");
        }

        setStatusData(data.statusData || []);
        setStatusTotal(Number(data.total) || 0);
      } catch (error) {
        console.error("News Status Error:", error);
        setStatusData([]);
        setStatusTotal(0);
      } finally {
        setStatusLoading(false);
      }
    };

    fetchNewsStatus();
  }, []);

  // Fetch Recent News
  useEffect(() => {
    const fetchRecentNews = async () => {
      setNewsLoading(true);

      try {
        const response = await fetch(`${API_URL}/api/news`);
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to fetch news");
        }

        const actualNews = Array.isArray(data.news) ? data.news : [];

        setNews(
          actualNews
            .sort(
              (a, b) =>
                new Date(b.created_at) - new Date(a.created_at)
            )
            .slice(0, 5)
        );
      } catch (error) {
        console.error("Recent News Error:", error);
        setNews([]);
      } finally {
        setNewsLoading(false);
      }
    };

    fetchRecentNews();
  }, []);

  // Fetch Top Performing Reporters
  useEffect(() => {
    const fetchTopReporters = async () => {
      setReportersLoading(true);

      try {
        if (!token) {
          throw new Error("Login token not found.");
        }

        const response = await fetch(
          `${API_URL}/api/channel-head/top-reporters`,
          {
            method: "GET",
            headers: authHeaders
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to fetch top reporters.");
        }

        setReporters(
          Array.isArray(data.reporters) ? data.reporters : []
        );
      } catch (error) {
        console.error("TOP REPORTERS ERROR:", error);
        setReporters([]);
      } finally {
        setReportersLoading(false);
      }
    };

    fetchTopReporters();
  }, []);

  // Fetch Top Performing Editors
  useEffect(() => {
    const fetchTopEditors = async () => {
      setEditorsLoading(true);

      try {
        if (!token) {
          throw new Error("Login token not found.");
        }

        const response = await fetch(
          `${API_URL}/api/channel-head/top-editors`,
          {
            method: "GET",
            headers: authHeaders
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to fetch top editors.");
        }

        const actualEditors = Array.isArray(data.editors)
          ? data.editors
          : [];

        const sortedEditors = [...actualEditors].sort((a, b) => {
          const publishedDifference =
            Number(b.published || 0) - Number(a.published || 0);

          if (publishedDifference !== 0) return publishedDifference;

          const approvedDifference =
            Number(b.approved || 0) - Number(a.approved || 0);

          if (approvedDifference !== 0) return approvedDifference;

          return Number(b.total || 0) - Number(a.total || 0);
        });

        setEditors(sortedEditors.slice(0, 3));
      } catch (error) {
        console.error("Top Editors Error:", error);
        setEditors([]);
      } finally {
        setEditorsLoading(false);
      }
    };

    fetchTopEditors();
  }, []);

  const formatDate = (dateValue) => {
    if (!dateValue) return "—";

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  };

  const getStatusClass = (status) => {
    return String(status || "unknown")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const getInitials = (name) => {
    if (!name) return "U";

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  };

  // Chart Calculations
  const allValues = [
    ...chart.submitted,
    ...chart.approved,
    ...chart.published
  ].map(Number);

  const maxValue = Math.max(10, ...allValues);
  const chartMax = Math.ceil(maxValue / 10) * 10;

  const getX = (index, length) =>
    length <= 1 ? 412 : 42 + (index * 740) / (length - 1);

  const getY = (value) =>
    165 - (Number(value) / chartMax) * 150;

  const getPoints = (values) =>
    values
      .map((value, index) =>
        `${getX(index, values.length)},${getY(value)}`
      )
      .join(" ");

  const lines = [
    { values: chart.submitted, color: "#2876e5" },
    { values: chart.approved, color: "#42b883" },
    { values: chart.published, color: "#873bc5" }
  ];

  // Donut Chart Colors
  const statusColors = {
    pending: "#f5a623",
    approved: "#42b883",
    rejected: "#e05252",
    published: "#2876e5",
    other: "#9ca3af"
  };

  const donutGradient = (() => {
    if (statusTotal === 0) return "#e5eaf2 0% 100%";

    let currentPercentage = 0;

    return statusData
      .filter((item) => Number(item.count) > 0)
      .map((item) => {
        const start = currentPercentage;

        currentPercentage +=
          (Number(item.count) / statusTotal) * 100;

        const color =
          statusColors[item.color] || statusColors.other;

        return `${color} ${start}% ${currentPercentage}%`;
      })
      .join(", ");
  })();

  return (
    <div className="ch-dashboard">

      {/* Welcome Banner */}
      <section
        className="ch-welcome-banner"
        style={{ backgroundImage: `url(${headbanner2})` }}
      >
        <div className="welcome-content">
          <h1>Welcome back, Channel Head!</h1>
          <p>Overview of your news management system.</p>

          <div className="welcome-date">
            <span>▦</span>
            {currentDate}
          </div>
        </div>
      </section>

      {/* Statistics Cards */}
      <section className="ch-stats-grid">
        {stats.map((item) => (
          <div className="ch-stat-card" key={item.title}>
            <div className={`stat-icon ${item.color}`}>
              {item.icon}
            </div>

            <div className="stat-info">
              <p>{item.title}</p>
              <h2>{item.value}</h2>
            </div>

            <button
              type="button"
              className="stat-arrow"
              aria-label={`View ${item.title}`}
              onClick={() => navigate(getStatPath(item.title))}
            >
              ›
            </button>
          </div>
        ))}
      </section>

      {/* Charts Section */}
      <section className="ch-charts-grid">

        {/* News Activity */}
        <div className="ch-panel activity-panel">
          <div className="ch-panel-heading">
            <h3>
              <span className="heading-icon">▥</span>
              News Activity
            </h3>

            <div className="period-switch">
              <button
                type="button"
                className={period === "Weekly" ? "active" : ""}
                onClick={() => setPeriod("Weekly")}
              >
                Weekly
              </button>

              <button
                type="button"
                className={period === "Monthly" ? "active" : ""}
                onClick={() => setPeriod("Monthly")}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="chart-legend">
            <span><i className="legend-blue"></i>Submitted News</span>
            <span><i className="legend-green"></i>Approved News</span>
            <span><i className="legend-purple"></i>Published News</span>
          </div>

          <div className="line-chart">
            {chartLoading ? (
              <p className="chart-message">Loading news activity...</p>
            ) : chart.labels.length === 0 ? (
              <p className="chart-message">No news activity available.</p>
            ) : (
              <svg
                viewBox="0 0 810 205"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${period} news activity chart`}
              >
                {[0, 1, 2, 3, 4].map((i) => {
                  const y = 15 + i * 37.5;
                  const value = Math.round(chartMax * (1 - i / 4));

                  return (
                    <g key={i}>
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

                {chart.labels.map((label, index) => {
                  const x = getX(index, chart.labels.length);

                  return (
                    <g key={`${label}-${index}`}>
                      <line
                        x1={x}
                        y1="15"
                        x2={x}
                        y2="165"
                        stroke="#edf0f5"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y="190"
                        textAnchor="middle"
                        fill="#34445c"
                        fontSize="12"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {lines.map((line, index) => (
                  <g key={index}>
                    <polyline
                      points={getPoints(line.values)}
                      fill="none"
                      stroke={line.color}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {line.values.map((value, i) => (
                      <circle
                        key={i}
                        cx={getX(i, line.values.length)}
                        cy={getY(value)}
                        r="4"
                        fill={line.color}
                      />
                    ))}
                  </g>
                ))}
              </svg>
            )}
          </div>
        </div>

        {/* News Status Overview */}
        <div className="ch-panel status-panel">
          <h3>
            <span className="heading-icon">◕</span>
            News Status Overview
          </h3>

          <div className="status-content">
            <div className="donut-wrapper">
              <div
                className="donut-chart"
                style={{
                  background: `conic-gradient(${donutGradient})`
                }}
              >
                <div className="donut-center">
                  <h2>{statusLoading ? "..." : statusTotal}</h2>
                  <span>Total</span>
                </div>
              </div>
            </div>

            <div className="status-legend">
              {statusLoading ? (
                <p className="chart-message">Loading status...</p>
              ) : statusData.length === 0 ? (
                <p className="chart-message">No status data available.</p>
              ) : (
                statusData.map((item) => (
                  <div className="status-row" key={item.label}>
                    <i className={`status-dot ${item.color}`}></i>
                    <span>{item.label}</span>
                    <strong>{item.count}</strong>
                    <small>{item.percentage}%</small>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recent News Activity */}
      <section className="ch-recent-section">
        <div className="ch-panel recent-news-panel">
          <div className="ch-panel-heading">
            <h3>
              <span className="heading-icon">▤</span>
              Recent News Activity
            </h3>

            <button
              type="button"
              className="view-all-btn"
              onClick={() => navigate("/channel-head/all-news")}
            >
              View All News <span>→</span>
            </button>
          </div>

          <div className="news-table-wrapper">
            <table className="ch-news-table">
              <thead>
                <tr>
                  <th>News Title</th>
                  <th>Reporter</th>
                  <th>Category</th>
                  <th>Submission Date</th>
                  <th>Editor</th>
                  <th>Status</th>
                  <th>View Details</th>
                </tr>
              </thead>

              <tbody>
                {newsLoading ? (
                  <tr>
                    <td colSpan="7" className="chart-message">Loading news...</td>
                  </tr>
                ) : news.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="chart-message">No news available in database.</td>
                  </tr>
                ) : (
                  news.map((item) => (
                    <tr key={item.id}>
                      <td>{item.title || item.news_slug || "—"}</td>
                      <td>{item.reporter_name || "—"}</td>
                      <td>{item.format || "—"}</td>
                      <td>{formatDate(item.created_at)}</td>
                      <td>—</td>
                      <td>
                        <span className={`news-status ${getStatusClass(item.status)}`}>
                          <i></i>
                          {item.status || "Unknown"}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="view-btn"
                          title={`News ID: ${item.id}`}
                          onClick={() => navigate("/channel-head/all-news")}
                        >
                          ◉ View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Top Performing Reporters and Editors */}
      <section className="ch-performance-grid">

        {/* Top Performing Reporters */}
        <div className="ch-panel top-reporters-panel">
          <h3>
            <span className="heading-icon trophy-icon">🏆</span>
            Top Performing Reporters
          </h3>

          <div className="reporter-table-heading">
            <span></span>
            <span>Total Submitted</span>
            <span>Published</span>
          </div>

          {reportersLoading ? (
            <p className="chart-message">Loading reporters...</p>
          ) : reporters.length === 0 ? (
            <p className="chart-message">No reporters available in database.</p>
          ) : (
            reporters.map((reporter) => (
              <div className="top-reporter-row" key={reporter.id}>
                <div className="reporter-person">
                  <div className="reporter-avatar">
                    {reporter.profile_image ? (
                      <img
                        src={getProfileImage(reporter.profile_image)}
                        alt={reporter.name || "Reporter"}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="avatar-fallback">
                        {getInitials(reporter.name)}
                      </span>
                    )}
                  </div>

                  <div className="reporter-details">
                    <strong>{reporter.name}</strong>
                    <span>Reporter</span>
                  </div>
                </div>

                <strong className="reporter-number">
                  {reporter.total ?? 0}
                </strong>

                <strong className="reporter-number">
                  {reporter.published ?? 0}
                </strong>
              </div>
            ))
          )}
        </div>

        {/* Top Performing Editors */}
        <div className="ch-panel top-editors-panel">
          <h3>
            <span className="heading-icon trophy-icon">🏆</span>
            Top Performing Editors
          </h3>

          <div className="editor-table-heading">
            <span></span>
            <span>Total Handled</span>
            <span>Approved</span>
            <span>Published</span>
          </div>

          {editorsLoading ? (
            <p className="chart-message">Loading editors...</p>
          ) : editors.length === 0 ? (
            <p className="chart-message">No editor performance data available.</p>
          ) : (
            editors.map((editor) => (
              <div className="top-editor-row" key={editor.id}>
                <div className="editor-person">
                  <div className="editor-avatar">
                    {editor.profile_image ? (
                      <img
                        src={getProfileImage(editor.profile_image)}
                        alt={editor.name || "Editor"}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="avatar-fallback">
                        {getInitials(editor.name)}
                      </span>
                    )}
                  </div>

                  <div className="editor-details">
                    <strong>{editor.name}</strong>
                    <span>Editor</span>
                  </div>
                </div>

                <strong className="editor-number">
                  {editor.total ?? 0}
                </strong>

                <strong className="editor-number">
                  {editor.approved ?? 0}
                </strong>

                <strong className="editor-number">
                  {editor.published ?? 0}
                </strong>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export default Headdashboard;
