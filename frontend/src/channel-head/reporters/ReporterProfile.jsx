
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import "./ReporterProfile.css";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/+$/, "");

const getStoredUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
  } catch {
    return {};
  }
};

const getToken = () => {
  const user = getStoredUser();
  return user.token || user.accessToken || "";
};

// PROFILE IMAGE URL HANDLER
const getProfileImageUrl = (image) => {
  if (!image) return "";

  const value = String(image).trim();

  if (!value) return "";

  // Full image URL or Base64 data URL
  if (/^(https?:\/\/|data:image\/|blob:)/i.test(value)) {
    return value;
  }

  // Raw Base64 image
  if (
    value.length > 100 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    return `data:image/jpeg;base64,${value}`;
  }

  // Relative image path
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

const getCurrentStatus = (item) =>
  item.current_news_status ||
  item.news_status ||
  item.status ||
  "Pending";

const getReviewStatus = (item) =>
  item.review_status ||
  item.reviewStatus ||
  item.editor_review_status ||
  "Not Reviewed";

const getNewsTitle = (item) =>
  item.news_title ||
  item.title ||
  item.headline ||
  "Untitled News";

const getEditorName = (item) =>
  item.assigned_editor_name ||
  item.editor_name ||
  item.editor_full_name ||
  item.reviewed_by_name ||
  item.editor ||
  "Not assigned";

const getFeedback = (item) =>
  item.editor_feedback ||
  item.feedback ||
  item.review_feedback ||
  item.remarks ||
  "No feedback";

function ReporterProfile() {
  const { id } = useParams();
  const location = useLocation();

  const [reporter, setReporter] = useState(
    location.state?.reporter || null
  );

  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newsLoading, setNewsLoading] = useState(true);
  const [error, setError] = useState("");
  const [newsError, setNewsError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // FETCH REPORTER PROFILE
  useEffect(() => {
    const fetchReporterProfile = async () => {
      setLoading(true);
      setError("");

      try {
        const token = getToken();

        if (!token) {
          throw new Error(
            "Login session expired. Please login again."
          );
        }

        const response = await fetch(
          `${API_ORIGIN}/api/reporters/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load reporter profile."
          );
        }

        const reporterData =
          result.reporter ||
          result.data ||
          result;

        setReporter(reporterData);
      } catch (err) {
        setError(
          err.message || "Failed to load reporter profile."
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchReporterProfile();
    }
  }, [id]);

  // FETCH REPORTER SUBMITTED NEWS
  useEffect(() => {
    const fetchReporterNews = async () => {
      setNewsLoading(true);
      setNewsError("");

      try {
        const token = getToken();

        if (!token) {
          throw new Error(
            "Login session expired. Please login again."
          );
        }

        const response = await fetch(
          `${API_ORIGIN}/api/news/reporter/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load reporter news."
          );
        }

        const newsList = Array.isArray(result)
          ? result
          : result.news ||
            result.data ||
            result.reportedNews ||
            [];

        setNews(Array.isArray(newsList) ? newsList : []);
      } catch (err) {
        setNewsError(
          err.message || "Failed to load submitted news."
        );
      } finally {
        setNewsLoading(false);
      }
    };

    if (id) {
      fetchReporterNews();
    }
  }, [id]);

  // SEARCH AND STATUS FILTER
  const filteredNews = useMemo(() => {
    return news.filter((item) => {
      const title = getNewsTitle(item);

      const format =
        item.news_format ||
        item.format ||
        item.category ||
        item.news_category ||
        "";

      const editor = getEditorName(item);
      const feedback = getFeedback(item);

      const searchText = search.toLowerCase();

      const matchesSearch =
        String(title).toLowerCase().includes(searchText) ||
        String(format).toLowerCase().includes(searchText) ||
        String(editor).toLowerCase().includes(searchText) ||
        String(feedback).toLowerCase().includes(searchText);

      const currentStatus = String(
        getCurrentStatus(item)
      ).toLowerCase();

      const reviewStatus = String(
        getReviewStatus(item)
      ).toLowerCase();

      const matchesStatus =
        statusFilter === "All" ||
        currentStatus === statusFilter.toLowerCase() ||
        reviewStatus === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [news, search, statusFilter]);

  // PERFORMANCE STATISTICS
  const stats = useMemo(() => {
    return {
      total: news.length,

      pending: news.filter((item) => {
        const review = String(
          getReviewStatus(item)
        ).toLowerCase();

        const current = String(
          getCurrentStatus(item)
        ).toLowerCase();

        return (
          review.includes("pending") ||
          current.includes("pending")
        );
      }).length,

      approved: news.filter((item) => {
        const review = String(
          getReviewStatus(item)
        ).toLowerCase();

        const current = String(
          getCurrentStatus(item)
        ).toLowerCase();

        return (
          review.includes("approv") ||
          current.includes("approv")
        );
      }).length,

      published: news.filter((item) =>
        String(getCurrentStatus(item))
          .toLowerCase()
          .includes("publish")
      ).length,

      rejected: news.filter((item) => {
        const review = String(
          getReviewStatus(item)
        ).toLowerCase();

        const current = String(
          getCurrentStatus(item)
        ).toLowerCase();

        return (
          review.includes("reject") ||
          current.includes("reject")
        );
      }).length,

      correction: news.filter((item) => {
        const review = String(
          getReviewStatus(item)
        ).toLowerCase();

        const current = String(
          getCurrentStatus(item)
        ).toLowerCase();

        return (
          review.includes("correction") ||
          current.includes("correction")
        );
      }).length,
    };
  }, [news]);

  if (loading && !reporter) {
    return (
      <div className="ch-reporter-profile">
        <div className="rp-message">
          Loading reporter profile...
        </div>
      </div>
    );
  }

  if (error && !reporter) {
    return (
      <div className="ch-reporter-profile">
        <div className="rp-message rp-error">
          {error}
        </div>
      </div>
    );
  }

  if (!reporter) {
    return (
      <div className="ch-reporter-profile">
        <div className="rp-message">
          Reporter details not found.
        </div>
      </div>
    );
  }

  const reporterName =
    reporter.name ||
    reporter.full_name ||
    reporter.reporter_name ||
    "Reporter";

  const reporterId =
    reporter.reporterCode ||
    reporter.reporter_id ||
    reporter.id ||
    id;

  const reporterEmail =
    reporter.email || "Not available";

  const reporterPhone =
    reporter.phone ||
    reporter.mobile ||
    reporter.mobile_number ||
    "Not available";

  // REPORTER PROFILE IMAGE
  const profileImage = getProfileImageUrl(
    reporter.profile_image ||
    reporter.profile_photo ||
    reporter.profileImage ||
    reporter.avatar ||
    ""
  );

  const reporterInitial = reporterName
    .charAt(0)
    .toUpperCase();

  return (
    <div className="ch-reporter-profile">

      {/* PAGE HEADER */}
      <div className="rp-page-header">
        <div>
          <h1>Reporter Profile</h1>
          <p>
            View reporter information and submitted news reports.
          </p>
        </div>
      </div>

      {/* PROFILE CARD */}
      <section className="rp-profile-card">
        <div className="rp-profile-main">

          {/* REPORTER PROFILE PHOTO */}
          <div className="rp-avatar">
            {profileImage ? (
              <>
                <img
                  src={profileImage}
                  alt={`${reporterName} profile`}
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";

                    const fallback =
                      event.currentTarget.parentElement.querySelector(
                        ".rp-avatar-fallback-text"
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
                  className="rp-avatar-fallback-text"
                  style={{ display: "none" }}
                >
                  {reporterInitial}
                </span>
              </>
            ) : (
              <span>{reporterInitial}</span>
            )}
          </div>

          <div className="rp-identity">
            <h2>{reporterName}</h2>

            <p className="rp-reporter-id">
              ID: {reporterId}
            </p>

            <span
              className={`rp-account-status ${
                String(
                  reporter.status ||
                  reporter.account_status ||
                  ""
                )
                  .toLowerCase()
                  .includes("inactive")
                  ? "inactive"
                  : "active"
              }`}
            >
              {reporter.status ||
                reporter.account_status ||
                "Active"}
            </span>
          </div>
        </div>

        {/* REPORTER DETAILS */}
        <div className="rp-profile-details">

          <div className="rp-detail-item">
            <span className="rp-detail-icon">✉</span>
            <div>
              <small>Email Address</small>
              <strong>{reporterEmail}</strong>
            </div>
          </div>

          <div className="rp-detail-item">
            <span className="rp-detail-icon">☎</span>
            <div>
              <small>Mobile Number</small>
              <strong>{reporterPhone}</strong>
            </div>
          </div>

          <div className="rp-detail-item">
            <span className="rp-detail-icon">📍</span>
            <div>
              <small>Reporting Area</small>
              <strong>
                {reporter.reporting_area ||
                  reporter.location ||
                  reporter.area ||
                  "Not available"}
              </strong>
            </div>
          </div>

          <div className="rp-detail-item">
            <span className="rp-detail-icon">📅</span>
            <div>
              <small>Joining Date</small>
              <strong>
                {formatDate(
                  reporter.joining_date ||
                  reporter.joined ||
                  reporter.created_at
                )}
              </strong>
            </div>
          </div>

          <div className="rp-detail-item">
            <span className="rp-detail-icon">👤</span>
            <div>
              <small>Gender</small>
              <strong>
                {reporter.gender || "Not available"}
              </strong>
            </div>
          </div>

          <div className="rp-detail-item">
            <span className="rp-detail-icon">🎂</span>
            <div>
              <small>Date of Birth</small>
              <strong>
                {formatDate(
                  reporter.date_of_birth || reporter.dob
                )}
              </strong>
            </div>
          </div>

        </div>
      </section>

      {/* NEWS PERFORMANCE */}
      <section className="rp-performance-section">
        <div className="rp-section-heading">
          <div>
            <h2>News Performance</h2>
            <p>
              Overview of all news submitted by this reporter.
            </p>
          </div>
        </div>

        <div className="rp-stats-grid">

          <div className="rp-stat-card total">
            <div className="rp-stat-icon">📰</div>
            <div>
              <span>Total News</span>
              <strong>{stats.total}</strong>
            </div>
          </div>

          <div className="rp-stat-card pending">
            <div className="rp-stat-icon">⏳</div>
            <div>
              <span>Pending Review</span>
              <strong>{stats.pending}</strong>
            </div>
          </div>

          <div className="rp-stat-card approved">
            <div className="rp-stat-icon">✓</div>
            <div>
              <span>Approved</span>
              <strong>{stats.approved}</strong>
            </div>
          </div>

          <div className="rp-stat-card published">
            <div className="rp-stat-icon">🌐</div>
            <div>
              <span>Published</span>
              <strong>{stats.published}</strong>
            </div>
          </div>

          <div className="rp-stat-card rejected">
            <div className="rp-stat-icon">✕</div>
            <div>
              <span>Rejected</span>
              <strong>{stats.rejected}</strong>
            </div>
          </div>

          <div className="rp-stat-card correction">
            <div className="rp-stat-icon">↻</div>
            <div>
              <span>Correction Required</span>
              <strong>{stats.correction}</strong>
            </div>
          </div>

        </div>
      </section>

      {/* ALL SUBMITTED NEWS */}
      <section className="rp-news-section">
        <div className="rp-news-heading">
          <div>
            <h2>All Submitted News</h2>
            <p>
              Complete submission and review details of {reporterName}.
            </p>
          </div>

          <span className="rp-news-count">
            {filteredNews.length} News
          </span>
        </div>

        {/* SEARCH AND FILTER */}
        <div className="rp-news-filters">

          <div className="rp-search-box">
            <span>⌕</span>

            <input
              type="text"
              placeholder="Search by title, format, editor or feedback..."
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
            <option value="All">All Status</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Published">Published</option>
            <option value="Rejected">Rejected</option>
            <option value="Correction Required">
              Correction Required
            </option>
          </select>

        </div>

        {newsLoading ? (
          <div className="rp-message">
            Loading submitted news...
          </div>
        ) : newsError ? (
          <div className="rp-message rp-error">
            {newsError}
          </div>
        ) : (
          <div className="rp-table-wrapper">
            <table className="rp-news-table">

              <thead>
                <tr>
                  <th>Sr. No.</th>
                  <th>News Title</th>
                  <th>News Format</th>
                  <th>Submitted Date</th>
                  <th>Assigned Editor</th>
                  <th>Review Status</th>
                  <th>Current News Status</th>
                  <th>Editor Feedback</th>
                </tr>
              </thead>

              <tbody>
                {filteredNews.length > 0 ? (
                  filteredNews.map((item, index) => {
                    const title = getNewsTitle(item);

                    const format =
                      item.news_format ||
                      item.format ||
                      item.category ||
                      item.news_category ||
                      "Not available";

                    const submittedDate =
                      item.submitted_at ||
                      item.created_at ||
                      item.submission_date ||
                      item.date;

                    const reviewDate =
                      item.reviewed_at ||
                      item.review_date ||
                      item.updated_at;

                    const editorName = getEditorName(item);
                    const reviewStatus = getReviewStatus(item);
                    const currentStatus = getCurrentStatus(item);
                    const feedback = getFeedback(item);

                    return (
                      <tr key={item.id || item.news_id || index}>

                        <td>{index + 1}</td>

                        <td className="rp-table-title">
                          {title}

                          {(item.news_id || item.id) && (
                            <small>
                              ID: {item.news_id || item.id}
                            </small>
                          )}
                        </td>

                        <td>{format}</td>

                        <td>{formatDate(submittedDate)}</td>

                        <td>{editorName}</td>

                        <td>
                          <span
                            className={`rp-news-status ${getStatusClass(
                              reviewStatus
                            )}`}
                          >
                            {reviewStatus}
                          </span>

                          {reviewDate && (
                            <small className="rp-review-date">
                              {formatDate(reviewDate)}
                            </small>
                          )}
                        </td>

                        <td>
                          <span
                            className={`rp-news-status ${getStatusClass(
                              currentStatus
                            )}`}
                          >
                            {currentStatus}
                          </span>
                        </td>

                        <td className="rp-feedback-cell">
                          {feedback}
                        </td>

                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" className="rp-table-empty">
                      <div>📰</div>
                      <strong>
                        No submitted news found.
                      </strong>
                      <span>
                        No news matches your search or selected status.
                      </span>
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

export default ReporterProfile;
