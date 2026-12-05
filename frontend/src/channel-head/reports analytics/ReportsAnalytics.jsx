
import React, { useMemo, useState } from "react";
import "./ReportsAnalytics.css";

const initialReporters = [
  { name: "Rohan Sharma", total: 48, approved: 40, rejected: 8, published: 38, performance: 92, avatar: "RS" },
  { name: "Aman Verma", total: 42, approved: 34, rejected: 6, published: 32, performance: 90, avatar: "AV" },
  { name: "Sneha Iyer", total: 37, approved: 30, rejected: 7, published: 28, performance: 88, avatar: "SI" },
  { name: "Vikram Rao", total: 33, approved: 26, rejected: 5, published: 24, performance: 85, avatar: "VR" },
  { name: "Kavya Nair", total: 29, approved: 23, rejected: 4, published: 21, performance: 83, avatar: "KN" },
];

const initialEditors = [
  { name: "Priya Desai", total: 96, approved: 78, rejected: 18, time: "1.5 hrs", avatar: "PD" },
  { name: "Rajat Kapoor", total: 88, approved: 72, rejected: 16, time: "1.6 hrs", avatar: "RK" },
  { name: "Ankit Mehta", total: 76, approved: 63, rejected: 13, time: "1.7 hrs", avatar: "AM" },
  { name: "Aditi Sharma", total: 70, approved: 58, rejected: 12, time: "1.8 hrs", avatar: "AS" },
];

const activities = [
  {
    type: "blue",
    title: 'New news submitted: "Technology Exhibition Organized"',
    date: "24 Apr 2026, 11:45 AM",
  },
  {
    type: "green",
    title: 'News approved: "City Cleanliness Campaign"',
    date: "24 Apr 2026, 10:30 AM",
  },
  {
    type: "red",
    title: 'News rejected: "New Educational Policy"',
    date: "24 Apr 2026, 09:15 AM",
  },
  {
    type: "green",
    title: 'News published: "District Cultural Festival"',
    date: "24 Apr 2026, 08:20 AM",
  },
];

const trendData = {
  Daily: {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    values: [42, 68, 75, 90, 82, 70, 65],
  },
  Weekly: {
    labels: ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6", "Week 7"],
    values: [48, 62, 75, 68, 95, 82, 105],
  },
  Monthly: {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"],
    values: [92, 110, 125, 118, 105, 98, 132],
  },
};

const categoryData = [
  { name: "Politics", value: 68 },
  { name: "Sports", value: 54 },
  { name: "Entertainment", value: 45 },
  { name: "Technology", value: 38 },
  { name: "Business", value: 32 },
  { name: "Local News", value: 21 },
];

const monthlyData = [
  { name: "Jan", value: 92 },
  { name: "Feb", value: 110 },
  { name: "Mar", value: 125 },
  { name: "Apr", value: 118 },
  { name: "May", value: 105 },
  { name: "Jun", value: 98 },
];

