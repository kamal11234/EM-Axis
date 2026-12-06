
import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./ReportsAnalytics.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = `${API_BASE}/api/channel-head/reports-analytics`;

const FORMATS = ["AV", "AVB", "TikTak", "WKT", "PKG", "One-to-One"];

const numberValue = (value) => Number(value || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase() || "—";

const toDateInput = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getDateRange = (range, customStart, customEnd) => {
  const today = new Date();
  const end = toDateInput(today);

  if (range === "All Time") {
    return {
      startDate: "2020-01-01",
      endDate: end,
    };
  }

  if (range === "Today") {
    return {
      startDate: end,
      endDate: end,
    };
  }

  if (range === "This Week") {
    const start = new Date(today);
    const day = start.getDay();

    start.setDate(start.getDate() - (day === 0 ? 6 : day - 1));

    return {
      startDate: toDateInput(start),
      endDate: end,
    };
  }

  if (range === "This Month") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);

    return {
      startDate: toDateInput(start),
      endDate: end,
    };
  }

  if (range === "Custom Range") {
    return {
      startDate: customStart,
      endDate: customEnd,
    };
  }

  return {
    startDate: "",
    endDate: "",
  };
};

function TrendChart({ data = [] }) {
  const safeData = Array.isArray(data) ? data : [];

  if (!safeData.length) {
    return <div className="ra-empty">No trend data available.</div>;
  }

  const maxValue = Math.max(
    5,
    ...safeData.map((item) => numberValue(item.submitted))
  );

  const points = safeData.map((item, index) => ({
    x:
      safeData.length === 1
        ? 320
        : 45 + index * (535 / (safeData.length - 1)),
    y: 112 - (numberValue(item.submitted) / maxValue) * 100,
    value: numberValue(item.submitted),
    label: item.label || item.month || item.date || `Item ${index + 1}`,
  }));

  const path = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
    )
    .join(" ");

  const areaPath = `${path} L ${
    points[points.length - 1].x
  } 120 L ${points[0].x} 120 Z`;

  // Maximum 7 date labels on the X-axis
  const labelInterval = Math.max(
    1,
    Math.ceil(points.length / 7)
  );

  return (
    <svg
      className="ra-trend-svg"
      viewBox="0 0 620 155"
      preserveAspectRatio="none"
    >
      {[20, 53, 86, 120].map((y, index) => (
        <g key={y}>
          <line
            x1="32"
            y1={y}
            x2="610"
            y2={y}
            className="ra-grid-line"
          />

          <text
            x="22"
            y={y + 4}
            textAnchor="end"
            className="ra-axis-label"
          >
            {Math.round((maxValue / 3) * (3 - index))}
          </text>
        </g>
      ))}

      <path d={areaPath} className="ra-chart-area" />
      <path d={path} className="ra-chart-line" />

      {points.map((point, index) => {
        const showLabel =
          index % labelInterval === 0 ||
          index === points.length - 1;

        return (
          <g key={`${point.label}-${index}`}>
            <title>
              {point.label}: {point.value} submitted
            </title>

            <circle
              cx={point.x}
              cy={point.y}
              r="3.5"
              className="ra-chart-dot"
            />

            {showLabel && (
              <text
                x={point.x}
                y="143"
                textAnchor="middle"
                className="ra-axis-label ra-day-label"
              >
                {point.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function CategoryChart({ data = [] }) {
  const maxValue = Math.max(
    1,
    ...data.map((item) => numberValue(item.count))
  );

  return (
    <div className="ra-category-chart">
      {data.map((item) => (
        <div className="ra-category-column" key={item.format}>
          <span className="ra-bar-value">
            {numberValue(item.count)}
          </span>

          <div className="ra-category-bar-area">
            <div
              className="ra-category-bar"
              style={{
                height: `${(numberValue(item.count) / maxValue) * 100}%`,
              }}
            />
          </div>

          <span className="ra-category-label">{item.format}</span>
        </div>
      ))}
    </div>
  );
}

function MonthlyChart({ data = [] }) {
  const maxValue = Math.max(
    1,
    ...data.map((item) => numberValue(item.published))
  );

  if (!data.length) {
    return <div className="ra-empty">No monthly data available.</div>;
  }

  return (
    <div className="ra-monthly-chart">
      {data.map((item, index) => (
        <div
          className="ra-month-column"
          key={`${item.month}-${index}`}
          title={`${item.month}: ${numberValue(item.published)} published`}
        >
          <span className="ra-bar-value">
            {numberValue(item.published)}
          </span>

          <div className="ra-month-bar-area">
            <div
              className="ra-month-bar"
              style={{
                height: `${
                  (numberValue(item.published) / maxValue) * 100
                }%`,
              }}
            />
          </div>

          <span className="ra-category-label">
            {item.month}
          </span>
        </div>
      ))}
    </div>
  );
}

function StatCard({ icon, value, label, color }) {
  return (
    <div className={`ra-stat-card ra-stat-${color}`}>
      <div className={`ra-stat-icon ra-icon-${color}`}>
        {icon}
      </div>

      <div className="ra-stat-content">
        <h2>{numberValue(value).toLocaleString("en-IN")}</h2>
        <p>{label}</p>
      </div>
    </div>
  );
}

function ReportsAnalytics() {
  // Default filter: All Time
  const [dateRange, setDateRange] = useState("All Time");

  const [category, setCategory] = useState("All Formats");
  const [reporter, setReporter] = useState("All Reporters");
  const [editor, setEditor] = useState("All Editors");
  const [period, setPeriod] = useState("Monthly");

  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const [report, setReport] = useState({
    stats: {},
    formatDistribution: [],
    reporterPerformance: [],
    editorPerformance: [],
    monthlyTrend: [],
    recentActivity: [],
  });

  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [error, setError] = useState("");

  // Fetch actual database data
  const loadReport = useCallback(async () => {
    if (
      dateRange === "Custom Range" &&
      (!customStart || !customEnd)
    ) {
      setError("Please select both start date and end date.");
      return;
    }

    if (
      dateRange === "Custom Range" &&
      customStart > customEnd
    ) {
      setError("Start date cannot be after end date.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const { startDate, endDate } = getDateRange(
        dateRange,
        customStart,
        customEnd
      );

      const params = new URLSearchParams();

      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      if (category !== "All Formats") {
        params.set("format", category);
      }

      if (reporter !== "All Reporters") {
        params.set("reporterId", reporter);
      }

      if (editor !== "All Editors") {
        params.set("editorId", editor);
      }

      params.set("period", period);

      const response = await fetch(
        `${API_URL}?${params.toString()}`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load reports and analytics."
        );
      }

      setReport({
        stats: result.stats || {},

        formatDistribution: Array.isArray(result.formatDistribution)
          ? result.formatDistribution
          : [],

        reporterPerformance: Array.isArray(result.reporterPerformance)
          ? result.reporterPerformance
          : [],

        editorPerformance: Array.isArray(result.editorPerformance)
          ? result.editorPerformance
          : [],

        monthlyTrend: Array.isArray(result.monthlyTrend)
          ? result.monthlyTrend
          : [],

        recentActivity: Array.isArray(result.recentActivity)
          ? result.recentActivity
          : [],
      });

      setGenerated(true);
    } catch (err) {
      console.error("Reports Analytics Error:", err);
      setError(err.message || "Something went wrong.");
      setGenerated(false);
    } finally {
      setLoading(false);
    }
  }, [
    dateRange,
    customStart,
    customEnd,
    category,
    reporter,
    editor,
    period,
  ]);

  // Load report when page opens
  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const filteredReporters = report.reporterPerformance;
  const filteredEditors = report.editorPerformance;

  const trendData = useMemo(() => {
    return report.monthlyTrend.map((item) => ({
      ...item,
      submitted: numberValue(item.submitted),
    }));
  }, [report.monthlyTrend]);

  const formatData = useMemo(() => {
    const existing = report.formatDistribution;

    return FORMATS.map((format) => {
      const found = existing.find(
        (item) =>
          String(item.format || item.news_format).toLowerCase() ===
          format.toLowerCase()
      );

      return {
        format,
        count: numberValue(found?.count ?? found?.total),
      };
    });
  }, [report.formatDistribution]);

  const monthlyPublished = useMemo(() => {
  const monthlyMap = new Map();

  report.monthlyTrend.forEach((item) => {
    const rawDate =
      item.date ||
      item.month ||
      item.bucket_start ||
      item.label;

    if (!rawDate) return;

    const parsedDate = new Date(rawDate);

    let monthKey;
    let monthLabel;

    if (!Number.isNaN(parsedDate.getTime())) {
      const year = parsedDate.getFullYear();
      const month = String(
        parsedDate.getMonth() + 1
      ).padStart(2, "0");

      monthKey = `${year}-${month}`;

      monthLabel = parsedDate.toLocaleString("en-IN", {
        month: "short",
        year: "2-digit",
      });
    } else {
      // Fallback when backend sends a month label
      monthKey = String(rawDate);
      monthLabel = String(rawDate);
    }

    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, {
        month: monthLabel,
        published: 0,
      });
    }

    monthlyMap.get(monthKey).published += numberValue(
      item.published
    );
  });

  return Array.from(monthlyMap.values());
}, [report.monthlyTrend]);
  // Reset filters
  const resetFilters = () => {
    setDateRange("All Time");
    setCategory("All Formats");
    setReporter("All Reporters");
    setEditor("All Editors");
    setPeriod("Monthly");
    setCustomStart("");
    setCustomEnd("");
  };

  // Export actual report data
  const exportReport = () => {
    const stats = report.stats;

    const rows = [
      ["EM-AXIS Reports & Analytics"],
      ["Date Range", dateRange],
      ["News Format", category],
      ["Reporter", reporter],
      ["Editor", editor],
      [],
      ["Report Summary"],
      ["Metric", "Value"],
      ["Total News Submitted", numberValue(stats.totalNews)],
      ["Total Approved News", numberValue(stats.approved)],
      ["Total Rejected News", numberValue(stats.rejected)],
      ["Total Published News", numberValue(stats.published)],
      ["Pending Review", numberValue(stats.pending)],
      [],
      ["News Format Distribution"],
      ["Format", "Total"],
      ...formatData.map((item) => [
        item.format,
        item.count,
      ]),
      [],
      ["Reporter Performance"],
      [
        "Reporter",
        "Total News",
        "Approved",
        "Rejected",
        "Published",
        "Performance",
      ],
      ...filteredReporters.map((item) => [
        item.name || item.reporter_name,
        numberValue(item.total ?? item.totalNews),
        numberValue(item.approved),
        numberValue(item.rejected),
        numberValue(item.published),
        `${numberValue(item.performance)}%`,
      ]),
      [],
      ["Editor Performance"],
      [
        "Editor",
        "Total Reviewed",
        "Approved",
        "Rejected",
        "Published",
      ],
      ...filteredEditors.map((item) => [
        item.name || item.editor_name,
        numberValue(item.totalReviewed ?? item.total),
        numberValue(item.approved),
        numberValue(item.rejected),
        numberValue(item.published),
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((cell) =>
            `"${String(cell ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "EM-AXIS-Reports-Analytics.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const stats = report.stats;

  const total = numberValue(stats.totalNews);
  const pending = numberValue(stats.pending);
  const approved = numberValue(stats.approved);
  const rejected = numberValue(stats.rejected);
  const published = numberValue(stats.published);

  const percentage = (value) =>
    total > 0
      ? `${((value / total) * 100).toFixed(1)}%`
      : "0%";

  const donutStyle = {
    background: `conic-gradient(
      #f59e0b 0% ${total ? (pending / total) * 100 : 0}%,
      #2475df ${total ? (pending / total) * 100 : 0}% ${total ? ((pending + approved) / total) * 100 : 0}%,
      #e34d59 ${total ? ((pending + approved) / total) * 100 : 0}% ${total ? ((pending + approved + rejected) / total) * 100 : 0}%,
      #19a66a ${total ? ((pending + approved + rejected) / total) * 100 : 0}% 100%
    )`,
  };

  return (
    <div className="ra-page">
      {/* PAGE HEADING */}
      <div className="ra-page-heading">
        <div>
          <h1>Reports &amp; Analytics</h1>
          <p>
            Analyze news activities, reporter performance and editorial
            statistics.
          </p>
        </div>

        <button
          className="ra-export-btn"
          onClick={exportReport}
          disabled={loading}
        >
          <span>⇩</span> Export Report
        </button>
      </div>

      {/* FILTERS */}
      <div className="ra-filter-panel">
        <div className="ra-filter-group ra-date-group">
          <span className="ra-filter-icon">▦</span>
          <strong>Date Range:</strong>

          {[
            "All Time",
            "Today",
            "This Week",
            "This Month",
          ].map((item) => (
            <button
              type="button"
              key={item}
              className={`ra-date-btn ${
                dateRange === item ? "active" : ""
              }`}
              onClick={() => setDateRange(item)}
            >
              {item}
            </button>
          ))}

          <div className="ra-custom-date">
            <button
              type="button"
              className={`ra-date-btn ${
                dateRange === "Custom Range" ? "active" : ""
              }`}
              onClick={() => setDateRange("Custom Range")}
            >
              Custom Range <span>▦</span>
            </button>
          </div>
        </div>

        {dateRange === "Custom Range" && (
          <div className="ra-custom-inputs">
            <input
              type="date"
              aria-label="Start date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />

            <span>to</span>

            <input
              type="date"
              aria-label="End date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        )}

        <div className="ra-filter-divider" />

        <label className="ra-select-group">
          <strong>News Format:</strong>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option>All Formats</option>

            {FORMATS.map((format) => (
              <option key={format}>{format}</option>
            ))}
          </select>
        </label>

        <label className="ra-select-group">
          <strong>Reporter:</strong>

          <select
            value={reporter}
            onChange={(e) => setReporter(e.target.value)}
          >
            <option value="All Reporters">All Reporters</option>

            {filteredReporters.map((item) => (
              <option
                key={item.reporter_id || item.id || item.name}
                value={item.reporter_id || item.id}
              >
                {item.name || item.reporter_name}
              </option>
            ))}
          </select>
        </label>

        <label className="ra-select-group">
          <strong>Editor:</strong>

          <select
            value={editor}
            onChange={(e) => setEditor(e.target.value)}
          >
            <option value="All Editors">All Editors</option>

            {filteredEditors.map((item) => (
              <option
                key={item.editor_id || item.id || item.name}
                value={item.editor_id || item.id}
              >
                {item.name || item.editor_name}
              </option>
            ))}
          </select>
        </label>

        <div className="ra-filter-actions">
          <button
            type="button"
            className="ra-generate-btn"
            onClick={loadReport}
            disabled={loading}
          >
            {loading ? "Loading..." : "▥ Generate Report"}
          </button>

          <button
            type="button"
            className="ra-reset-btn"
            onClick={resetFilters}
            disabled={loading}
          >
            ↻ Reset Filters
          </button>
        </div>
      </div>

      {error && (
        <div className="ra-generated-message" role="alert">
          {error}
        </div>
      )}

      {generated && !error && (
        <div className="ra-generated-message">
          <span>✓</span>
          Report loaded successfully from database.
        </div>
      )}

      {/* STATISTICS */}
      <div className="ra-stats-grid">
        <StatCard
          icon="▤"
          value={total}
          label="Total News Submitted"
          color="blue"
        />

        <StatCard
          icon="✓"
          value={approved}
          label="Total Approved News"
          color="green"
        />

        <StatCard
          icon="×"
          value={rejected}
          label="Total Rejected News"
          color="red"
        />

        <StatCard
          icon="⚑"
          value={published}
          label="Total Published News"
          color="mint"
        />
      </div>

      {/* CHARTS ROW 1 */}
      <div className="ra-chart-grid">
        <section className="ra-panel ra-trend-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">⌁</span>
              News Submission Trends
            </h3>

            <div className="ra-period-tabs">
              {["Daily", "Weekly", "Monthly"].map((item) => (
                <button
                  type="button"
                  key={item}
                  className={period === item ? "active" : ""}
                  onClick={() => setPeriod(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <TrendChart data={trendData} />
        </section>

        <section className="ra-panel ra-status-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">◕</span>
              News Status Distribution
            </h3>
          </div>

          <div className="ra-status-content">
            <div className="ra-donut" style={donutStyle}>
              <div className="ra-donut-center">
                <strong>{total}</strong>
                <span>Total</span>
              </div>
            </div>

            <div className="ra-status-legend">
              <div>
                <i className="ra-dot orange" />
                <span>Pending Review</span>
                <strong>{pending} ({percentage(pending)})</strong>
              </div>

              <div>
                <i className="ra-dot blue" />
                <span>Approved</span>
                <strong>{approved} ({percentage(approved)})</strong>
              </div>

              <div>
                <i className="ra-dot red" />
                <span>Rejected</span>
                <strong>{rejected} ({percentage(rejected)})</strong>
              </div>

              <div>
                <i className="ra-dot green" />
                <span>Published</span>
                <strong>{published} ({percentage(published)})</strong>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* CHARTS ROW 2 */}
      <div className="ra-chart-grid ra-second-chart-grid">
        <section className="ra-panel ra-distribution-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">▥</span>
              News Format Distribution
            </h3>
          </div>

          <CategoryChart data={formatData} />
        </section>

        <section className="ra-panel ra-monthly-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">▦</span>
              Monthly Published News
            </h3>
          </div>

          <MonthlyChart data={monthlyPublished} />
        </section>
      </div>

      {/* REPORTER AND EDITOR PERFORMANCE */}
      <div className="ra-bottom-grid">
        <section className="ra-panel ra-performance-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">♜</span>
              Reporter Performance
            </h3>
          </div>

          <div className="ra-table-wrapper">
            <table className="ra-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Reporter</th>
                  <th>Total News</th>
                  <th>Approved</th>
                  <th>Rejected</th>
                  <th>Published</th>
                  <th>Performance</th>
                </tr>
              </thead>

              <tbody>
                {filteredReporters.map((item, index) => {
                  const name =
                    item.name || item.reporter_name || "Unknown";

                  const performance = numberValue(item.performance);

                  return (
                    <tr key={item.reporter_id || item.id || index}>
                      <td>{index + 1}</td>

                      <td>
                        <div className="ra-person">
                          <span className="ra-avatar">
                            {getInitials(name)}
                          </span>

                          <strong>{name}</strong>
                        </div>
                      </td>

                      <td>
                        {numberValue(item.total ?? item.totalNews)}
                      </td>

                      <td>{numberValue(item.approved)}</td>
                      <td>{numberValue(item.rejected)}</td>
                      <td>{numberValue(item.published)}</td>

                      <td>
                        <div className="ra-performance">
                          <div>
                            <span
                              style={{
                                width: `${performance}%`,
                              }}
                            />
                          </div>

                          <strong>{performance}%</strong>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredReporters.length === 0 && (
                  <tr>
                    <td colSpan="7" className="ra-empty">
                      No reporter records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* EDITOR PERFORMANCE */}
        <section className="ra-panel ra-editor-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">⬟</span>
              Editor Performance
            </h3>
          </div>

          <div className="ra-table-wrapper">
            <table className="ra-table ra-editor-table">
              <thead>
                <tr>
                  <th>Editor</th>
                  <th>Total Reviewed</th>
                  <th>Approved</th>
                  <th>Rejected</th>
                  <th>Avg. Review Time</th>
                </tr>
              </thead>

              <tbody>
                {filteredEditors.map((item, index) => {
                  const name =
                    item.name || item.editor_name || "Unknown";

                  return (
                    <tr key={item.editor_id || item.id || index}>
                      <td>
                        <div className="ra-person">
                          <span className="ra-avatar">
                            {getInitials(name)}
                          </span>

                          <strong>{name}</strong>
                        </div>
                      </td>

                      <td>
                        {numberValue(
                          item.totalReviewed ?? item.total
                        )}
                      </td>

                      <td>{numberValue(item.approved)}</td>
                      <td>{numberValue(item.rejected)}</td>

                      <td>
                        {item.avgReviewTime ||
                          item.avg_review_time ||
                          "—"}
                      </td>
                    </tr>
                  );
                })}

                {filteredEditors.length === 0 && (
                  <tr>
                    <td colSpan="5" className="ra-empty">
                      No editor records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* RECENT ACTIVITY */}
        <section className="ra-panel ra-activity-panel">
          <div className="ra-panel-heading">
            <h3>
              <span className="ra-heading-icon">◷</span>
              Recent Activity Summary
            </h3>
          </div>

          <div className="ra-activity-list">
            {report.recentActivity.map((item, index) => {
              const status = String(
                item.status || "Submitted"
              ).toLowerCase();

              const type = status.includes("reject")
                ? "red"
                : status.includes("approv") ||
                  status.includes("publish")
                ? "green"
                : "blue";

              const title =
                item.title ||
                item.news_slug ||
                item.news_title ||
                "News activity";

              return (
                <div
                  className="ra-activity-item"
                  key={item.id || index}
                >
                  <i className={`ra-activity-dot ${type}`} />

                  <div className="ra-activity-text">
                    <strong>
                      {status}: "{title}"
                    </strong>

                    <span>
                      {formatDate(
                        item.reviewed_at || item.created_at
                      )}
                    </span>
                  </div>
                </div>
              );
            })}

            {report.recentActivity.length === 0 && (
              <div className="ra-empty">
                No recent activity found.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default ReportsAnalytics;
