
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import "./EditorProfile.css";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/+$/, "");

const getToken = () => {
  try {
    const user = JSON.parse(
      sessionStorage.getItem("emAxisUser") || "{}"
    );

    return user.token || user.accessToken || "";
  } catch {
    return "";
  }
};

// PROFILE IMAGE URL HANDLER
const getProfileImageUrl = (image) => {
  if (!image) return "";

  const value = String(image).trim();

  if (!value) return "";

  if (/^(https?:\/\/|data:image\/|blob:)/i.test(value)) {
    return value;
  }

  if (
    value.length > 100 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    return `data:image/jpeg;base64,${value}`;
  }

  return `${API_ORIGIN}/${value.replace(/^\/+/, "")}`;
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusClass = (status) => {
  const value = String(status || "").toLowerCase();

  if (value.includes("publish")) return "published";
  if (value.includes("approv")) return "approved";
  if (value.includes("reject")) return "rejected";
  if (value.includes("correction")) return "correction";
  if (value.includes("pending")) return "pending";

  return "default";
};

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "ED";

function EditorProfile() {
  const { id } = useParams();

  const [editor, setEditor] = useState(null);
  const [news, setNews] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [newsLoading, setNewsLoading] = useState(true);
  const [error, setError] = useState("");
  const [newsError, setNewsError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // FETCH EDITOR PROFILE AND REVIEWED NEWS
  useEffect(() => {
    let active = true;

    const fetchEditorProfile = async () => {
      setLoading(true);
      setNewsLoading(true);
      setError("");
      setNewsError("");

      try {
        const token = getToken();

        if (!token) {
          throw new Error(
            "Login session expired. Please login again."
          );
        }

        const response = await fetch(
          `${API_ORIGIN}/api/channel-head/editors/${id}/profile`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load editor profile."
          );
        }

        if (!active) return;

        setEditor(result.editor || null);

        setNews(
          Array.isArray(result.reviewedNews)
            ? result.reviewedNews
            : []
        );

        setSummary(result.summary || {});
      } catch (err) {
        if (!active) return;

        console.error("EDITOR PROFILE ERROR:", err);

        setError(
          err.message || "Failed to load editor profile."
        );
      } finally {
        if (active) {
          setLoading(false);
          setNewsLoading(false);
        }
      }
    };

    if (id) {
      fetchEditorProfile();
    }

    return () => {
      active = false;
    };
  }, [id]);

  const editorName =
    editor?.full_name ||
    editor?.name ||
    editor?.editor_name ||
    "Editor";

  const editorId = editor?.id || id;
  const editorEmail = editor?.email || "Not available";

  const editorPhone =
    editor?.mobile ||
    editor?.mobile_number ||
    editor?.phone ||
    "Not available";

  // EDITOR PROFILE IMAGE
  const profileImage = getProfileImageUrl(
    editor?.profile_image ||
    editor?.profile_photo ||
    editor?.profileImage ||
    editor?.avatar ||
    ""
  );

  const filteredNews = useMemo(() => {
    const query = search.trim().toLowerCase();

    return news.filter((item) => {
      const title = String(
        item.news_title ||
        item.title ||
        item.news_slug ||
        ""
      ).toLowerCase();

      const format = String(
        item.news_format || ""
      ).toLowerCase();

      const reporter = String(
        item.reporter_name || ""
      ).toLowerCase();

      const reviewStatus = String(
        item.review_status || ""
      ).toLowerCase();

      const matchesSearch =
        !query ||
        title.includes(query) ||
        format.includes(query) ||
        reporter.includes(query);

      const matchesStatus =
        statusFilter === "All" ||
        reviewStatus === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [news, search, statusFilter]);

  // PERFORMANCE STATISTICS
  const stats = useMemo(() => {
    return {
      total: summary.totalReviewed ?? news.length,

      pending:
        summary.pending ??
        news.filter((item) =>
          String(item.review_status || "")
            .toLowerCase()
            .includes("pending")
        ).length,

      approved:
        summary.approved ??
        news.filter((item) =>
          String(item.review_status || "")
            .toLowerCase()
            .includes("approv")
        ).length,

      published:
        summary.published ??
        news.filter((item) =>
          String(item.current_news_status || "")
            .toLowerCase()
            .includes("publish")
        ).length,

      rejected:
        summary.rejected ??
        news.filter((item) =>
          String(item.review_status || "")
            .toLowerCase()
            .includes("reject")
        ).length,
    };
  }, [news, summary]);

  if (loading) {
    return (
      <div className="ch-editor-profile">
        <div className="ep-message">
          Loading editor profile...
        </div>
      </div>
    );
  }

  if (error && !editor) {
    return (
      <div className="ch-editor-profile">
        <div className="ep-message ep-error">
          {error}
        </div>
      </div>
    );
  }

  if (!editor) {
    return (
      <div className="ch-editor-profile">
        <div className="ep-message">
          Editor details not found.
        </div>
      </div>
    );
  }

  return (
    <div className="ch-editor-profile">

      {/* PAGE HEADER */}
      <div className="ep-page-header">
        <div>
          <h1>Editor Profile</h1>
          <p>
            View editor information and reviewed news reports.
          </p>
        </div>
      </div>

      {/* PROFILE CARD */}
      <section className="ep-profile-card">
        <div className="ep-profile-main">

          {/* EDITOR PROFILE PHOTO */}
          <div className="ep-avatar">
            {profileImage ? (
              <>
                <img
                  src={profileImage}
                  alt={`${editorName} profile`}
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";

                    const fallback =
                      event.currentTarget.parentElement.querySelector(
                        ".ep-avatar-fallback-text"
                      );

                    if (fallback) {
                      fallback.style.display = "flex";
                    }
                  }}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: "50%",
                    display: "block",
                  }}
                />

                <span
                  className="ep-avatar-fallback-text"
                  style={{ display: "none" }}
                >
                  {getInitials(editorName)}
                </span>
              </>
            ) : (
              <span>{getInitials(editorName)}</span>
            )}
          </div>

          <div className="ep-identity">
            <h2>{editorName}</h2>

            <p className="ep-editor-id">
              ID: EDT-{editorId}
            </p>

            <span
              className={`ep-account-status ${
                String(
                  editor.account_status ||
                  editor.status ||
                  ""
                )
                  .toLowerCase()
                  .includes("inactive")
                  ? "inactive"
                  : "active"
              }`}
            >
              {editor.account_status ||
                editor.status ||
                "Active"}
            </span>
          </div>
        </div>

        {/* EDITOR DETAILS */}
        <div className="ep-profile-details">

          <div className="ep-detail-item">
            <span className="ep-detail-icon">✉</span>
            <div>
              <small>Email Address</small>
              <strong>{editorEmail}</strong>
            </div>
          </div>

          <div className="ep-detail-item">
            <span className="ep-detail-icon">☎</span>
            <div>
              <small>Mobile Number</small>
              <strong>{editorPhone}</strong>
            </div>
          </div>

          <div className="ep-detail-item">
            <span className="ep-detail-icon">📍</span>
            <div>
              <small>Address</small>
              <strong>
                {editor.address || "Not available"}
              </strong>
            </div>
          </div>

          <div className="ep-detail-item">
            <span className="ep-detail-icon">📅</span>
            <div>
              <small>Joining Date</small>
              <strong>
                {formatDate(
                  editor.joining_date || editor.created_at
                )}
              </strong>
            </div>
          </div>

          <div className="ep-detail-item">
            <span className="ep-detail-icon">👤</span>
            <div>
              <small>Gender</small>
              <strong>
                {editor.gender || "Not available"}
              </strong>
            </div>
          </div>

          <div className="ep-detail-item">
            <span className="ep-detail-icon">🎂</span>
            <div>
              <small>Date of Birth</small>
              <strong>
                {formatDate(editor.date_of_birth)}
              </strong>
            </div>
          </div>

        </div>
      </section>

      {/* NEWS PERFORMANCE */}
      <section className="ep-performance-section">
        <div className="ep-section-heading">
          <div>
            <h2>News Performance</h2>
            <p>
              Overview of all news reviewed by this editor.
            </p>
          </div>
        </div>

        <div className="ep-stats-grid">

          <div className="ep-stat-card total">
            <div className="ep-stat-icon">📰</div>
            <div>
              <span>Total Reviewed</span>
              <strong>{stats.total}</strong>
            </div>
          </div>

          <div className="ep-stat-card pending">
            <div className="ep-stat-icon">⏳</div>
            <div>
              <span>Pending</span>
              <strong>{stats.pending}</strong>
            </div>
          </div>

          <div className="ep-stat-card approved">
            <div className="ep-stat-icon">✓</div>
            <div>
              <span>Approved</span>
              <strong>{stats.approved}</strong>
            </div>
          </div>

          <div className="ep-stat-card published">
            <div className="ep-stat-icon">🌐</div>
            <div>
              <span>Published</span>
              <strong>{stats.published}</strong>
            </div>
          </div>

          <div className="ep-stat-card rejected">
            <div className="ep-stat-icon">✕</div>
            <div>
              <span>Rejected</span>
              <strong>{stats.rejected}</strong>
            </div>
          </div>

        </div>
      </section>

      {/* ALL REVIEWED NEWS */}
      <section className="ep-news-section">

        <div className="ep-news-heading">
          <div>
            <h2>All Reviewed News</h2>
            <p>
              Complete list of news reviewed by {editorName}.
            </p>
          </div>

          <span className="ep-news-count">
            {filteredNews.length} News
          </span>
        </div>

        {/* SEARCH AND FILTER */}
        <div className="ep-news-filters">

          <div className="ep-search-box">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search news by title, format or reporter..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="All">All Review Status</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Correction Required">
              Correction Required
            </option>
          </select>

        </div>

        {newsError ? (
          <div className="ep-message ep-error">
            {newsError}
          </div>
        ) : (
          <div className="ep-table-wrapper">
            <table className="ep-reviewed-news-table">

              <thead>
                <tr>
                  <th>Sr. No.</th>
                  <th>News Title</th>
                  <th>News Format</th>
                  <th>Reporter</th>
                  <th>Review Status</th>
                  <th>Current News Status</th>
                  <th>Review Date</th>
                  <th>Feedback</th>
                </tr>
              </thead>

              <tbody>
                {newsLoading ? (
                  <tr>
                    <td colSpan="8" className="ep-empty-row">
                      Loading reviewed news...
                    </td>
                  </tr>
                ) : filteredNews.length > 0 ? (
                  filteredNews.map((item, index) => (
                    <tr key={item.news_id || item.id || index}>

                      <td className="ep-serial-cell">
                        {index + 1}
                      </td>

                      <td className="ep-table-title">
                        {item.news_title ||
                          item.title ||
                          item.news_slug ||
                          "Untitled News"}
                      </td>

                      <td>
                        {item.news_format || "Not available"}
                      </td>

                      <td>
                        {item.reporter_name || "Not available"}
                      </td>

                      <td>
                        <span
                          className={`ep-news-status ${getStatusClass(
                            item.review_status
                          )}`}
                        >
                          {item.review_status || "Not available"}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`ep-news-status ${getStatusClass(
                            item.current_news_status
                          )}`}
                        >
                          {item.current_news_status || "Not available"}
                        </span>
                      </td>

                      <td>
                        {formatDate(item.reviewed_at)}
                      </td>

                      <td className="ep-table-feedback">
                        {item.editor_feedback || "No feedback provided"}
                      </td>

                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" className="ep-empty-row">
                      {news.length === 0
                        ? "No reviewed news found for this editor."
                        : "No news matches your search or selected status."}
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>
        )}

      </section>
    </div>
  );
}

export default EditorProfile;
