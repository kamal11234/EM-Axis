
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./dashboard.css";
import RepoBanner from "../../assets/RepoBanner.png";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const NEWS_FORMATS = ["AV", "AVB", "TikTak", "WKT", "PKG", "One-to-One"];

function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "null");
  } catch {
    return null;
  }
}

function normalizeStatus(value) {
  const status = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");

  if (
    status === "correction required" ||
    status === "correctionrequired"
  ) {
    return "Correction Required";
  }

  if (status === "in review" || status === "inreview") {
    return "Pending";
  }

  if (status === "reject") return "Rejected";
  if (status === "approve") return "Approved";

  return status
    ? status.charAt(0).toUpperCase() + status.slice(1)
    : "Pending";
}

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

function getDateValue(value) {
  if (!value) return "";

  const dateString = String(value);
  const isoMatch = dateString.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getResponseArray(data, key) {
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data)) return data;
  return [];
}

function createSlug(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "untitled-news";
}

function getNewsThumbnail(item) {
  let mediaFiles = item.media_files || item.mediaFiles;

  if (typeof mediaFiles === "string") {
    try {
      mediaFiles = JSON.parse(mediaFiles);
    } catch {
      mediaFiles = {};
    }
  }

  const images = Array.isArray(mediaFiles?.images)
    ? mediaFiles.images
    : [];

  const validImage = images.find((image) => {
    if (image && typeof image === "object") {
      return Boolean(image.url || image.filename || image.path);
    }

    return typeof image === "string" && image.trim() !== "";
  });

  if (validImage) {
    let imageUrl = "";

    if (typeof validImage === "string") {
      imageUrl = validImage.startsWith("/")
        ? validImage
        : `/uploads/images/${encodeURIComponent(validImage)}`;
    } else {
      imageUrl =
        validImage.url ||
        validImage.path ||
        (validImage.filename
          ? `/uploads/images/${encodeURIComponent(validImage.filename)}`
          : "");
    }

    if (imageUrl) {
      if (
        /^https?:\/\//i.test(imageUrl) ||
        imageUrl.startsWith("data:")
      ) {
        return imageUrl;
      }

      return `${API_URL}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
    }
  }

  const fallback =
    item.thumbnail_url ||
    item.thumbnail ||
    item.image_url ||
    item.image ||
    item.cover_image ||
    item.coverImage ||
    "";

  if (!fallback) return "";

  if (
    fallback.startsWith("http://") ||
    fallback.startsWith("https://") ||
    fallback.startsWith("data:")
  ) {
    return fallback;
  }

  return `${API_URL}${fallback.startsWith("/") ? "" : "/"}${fallback}`;
}

function normalizeNews(item, isDraft = false) {
  const title =
    item.title ||
    item.headline ||
    item.news_title ||
    item.news_slug ||
    item.newsSlug ||
    "Untitled News";

  const submittedDate =
    item.submitted_at ||
    item.submittedAt ||
    item.created_at ||
    item.createdAt ||
    item.event_date ||
    item.eventDate ||
    "";

  const updatedDate =
    item.updated_at ||
    item.updatedAt ||
    item.last_updated ||
    item.lastUpdated ||
    submittedDate;

  return {
    ...item,
    id: item.id ?? item.news_id ?? item.draft_id,
    displayId: item.news_id ?? item.id ?? item.draft_id,
    title,
    slug: item.news_slug || item.newsSlug || item.slug || createSlug(title),
    type:
      item.format ||
      item.news_format ||
      item.newsFormat ||
      item.category ||
      "—",
    area:
      item.location ||
      item.area ||
      item.city ||
      item.region ||
      "—",
    submittedDate,
    updatedDate,
    status: isDraft ? "Draft" : normalizeStatus(item.status),
    thumbnail: getNewsThumbnail(item),
    isDraft,
  };
}

function getStatusClass(status) {
  return String(status || "pending")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function Dashboard() {
  const navigate = useNavigate();

  const storedUser = useMemo(() => getStoredUser(), []);
  const currentUser = storedUser?.user || storedUser;
  const reporterId = currentUser?.id;

  const userName =
    currentUser?.fullName ||
    currentUser?.full_name ||
    currentUser?.name ||
    currentUser?.username ||
    "Reporter";

  const [news, setNews] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [loadingNews, setLoadingNews] = useState(true);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [newsError, setNewsError] = useState("");
  const [notificationError, setNotificationError] = useState("");

  const [searchText, setSearchText] = useState("");
  const [newsType, setNewsType] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [actionMenuPosition, setActionMenuPosition] = useState({
    top: 0,
    left: 0,
  });

  const [chartPeriod, setChartPeriod] = useState("Weekly");

  // LOAD REPORTER NEWS AND DRAFTS
  useEffect(() => {
    let cancelled = false;

    async function loadNews() {
      if (!reporterId) {
        setNews([]);
        setDrafts([]);
        setNewsError("Please log in again to load your news.");
        setLoadingNews(false);
        return;
      }

      setLoadingNews(true);
      setNewsError("");

      try {
        const [newsResponse, draftsResponse] = await Promise.all([
          fetch(`${API_URL}/api/news/reporter/${reporterId}`),
          fetch(`${API_URL}/api/news/drafts/${reporterId}`),
        ]);

        const [newsData, draftsData] = await Promise.all([
          newsResponse.json(),
          draftsResponse.json(),
        ]);

        if (!newsResponse.ok || newsData.success === false) {
          throw new Error(newsData.message || "Unable to load news.");
        }

        if (!draftsResponse.ok || draftsData.success === false) {
          throw new Error(draftsData.message || "Unable to load drafts.");
        }

        if (cancelled) return;

        setNews(
          getResponseArray(newsData, "news").map((item) =>
            normalizeNews(item, false)
          )
        );

        setDrafts(
          getResponseArray(draftsData, "drafts").map((item) =>
            normalizeNews(item, true)
          )
        );
      } catch (error) {
        if (!cancelled) {
          setNews([]);
          setDrafts([]);
          setNewsError(error.message || "Unable to connect to the backend.");
          toast.error(error.message || "Unable to load news.");
        }
      } finally {
        if (!cancelled) setLoadingNews(false);
      }
    }

    loadNews();

    return () => {
      cancelled = true;
    };
  }, [reporterId]);

  // LOAD NOTIFICATIONS
  useEffect(() => {
    let cancelled = false;

    async function loadNotifications() {
      if (!reporterId) {
        setNotifications([]);
        setNotificationError("Please log in again to view notifications.");
        setLoadingNotifications(false);
        return;
      }

      setLoadingNotifications(true);
      setNotificationError("");

      try {
        const response = await fetch(
          `${API_URL}/api/notifications/reporter/${reporterId}`
        );
        const data = await response.json();

        if (!response.ok || data.success === false) {
          throw new Error(data.message || "Unable to load notifications.");
        }

        if (!cancelled) {
          setNotifications(data.notifications || []);
        }
      } catch (error) {
        if (!cancelled) {
          setNotifications([]);
          setNotificationError(
            error.message || "Unable to load notifications."
          );
        }
      } finally {
        if (!cancelled) setLoadingNotifications(false);
      }
    }

    loadNotifications();

    return () => {
      cancelled = true;
    };
  }, [reporterId]);

  // CLOSE THREE DOT MENU
  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        !event.target.closest(".action-menu-wrapper") &&
        !event.target.closest(".action-dropdown")
      ) {
        setOpenMenuId(null);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setOpenMenuId(null);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const allNews = useMemo(() => {
    const combined = [...drafts, ...news];

    return combined.sort((a, b) => {
      const dateA = new Date(a.updatedDate || a.submittedDate || 0).getTime();
      const dateB = new Date(b.updatedDate || b.submittedDate || 0).getTime();
      return dateB - dateA;
    });
  }, [drafts, news]);

  // STATUS COUNTS
  const statusCounts = useMemo(() => {
    const count = (name) =>
      allNews.filter(
        (item) => normalizeStatus(item.status) === name
      ).length;

    return {
      total: allNews.length,
      Published: count("Published"),
      Pending: count("Pending"),
      Draft: count("Draft"),
      Approved: count("Approved"),
      Rejected: count("Rejected"),
      "Correction Required": count("Correction Required"),
    };
  }, [allNews]);

  // FILTER NEWS
  const filteredNews = useMemo(() => {
    const search = searchText.toLowerCase().trim();

    return allNews.filter((item) => {
      const matchesSearch =
        String(item.title).toLowerCase().includes(search) ||
        String(item.slug).toLowerCase().includes(search) ||
        String(item.type).toLowerCase().includes(search) ||
        String(item.area).toLowerCase().includes(search) ||
        String(item.displayId).toLowerCase().includes(search) ||
        String(item.status).toLowerCase().includes(search);

      const matchesType =
        newsType === "All" ||
        String(item.type).toLowerCase() === newsType.toLowerCase();

      const matchesStatus =
        statusFilter === "All" ||
        item.status.toLowerCase() === statusFilter.toLowerCase();

      const itemDate = getDateValue(item.submittedDate);
      const matchesFrom = !fromDate || (itemDate && itemDate >= fromDate);
      const matchesTo = !toDate || (itemDate && itemDate <= toDate);

      return (
        matchesSearch &&
        matchesType &&
        matchesStatus &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [allNews, searchText, newsType, statusFilter, fromDate, toDate]);

  const recentNews = filteredNews.slice(0, 8);

  const clearFilters = () => {
    setSearchText("");
    setNewsType("All");
    setStatusFilter("All");
    setFromDate("");
    setToDate("");
  };

  const handleViewNews = (item) => {
    if (item?.id == null) {
      toast.error("News ID not found. Please refresh the dashboard.");
      return;
    }

    setOpenMenuId(null);

    navigate("/reporter/my-news", {
      state: {
        newsId: item.id,
        isDraft: Boolean(item.isDraft),
        newsDetails: item,
      },
    });
  };

  const handleEditNews = (item) => {
    if (!["Draft", "Correction Required"].includes(item.status)) return;

    setOpenMenuId(null);

    navigate("/reporter/create-news", {
      state: {
        mode: "edit",
        newsId: item.id,
        isDraft: Boolean(item.isDraft),
        newsDetails: item,
      },
    });
  };

  const canEdit = (item) =>
    item.status === "Draft" || item.status === "Correction Required";

  const getNotificationTitle = (item) =>
    item.title ||
    item.notification_title ||
    item.type ||
    "Notification";

  const getNotificationMessage = (item) =>
    item.message ||
    item.description ||
    item.notification_message ||
    "You have a new update.";

  const getNotificationDate = (item) =>
    item.created_at || item.createdAt || item.timestamp;

  const timeAgo = (value) => {
    if (!value) return "Recently";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Recently";

    const seconds = Math.max(
      0,
      Math.floor((Date.now() - date.getTime()) / 1000)
    );

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;

    return formatDate(value);
  };

  // ==========================================
  // NEWS ACTIVITY CHART - WEEKLY / MONTHLY
  // ==========================================

  const activityChart = useMemo(() => {
    const today = new Date();
    const chartItems = [];

    if (chartPeriod === "Weekly") {
      // Weekly chart: last 7 days
      for (let i = 6; i >= 0; i -= 1) {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(today.getDate() - i);

        const key = getDateValue(date);

        const submitted = news.filter(
          (item) => getDateValue(item.submittedDate) === key
        ).length;

        const getStatusCount = (status) =>
          allNews.filter((item) => {
            const itemStatus = normalizeStatus(item.status);
            const itemDate = getDateValue(
              item.updatedDate || item.submittedDate
            );

            return itemStatus === status && itemDate === key;
          }).length;

        chartItems.push({
          label: date.toLocaleDateString("en-IN", {
            weekday: "short",
          }),
          submitted,
          pending: getStatusCount("Pending"),
          draft: getStatusCount("Draft"),
          correctionRequired: getStatusCount("Correction Required"),
          rejected: getStatusCount("Rejected"),
          approved: getStatusCount("Approved"),
          published: getStatusCount("Published"),
        });
      }
    } else {
      // Monthly chart: current month + previous 5 months
      for (let i = 5; i >= 0; i -= 1) {
        const date = new Date(
          today.getFullYear(),
          today.getMonth() - i,
          1
        );

        const year = date.getFullYear();
        const month = date.getMonth();

        const isSameMonth = (value) => {
          if (!value) return false;

          const dateValue = getDateValue(value);
          if (!dateValue) return false;

          const [itemYear, itemMonth] = dateValue
            .split("-")
            .map(Number);

          return itemYear === year && itemMonth - 1 === month;
        };

        const submitted = news.filter(
          (item) => isSameMonth(item.submittedDate)
        ).length;

        const getStatusCount = (status) =>
          allNews.filter((item) => {
            const itemStatus = normalizeStatus(item.status);
            const itemDate = item.updatedDate || item.submittedDate;

            return (
              itemStatus === status &&
              isSameMonth(itemDate)
            );
          }).length;

        chartItems.push({
          label: date.toLocaleDateString("en-IN", {
            month: "short",
          }),
          submitted,
          pending: getStatusCount("Pending"),
          draft: getStatusCount("Draft"),
          correctionRequired: getStatusCount("Correction Required"),
          rejected: getStatusCount("Rejected"),
          approved: getStatusCount("Approved"),
          published: getStatusCount("Published"),
        });
      }
    }

    return chartItems;
  }, [news, allNews, chartPeriod]);

  const chartValues = activityChart.flatMap((item) => [
    item.submitted,
    item.pending,
    item.draft,
    item.correctionRequired,
    item.rejected,
    item.approved,
    item.published,
  ]);

  const maxChartValue = Math.max(10, ...chartValues);
  const chartMax = Math.ceil(maxChartValue / 10) * 10;

  const getChartX = (index, length) =>
    length <= 1 ? 412 : 42 + (index * 740) / (length - 1);

  // Slightly separate the two lines when they overlap.
  const getChartY = (value, key) => {
    const baseY =
      165 - (Number(value || 0) / chartMax) * 150;

    if (key === "correctionRequired") return baseY - 3;
    if (key === "rejected") return baseY + 3;

    return baseY;
  };

  const getChartPoints = (key) =>
    activityChart
      .map(
        (item, index) =>
          `${getChartX(index, activityChart.length)},${getChartY(
            item[key],
            key
          )}`
      )
      .join(" ");

  // Seven chart lines
  const chartLines = [
    {
      key: "submitted",
      label: "Submitted",
      color: "#2876e5",
    },
    {
      key: "pending",
      label: "Pending",
      color: "#e8b83f",
    },
    {
      key: "draft",
      label: "Draft",
      color: "#788393",
    },
    {
      key: "correctionRequired",
      label: "Correction Required",
      color: "#e08c15",
    },
    {
      key: "rejected",
      label: "Rejected",
      color: "#dc424b",
    },
    {
      key: "approved",
      label: "Approved",
      color: "#42b883",
    },
    {
      key: "published",
      label: "Published",
      color: "#873bc5",
    },
  ];

  // ==========================================
  // NEWS STATUS DONUT CHART
  // ==========================================

  const donutTotal =
    statusCounts.Published +
    statusCounts.Pending +
    statusCounts.Approved +
    statusCounts.Rejected +
    statusCounts.Draft +
    statusCounts["Correction Required"];

  const donutValues = [
    { value: statusCounts.Published, color: "#8954c7" },
    { value: statusCounts.Pending, color: "#e8b83f" },
    { value: statusCounts.Approved, color: "#23965d" },
    { value: statusCounts.Rejected, color: "#dc424b" },
    {
      value: statusCounts["Correction Required"],
      color: "#e08c15",
    },
    { value: statusCounts.Draft, color: "#788393" },
  ];

  let donutCursor = 0;

  const donutGradient = donutValues
    .filter((item) => item.value > 0)
    .map((item) => {
      const start = donutCursor;
      donutCursor += (item.value / donutTotal) * 100;
      return `${item.color} ${start}% ${donutCursor}%`;
    })
    .join(", ");

  const donutStyle = {
    background: donutTotal
      ? `conic-gradient(${donutGradient})`
      : "#e9edf4",
  };

  return (
    <div className="dashboard-content">

      {/* WELCOME BANNER */}
      <section className="welcome-section">
        <img
          src={RepoBanner}
          alt="EM-AXIS Reporter Banner"
          className="welcome-banner-image"
        />

        <div className="welcome-text">
          <h1>Welcome to EM-AXIS</h1>
          <h3>{userName}</h3>
          <p>
            Create, manage and track your news stories
            <br />
            from one place.
          </p>
        </div>
      </section>

      {/* STATISTICS */}
      <section className="dashboard-stats-grid">
        <article className="dashboard-stat-card total-stat">
          <div className="stat-card-top">
            <span className="stat-icon">▤</span>
            <span className="stat-label">All News</span>
          </div>
          <strong>{loadingNews ? "—" : statusCounts.total}</strong>
          <p>Total news records</p>
        </article>

        <article className="dashboard-stat-card published-stat">
          <div className="stat-card-top">
            <span className="stat-icon">✓</span>
            <span className="stat-label">Published</span>
          </div>
          <strong>{loadingNews ? "—" : statusCounts.Published}</strong>
          <p>Successfully published</p>
        </article>

        <article className="dashboard-stat-card pending-stat">
          <div className="stat-card-top">
            <span className="stat-icon">◷</span>
            <span className="stat-label">Pending Review</span>
          </div>
          <strong>{loadingNews ? "—" : statusCounts.Pending}</strong>
          <p>Waiting for review</p>
        </article>

        <article className="dashboard-stat-card draft-stat">
          <div className="stat-card-top">
            <span className="stat-icon">✎</span>
            <span className="stat-label">Drafts</span>
          </div>
          <strong>{loadingNews ? "—" : statusCounts.Draft}</strong>
          <p>Saved as draft</p>
        </article>

        <article className="dashboard-stat-card correction-stat">
          <div className="stat-card-top">
            <span className="stat-icon">↻</span>
            <span className="stat-label">Correction Required</span>
          </div>
          <strong>
            {loadingNews ? "—" : statusCounts["Correction Required"]}
          </strong>
          <p>Needs your attention</p>
        </article>
      </section>

      {/* ANALYTICS */}
      <section className="dashboard-analytics-grid">

        {/* NEWS ACTIVITY LINE CHART */}
        <article className="dashboard-panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>News Activity</h2>
              <p>
                {chartPeriod === "Weekly"
                  ? "Your news activity over the last 7 days"
                  : "Your news activity over the last 6 months"}
              </p>
            </div>

            <div className="period-switch">
              <button
                type="button"
                className={chartPeriod === "Weekly" ? "active" : ""}
                onClick={() => setChartPeriod("Weekly")}
              >
                Weekly
              </button>

              <button
                type="button"
                className={chartPeriod === "Monthly" ? "active" : ""}
                onClick={() => setChartPeriod("Monthly")}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* SEVEN STATUS LEGENDS */}
          <div className="chart-legend">
            {chartLines.map((line) => (
              <span key={line.key}>
                <i style={{ backgroundColor: line.color }}></i>
                {line.label} News
              </span>
            ))}
          </div>

          <div className="line-chart">
            {loadingNews ? (
              <p className="chart-message">Loading news activity...</p>
            ) : allNews.length === 0 ? (
              <p className="chart-message">
                No news activity available.
              </p>
            ) : (
              <svg
                viewBox="0 0 810 205"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${chartPeriod} reporter news activity chart`}
              >
                {/* Horizontal grid lines and Y-axis values */}
                {[0, 1, 2, 3, 4].map((i) => {
                  const y = 15 + i * 37.5;
                  const value = Math.round(chartMax * (1 - i / 4));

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

                {/* Vertical grid lines and X-axis labels */}
                {activityChart.map((item, index) => {
                  const x = getChartX(index, activityChart.length);

                  return (
                    <g key={`${item.label}-${index}`}>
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
                        {item.label}
                      </text>
                    </g>
                  );
                })}

                {/* FIRST DRAW THE OTHER FIVE LINES */}
                {chartLines
                  .filter(
                    (line) =>
                      !["correctionRequired", "rejected"].includes(
                        line.key
                      )
                  )
                  .map((line) => (
                    <g key={line.key}>
                      <polyline
                        points={getChartPoints(line.key)}
                        fill="none"
                        stroke={line.color}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {activityChart.map((item, index) => (
                        <circle
                          key={`${line.key}-${index}`}
                          cx={getChartX(index, activityChart.length)}
                          cy={getChartY(item[line.key], line.key)}
                          r="3.5"
                          fill={line.color}
                        />
                      ))}
                    </g>
                  ))}

                {/* DRAW CORRECTION REQUIRED AND REJECTED LAST */}
{chartLines
  .filter((line) =>
    ["correctionRequired", "rejected"].includes(line.key)
  )
  .map((line) => (
    <g key={line.key}>
      <polyline
        points={getChartPoints(line.key)}
        fill="none"
        stroke={line.color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {activityChart.map((item, index) => (
        <circle
          key={`${line.key}-${index}`}
          cx={getChartX(index, activityChart.length)}
          cy={getChartY(item[line.key], line.key)}
          r="3.5"
          fill={line.color}
        />
      ))}
    </g>
  ))}
              </svg>
            )}
          </div>
        </article>

        {/* NEWS STATUS OVERVIEW */}
        <article className="dashboard-panel status-overview-panel">
          <div className="panel-heading">
            <div>
              <h2>News Status Overview</h2>
              <p>Breakdown of your news status</p>
            </div>
          </div>

          {loadingNews ? (
            <div className="chart-empty">Loading status...</div>
          ) : (
            <div className="status-overview-content">
              <div className="donut-chart" style={donutStyle}>
                <div className="donut-hole">
                  <strong>{donutTotal}</strong>
                  <span>Total News</span>
                </div>
              </div>

              <div className="donut-legend">
                <div>
                  <i className="legend-published" />
                  Published <b>{statusCounts.Published}</b>
                </div>

                <div>
                  <i className="legend-pending" />
                  Pending <b>{statusCounts.Pending}</b>
                </div>

                <div>
                  <i className="legend-approved" />
                  Approved <b>{statusCounts.Approved}</b>
                </div>

                <div>
                  <i className="legend-rejected" />
                  Rejected <b>{statusCounts.Rejected}</b>
                </div>

                <div>
                  <i className="legend-draft" />
                  Draft <b>{statusCounts.Draft}</b>
                </div>

                <div>
                  <i className="legend-correction" />
                  Correction Required <b>{statusCounts["Correction Required"]}</b>
                </div>
              </div>
            </div>
          )}
        </article>
      </section>

      {/* RECENT NEWS TABLE */}
      <section className="dashboard-panel recent-news-panel">
        <div className="recent-news-heading">
          <div>
            <h2>Recent News</h2>
            <p>
              {loadingNews
                ? "Loading your news..."
                : `${filteredNews.length} news record(s) found`}
            </p>
          </div>

          <button
            type="button"
            className="create-news-btn"
            onClick={() => navigate("/reporter/create-news")}
          >
            <span>＋</span> Create News
          </button>
        </div>

        <div className="news-toolbar">
          <div className="news-search-box">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search by News ID, slug, category or location"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>

          <button
            type="button"
            className={`table-filter-button ${showFilters ? "selected" : ""}`}
            onClick={() => setShowFilters((value) => !value)}
          >
            <span>☷</span> Filters
          </button>
        </div>

        {showFilters && (
          <div className="dashboard-filter-row">
            <label>
              Category
              <select
                value={newsType}
                onChange={(event) => setNewsType(event.target.value)}
              >
                <option value="All">All Categories</option>
                {NEWS_FORMATS.map((format) => (
                  <option value={format} key={format}>
                    {format}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Status
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Published">Published</option>
                <option value="Correction Required">Correction Required</option>
                <option value="Rejected">Rejected</option>
              </select>
            </label>

            <label>
              From Date
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </label>

            <label>
              To Date
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </label>

            <button
              type="button"
              className="clear-filters-btn"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          </div>
        )}

        <div className="recent-news-table-wrap">
          <table className="recent-news-table">
            <thead>
              <tr>
                <th>News ID</th>
                <th>Thumbnail</th>
                <th>News Slug</th>
                <th>Category</th>
                <th>Location</th>
                <th>Submitted Date</th>
                <th>Last Updated</th>
                <th>Current Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loadingNews ? (
                <tr>
                  <td colSpan="9" className="table-message">
                    Loading your news records...
                  </td>
                </tr>
              ) : newsError ? (
                <tr>
                  <td colSpan="9" className="table-message error-message">
                    {newsError}
                  </td>
                </tr>
              ) : recentNews.length === 0 ? (
                <tr>
                  <td colSpan="9" className="table-message">
                    <div className="table-empty-state">
                      <span>▤</span>
                      <strong>No news found</strong>
                      <p>
                        {allNews.length === 0
                          ? "You have not submitted any news or saved any drafts yet."
                          : "Try changing your search or filters."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                recentNews.map((item, index) => {
                  const menuId = `${item.isDraft ? "draft" : "news"}-${item.id ?? index}`;

                  return (
                    <tr key={menuId}>
                      <td>
                        <span className="news-id-badge">
                          {item.displayId ?? "—"}
                        </span>
                      </td>

                      <td>
                        <div className="news-thumbnail">
                          {item.thumbnail ? (
                            <img
                              src={item.thumbnail}
                              alt={item.title || "News thumbnail"}
                              loading="lazy"
                              onError={(event) => {
                                console.error(
                                  "THUMBNAIL ERROR:",
                                  event.currentTarget.src
                                );
                                event.currentTarget.style.display = "none";
                                event.currentTarget.parentElement.classList.add(
                                  "thumbnail-placeholder"
                                );
                              }}
                            />
                          ) : (
                            <span>▧</span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="news-slug-cell" title={item.slug}>
                          <strong>{item.slug}</strong>
                          <span>{item.title}</span>
                        </div>
                      </td>

                      <td>
                        <span className="category-chip">
                          {item.type}
                        </span>
                      </td>

                      <td className="location-cell">{item.area}</td>
                      <td>{formatDate(item.submittedDate)}</td>
                      <td>{formatDate(item.updatedDate)}</td>

                      <td>
                        <span className={`status-badge ${getStatusClass(item.status)}`}>
                          <i />
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <div className="action-menu-wrapper">
                          <button
                            type="button"
                            className="three-dot-button"
                            onClick={(event) => {
                              if (openMenuId === menuId) {
                                setOpenMenuId(null);
                                return;
                              }

                              const rect = event.currentTarget.getBoundingClientRect();

                              setActionMenuPosition({
                                top: rect.bottom + 6,
                                left: Math.max(8, rect.right - 150),
                              });

                              setOpenMenuId(menuId);
                            }}
                            aria-label="News actions"
                            aria-expanded={openMenuId === menuId}
                          >
                            ⋮
                          </button>
                        </div>

                        {openMenuId === menuId &&
                          createPortal(
                            <div
                              className="action-dropdown"
                              style={{
                                position: "fixed",
                                top: `${actionMenuPosition.top}px`,
                                left: `${actionMenuPosition.left}px`,
                                zIndex: 99999,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleViewNews(item)}
                              >
                                <span>👁</span>
                                View
                              </button>

                              {canEdit(item) && (
                                <button
                                  type="button"
                                  onClick={() => handleEditNews(item)}
                                >
                                  <span>✏️</span>
                                  Edit
                                </button>
                              )}
                            </div>,
                            document.body
                          )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loadingNews && !newsError && filteredNews.length > 8 && (
          <div className="table-footer">
            Showing 8 of {filteredNews.length} news records
          </div>
        )}
      </section>

      {/* RECENT NOTIFICATIONS */}
      <section className="dashboard-panel reporter-notifications-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent Notifications</h2>
            <p>Latest updates about your news</p>
          </div>

          <button
            type="button"
            className="view-all-notifications"
            onClick={() => navigate("/reporter/notifications")}
          >
            View All
          </button>
        </div>

        {loadingNotifications ? (
          <div className="notification-empty">
            Loading notifications...
          </div>
        ) : notificationError ? (
          <div className="notification-empty">
            {notificationError}
          </div>
        ) : notifications.length === 0 ? (
          <div className="notification-empty">
            No notifications yet.
          </div>
        ) : (
          <div className="reporter-notification-list">
            {notifications.slice(0, 4).map((item, index) => (
              <article
                className={`reporter-notification-item ${
                  !item.is_read && !item.read_at ? "unread" : ""
                }`}
                key={item.id || item.notification_id || index}
              >
                <span className="notification-check">✓</span>

                <div>
                  <h3>{getNotificationTitle(item)}</h3>
                  <p>{getNotificationMessage(item)}</p>
                  <span className="notification-time">
                    {timeAgo(getNotificationDate(item))}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Dashboard;