function TrendChart({ period }) {
  const data = trendData[period];
  const points = data.values.map((value, index) => ({
    x: 38 + index * 91,
    y: 112 - (value / 150) * 100,
    value,
    label: data.labels[index],
  }));

  const path = points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
    )
    .join(" ");

  const areaPath = `${path} L ${points[points.length - 1].x} 120 L ${points[0].x} 120 Z`;

  return (
    <svg className="ra-trend-svg" viewBox="0 0 620 155" preserveAspectRatio="none">
      {[20, 53, 86, 120].map((y, i) => (
        <g key={y}>
          <line x1="32" y1={y} x2="610" y2={y} className="ra-grid-line" />
          <text x="22" y={y + 4} textAnchor="end" className="ra-axis-label">
            {[150, 100, 50, 0][i]}
          </text>
        </g>
      ))}

      <path d={areaPath} className="ra-chart-area" />
      <path d={path} className="ra-chart-line" />

      {points.map((point, index) => (
        <g key={point.label}>
          <circle cx={point.x} cy={point.y} r="4.2" className="ra-chart-dot" />
          <text x={point.x} y={point.y - 11} textAnchor="middle" className="ra-value-label">
            {point.value}
          </text>
          <text x={point.x} y="143" textAnchor="middle" className="ra-axis-label ra-day-label">
            {point.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function CategoryChart() {
  return (
    <div className="ra-category-chart">
      {categoryData.map((item) => (
        <div className="ra-category-column" key={item.name}>
          <span className="ra-bar-value">{item.value}</span>
          <div className="ra-category-bar-area">
            <div
              className="ra-category-bar"
              style={{ height: `${(item.value / 75) * 100}%` }}
            />
          </div>
          <span className="ra-category-label">{item.name}</span>
        </div>
      ))}
    </div>
  );
}

function MonthlyChart() {
  return (
    <div className="ra-monthly-chart">
      {monthlyData.map((item) => (
        <div className="ra-month-column" key={item.name}>
          <span className="ra-bar-value">{item.value}</span>
          <div className="ra-month-bar-area">
            <div
              className="ra-month-bar"
              style={{ height: `${(item.value / 150) * 100}%` }}
            />
          </div>
          <span className="ra-category-label">{item.name}</span>
        </div>
      ))}
    </div>
  );
}

function StatCard({ icon, value, label, change, color, symbol }) {
  return (
    <div className={`ra-stat-card ra-stat-${color}`}>
      <div className={`ra-stat-icon ra-icon-${color}`}>{icon}</div>
      <div className="ra-stat-content">
        <h2>{value}</h2>
        <p>{label}</p>
      </div>
      <div className={`ra-stat-change ra-change-${color}`}>
        <span>{symbol}</span> {change}
      </div>
    </div>
  );
}

function ReportsAnalytics() {
  const [dateRange, setDateRange] = useState("Today");
  const [category, setCategory] = useState("All Categories");
  const [reporter, setReporter] = useState("All Reporters");
  const [editor, setEditor] = useState("All Editors");
  const [period, setPeriod] = useState("Daily");
  const [generated, setGenerated] = useState(false);

  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const filteredReporters = useMemo(() => {
    if (reporter === "All Reporters") return initialReporters;
    return initialReporters.filter((item) => item.name === reporter);
  }, [reporter]);

  const filteredEditors = useMemo(() => {
    if (editor === "All Editors") return initialEditors;
    return initialEditors.filter((item) => item.name === editor);
  }, [editor]);

  const resetFilters = () => {
    setDateRange("Today");
    setCategory("All Categories");
    setReporter("All Reporters");
    setEditor("All Editors");
    setPeriod("Daily");
    setCustomStart("");
    setCustomEnd("");
    setGenerated(false);
  };

  const exportReport = () => {
    const rows = [
      ["EM-AXIS Reports & Analytics"],
      ["Date Range", dateRange],
      ["Category", category],
      ["Reporter", reporter],
      ["Editor", editor],
      [],
      ["Report Summary"],
      ["Metric", "Value"],
      ["Total News Submitted", 248],
      ["Total Approved News", 192],
      ["Total Rejected News", 34],
      ["Total Published News", 182],
      [],
      ["Reporter Performance"],
      ["Reporter", "Total News", "Approved", "Rejected", "Published", "Performance"],
      ...filteredReporters.map((r) => [
        r.name, r.total, r.approved, r.rejected, r.published, `${r.performance}%`,
      ]),
      [],
      ["Editor Performance"],
      ["Editor", "Total Reviewed", "Approved", "Rejected", "Avg. Review Time"],
      ...filteredEditors.map((e) => [
        e.name, e.total, e.approved, e.rejected, e.time,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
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

  const generateReport = () => {
    setGenerated(true);
  };

  return (
    <div className="ra-page">
      {/* Page Heading */}
      <div className="ra-page-heading">
        <div>
          <div className="ra-breadcrumb">
            <span>Dashboard</span>
            <span className="ra-breadcrumb-separator">/</span>
            <span>Reports &amp; Analytics</span>
          </div>
          <h1>Reports &amp; Analytics</h1>
          <p>Analyze news activities, reporter performance and editorial statistics.</p>
        </div>

        <button className="ra-export-btn" onClick={exportReport}>
          <span>⇩</span> Export Report
        </button>
      </div>

      {/* Filters */}
      <div className="ra-filter-panel">
        <div className="ra-filter-group ra-date-group">
          <span className="ra-filter-icon">▦</span>
          <strong>Date Range:</strong>

          {["Today", "This Week", "This Month"].map((item) => (
            <button
              key={item}
              className={`ra-date-btn ${dateRange === item ? "active" : ""}`}
              onClick={() => setDateRange(item)}
            >
              {item}
            </button>
          ))}

          <div className="ra-custom-date">
            <button
              className={`ra-date-btn ${dateRange === "Custom Range" ? "active" : ""}`}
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
          <strong>Category:</strong>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option>All Categories</option>
            <option>Politics</option>
            <option>Sports</option>
            <option>Entertainment</option>
            <option>Technology</option>
            <option>Business</option>
            <option>Local News</option>
          </select>
        </label>

        <label className="ra-select-group">
          <strong>Reporter:</strong>
          <select value={reporter} onChange={(e) => setReporter(e.target.value)}>
            <option>All Reporters</option>
            {initialReporters.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </select>
        </label>

        <label className="ra-select-group">
          <strong>Editor:</strong>
          <select value={editor} onChange={(e) => setEditor(e.target.value)}>
            <option>All Editors</option>
            {initialEditors.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </select>
        </label>

        <div className="ra-filter-actions">
          <button className="ra-generate-btn" onClick={generateReport}>
            ▥ Generate Report
          </button>
          <button className="ra-reset-btn" onClick={resetFilters}>
            ↻ Reset Filters
          </button>
        </div>
      </div>

      {generated && (
        <div className="ra-generated-message">
          <span>✓</span>
          Report generated successfully with the selected filters.
        </div>
      )}

      {/* Statistics */}
      <div className="ra-stats-grid">
        <StatCard
          icon="▤"
          value="248"
          label="Total News Submitted"
          change="+12%"
          symbol="↑"
          color="blue"
        />
        <StatCard
          icon="✓"
          value="192"
          label="Total Approved News"
          change="+8%"
          symbol="↑"
          color="green"
        />
        <StatCard
          icon="×"
          value="34"
          label="Total Rejected News"
          change="+5%"
          symbol="↑"
          color="red"
        />
        <StatCard
          icon="⚑"
          value="182"
          label="Total Published News"
          change="+10%"
          symbol="↑"
          color="mint"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="ra-chart-grid">
        <section className="ra-panel ra-trend-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">⌁</span> News Submission Trends</h3>
            <div className="ra-period-tabs">
              {["Daily", "Weekly", "Monthly"].map((item) => (
                <button
                  key={item}
                  className={period === item ? "active" : ""}
                  onClick={() => setPeriod(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <TrendChart period={period} />
        </section>

        <section className="ra-panel ra-status-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">◕</span> News Status Distribution</h3>
          </div>

          <div className="ra-status-content">
            <div className="ra-donut">
              <div className="ra-donut-center">
                <strong>248</strong>
                <span>Total</span>
              </div>
            </div>

            <div className="ra-status-legend">
              <div><i className="ra-dot orange" /><span>Pending Review</span><strong>22 (8.9%)</strong></div>
              <div><i className="ra-dot blue" /><span>Approved</span><strong>192 (77.4%)</strong></div>
              <div><i className="ra-dot red" /><span>Rejected</span><strong>34 (13.7%)</strong></div>
              <div><i className="ra-dot green" /><span>Published</span><strong>182 (73.4%)</strong></div>
            </div>
          </div>
        </section>
      </div>

      {/* Charts Row 2 */}
      <div className="ra-chart-grid ra-second-chart-grid">
        <section className="ra-panel ra-distribution-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">▥</span> Category-wise News Distribution</h3>
          </div>
          <CategoryChart />
        </section>

        <section className="ra-panel ra-monthly-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">▦</span> Monthly Published News</h3>
          </div>
          <MonthlyChart />
        </section>
      </div>

      {/* Performance and Activity */}
      <div className="ra-bottom-grid">
        <section className="ra-panel ra-performance-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">♜</span> Reporter Performance</h3>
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
                {filteredReporters.map((item, index) => (
                  <tr key={item.name}>
                    <td>{index + 1}</td>
                    <td>
                      <div className="ra-person">
                        <span className="ra-avatar">{item.avatar}</span>
                        <strong>{item.name}</strong>
                      </div>
                    </td>
                    <td>{item.total}</td>
                    <td>{item.approved}</td>
                    <td>{item.rejected}</td>
                    <td>{item.published}</td>
                    <td>
                      <div className="ra-performance">
                        <div><span style={{ width: `${item.performance}%` }} /></div>
                        <strong>{item.performance}%</strong>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredReporters.length === 0 && (
                  <tr><td colSpan="7" className="ra-empty">No reporter records found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ra-panel ra-editor-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">⬟</span> Editor Performance</h3>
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
                {filteredEditors.map((item) => (
                  <tr key={item.name}>
                    <td>
                      <div className="ra-person">
                        <span className="ra-avatar">{item.avatar}</span>
                        <strong>{item.name}</strong>
                      </div>
                    </td>
                    <td>{item.total}</td>
                    <td>{item.approved}</td>
                    <td>{item.rejected}</td>
                    <td>{item.time}</td>
                  </tr>
                ))}
                {filteredEditors.length === 0 && (
                  <tr><td colSpan="5" className="ra-empty">No editor records found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ra-panel ra-activity-panel">
          <div className="ra-panel-heading">
            <h3><span className="ra-heading-icon">◷</span> Recent Activity Summary</h3>
          </div>

          <div className="ra-activity-list">
            {activities.map((item, index) => (
              <div className="ra-activity-item" key={index}>
                <i className={`ra-activity-dot ${item.type}`} />
                <div className="ra-activity-text">
                  <strong>{item.title}</strong>
                  <span>{item.date}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}



export default ReportsAnalytics;