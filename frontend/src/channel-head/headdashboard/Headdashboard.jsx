
import React, { useState } from "react";
import HeadLayout from "../../layout/HeadLayout/HeadLayout";
import "./Headdashboard.css";

function Headdashboard() {
  const [period, setPeriod] = useState("Weekly");

  const stats = [
    { title: "Total Reporters", value: "24", icon: "👥", color: "blue" },
    { title: "Total Editors", value: "8", icon: "📝", color: "purple" },
    { title: "Total News Submitted", value: "152", icon: "▤", color: "green" },
    { title: "Total Published News", value: "98", icon: "✓", color: "orange" }
  ];

  const news = [
    {
      title: "Monsoon Update in Konkan Region",
      reporter: "Neha Patil",
      category: "Regional",
      date: "27 Oct 2026, 09:15 AM",
      editor: "Sneha Desai",
      status: "Approved"
    },
    {
      title: "India Wins T20 Series",
      reporter: "Rutuja More",
      category: "Sports",
      date: "26 Oct 2026, 08:42 AM",
      editor: "Vivek Sharma",
      status: "Published"
    },
    {
      title: "New Education Policy Update",
      reporter: "Snehal Pawar",
      category: "Education",
      date: "26 Oct 2026, 04:20 PM",
      editor: "Rohan Patil",
      status: "Pending"
    },
    {
      title: "Local Road Development",
      reporter: "Pooja Sawant",
      category: "City",
      date: "25 Oct 2026, 06:35 AM",
      editor: "Vivek Sharma",
      status: "Approved"
    },
    {
      title: "Sports Stadium Inauguration",
      reporter: "Karan Naik",
      category: "Sports",
      date: "24 Oct 2026, 07:12 AM",
      editor: "Sneha Desai",
      status: "Rejected"
    }
  ];

  const reporters = [
    { name: "Neha Patil", submitted: 48, published: 32, avatar: "👩🏻" },
    { name: "Rutuja More", submitted: 42, published: 28, avatar: "👩🏻" },
    { name: "Snehal Pawar", submitted: 36, published: 25, avatar: "👩🏻" }
  ];

  const activity = {
    Weekly: {
      labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      submitted: [48, 75, 67, 70, 85, 80, 72],
      approved: [35, 60, 50, 57, 65, 60, 50],
      published: [25, 40, 34, 38, 43, 39, 34]
    },
    Monthly: {
      labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
      submitted: [55, 75, 68, 90],
      approved: [35, 55, 50, 70],
      published: [20, 40, 35, 55]
    }
  };

  const chart = activity[period];

  const getPoints = (values) =>
    values.map((value, index) => {
      const x = 42 + (index * 740) / (values.length - 1);
      const y = 165 - value * 1.5;
      return `${x},${y}`;
    }).join(" ");

  const lines = [
    { values: chart.submitted, color: "#2876e5" },
    { values: chart.approved, color: "#42b883" },
    { values: chart.published, color: "#873bc5" }
  ];

  return (
    <HeadLayout>
      <div className="ch-dashboard">

        {/* Welcome Banner */}
        <section className="ch-welcome-banner">
          <div className="welcome-content">
            <h1>Welcome back, Channel Head!</h1>
            <p>Overview of your news management system.</p>
            <div className="welcome-date">
              <span>▦</span> Mon, 27 Oct 2026
            </div>
          </div>
          <div className="welcome-overlay"></div>
        </section>

        {/* Statistics Cards */}
        <section className="ch-stats-grid">
          {stats.map((item, index) => (
            <div className="ch-stat-card" key={index}>
              <div className={`stat-icon ${item.color}`}>
                {item.icon}
              </div>

              <div className="stat-info">
                <p>{item.title}</p>
                <h2>{item.value}</h2>
              </div>

              <button className="stat-arrow">›</button>
            </div>
          ))}
        </section>

        {/* Charts Section */}
        <section className="ch-charts-grid">

          {/* News Activity */}
          <div className="ch-panel activity-panel">
            <div className="ch-panel-heading">
              <h3><span>▥</span> News Activity</h3>

              <div className="period-switch">
                <button
                  className={period === "Weekly" ? "active" : ""}
                  onClick={() => setPeriod("Weekly")}
                >
                  Weekly
                </button>

                <button
                  className={period === "Monthly" ? "active" : ""}
                  onClick={() => setPeriod("Monthly")}
                >
                  Monthly
                </button>
              </div>
            </div>

            <div className="chart-legend">
              <span><i className="legend-blue"></i> Submitted News</span>
              <span><i className="legend-green"></i> Approved News</span>
              <span><i className="legend-purple"></i> Published News</span>
            </div>

            <div className="line-chart">
              <svg viewBox="0 0 810 205" preserveAspectRatio="none">

                {[15, 65, 115, 165].map((y, i) => (
                  <g key={i}>
                    <line
                      x1="42" y1={y} x2="782" y2={y}
                      stroke="#e5eaf2"
                    />
                    <text
                      x="25" y={y + 4}
                      textAnchor="end"
                      fill="#536078"
                      fontSize="12"
                    >
                      {[100, 75, 50, 25][i]}
                    </text>
                  </g>
                ))}

                {chart.labels.map((label, i) => {
                  const x = 42 + (i * 740) / (chart.labels.length - 1);

                  return (
                    <g key={label}>
                      <line
                        x1={x} y1="15" x2={x} y2="165"
                        stroke="#edf0f5"
                      />
                      <text
                        x={x} y="190"
                        textAnchor="middle"
                        fill="#26344c"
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

                    {line.values.map((value, i) => {
                      const x = 42 + (i * 740) / (line.values.length - 1);
                      const y = 165 - value * 1.5;

                      return (
                        <circle
                          key={i}
                          cx={x}
                          cy={y}
                          r="4"
                          fill={line.color}
                        />
                      );
                    })}
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* News Status Overview */}
          <div className="ch-panel status-panel">
            <h3><span>◕</span> News Status Overview</h3>

            <div className="status-content">
              <div className="donut-wrapper">
                <div className="donut-chart">
                  <div className="donut-center">
                    <h2>152</h2>
                    <span>Total</span>
                  </div>
                </div>
              </div>

              <div className="status-legend">
                {[
                  ["Pending Review", "32", "21.1%", "pending"],
                  ["Approved", "54", "35.5%", "approved"],
                  ["Rejected", "18", "11.8%", "rejected"],
                  ["Published", "48", "31.6%", "published"]
                ].map(([label, count, percentage, color]) => (
                  <div className="status-row" key={label}>
                    <i className={`status-dot ${color}`}></i>
                    <span>{label}</span>
                    <strong>{count}</strong>
                    <small>{percentage}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </section>

        {/* Bottom Section */}
        <section className="ch-bottom-grid">

          {/* Recent News Activity */}
          <div className="ch-panel recent-news-panel">
            <div className="ch-panel-heading">
              <h3><span>▤</span> Recent News Activity</h3>
              <button className="view-all-btn">
                View All News →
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
                  {news.map((item, index) => (
                    <tr key={index}>
                      <td>{item.title}</td>
                      <td>{item.reporter}</td>
                      <td>{item.category}</td>
                      <td>{item.date}</td>
                      <td>{item.editor}</td>
                      <td>
                        <span className={`news-status ${item.status.toLowerCase()}`}>
                          <i></i>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <button className="view-btn">
                          ◉ View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Performing Reporters */}
          <div className="ch-panel top-reporters-panel">
            <h3><span>🏆</span> Top Performing Reporters</h3>

            <div className="reporter-table-heading">
              <span></span>
              <span>Total Submitted</span>
              <span>Published</span>
            </div>

            {reporters.map((reporter) => (
              <div className="top-reporter-row" key={reporter.name}>
                <div className="reporter-person">
                  <div className="reporter-avatar">
                    {reporter.avatar}
                  </div>

                  <div>
                    <strong>{reporter.name}</strong>
                    <span>Reporter</span>
                  </div>
                </div>

                <strong>{reporter.submitted}</strong>
                <strong>{reporter.published}</strong>
              </div>
            ))}
          </div>

        </section>
      </div>
    </HeadLayout>
  );
}

export default Headdashboard;
