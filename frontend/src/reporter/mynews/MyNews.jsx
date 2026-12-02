
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./mynews.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function getStoredUser() {
  try {
    const stored = JSON.parse(
      sessionStorage.getItem("emAxisUser") || "null"
    );

    return stored?.user || stored || null;
  } catch {
    return null;
  }
}

function formatDate(value) {
  if (
    !value ||
    value === "Not available" ||
    value === "—"
  ) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizeStatus(value) {
  const status = String(value || "Pending")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  const statusMap = {
    draft: "Draft",
    pending: "Pending",
    submitted: "Pending",
    "in review": "Pending",
    "under review": "Pending",
    approved: "Approved",
    published: "Published",
    rejected: "Rejected",
    "correction required": "Correction Required",
    "needs changes": "Correction Required",
    "changes required": "Correction Required",
  };

  return statusMap[status] || "Pending";
}

function getNewsId(news) {
  return news?.id ?? news?.news_id ?? news?.newsId ?? "";
}

function getRecords(data, isDraft) {
  if (Array.isArray(data)) {
    return data;
  }

  if (isDraft) {
    if (Array.isArray(data?.drafts)) return data.drafts;
    if (Array.isArray(data?.news)) return data.news;
    if (Array.isArray(data?.data?.drafts)) {
      return data.data.drafts;
    }
  } else {
    if (Array.isArray(data?.news)) return data.news;
    if (Array.isArray(data?.data?.news)) {
      return data.data.news;
    }
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
}

function MyNews() {
  const navigate = useNavigate();
  const location = useLocation();

  const navigationState = location.state || {};

  const newsId = navigationState.newsId;
  const isDraft = Boolean(navigationState.isDraft);
  const passedNews = navigationState.newsDetails;

  const user = getStoredUser();

  const reporterId =
    user?.id ?? user?.user_id ?? user?.userId;

  const [item, setItem] = useState(() => {
    if (
      passedNews &&
      String(getNewsId(passedNews)) === String(newsId)
    ) {
      return passedNews;
    }

    return null;
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadNewsDetails() {
      if (
        !reporterId ||
        newsId == null ||
        newsId === ""
      ) {
        if (!cancelled) {
          setError(
            "News details are missing. Please open this page using the View button."
          );
          setLoading(false);
        }

        return;
      }

      setLoading(true);
      setError("");

      try {
        const endpoint = isDraft
          ? `${API_URL}/api/news/drafts/${encodeURIComponent(
              reporterId
            )}`
          : `${API_URL}/api/news/reporter/${encodeURIComponent(
              reporterId
            )}`;

        const token = sessionStorage.getItem("token");

        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            Accept: "application/json",
            ...(token
              ? { Authorization: `Bearer ${token}` }
              : {}),
          },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data?.success === false) {
          throw new Error(
            data?.message ||
              data?.error ||
              "Unable to load news details."
          );
        }

        const records = getRecords(data, isDraft);

        const selected = records.find(
          (record) =>
            String(getNewsId(record)) === String(newsId)
        );

        if (!selected) {
          if (passedNews && !cancelled) {
            setItem(passedNews);
            return;
          }

          throw new Error(
            "This news could not be found. It may have been deleted or moved."
          );
        }

        if (!cancelled) {
          setItem(selected);
        }
      } catch (err) {
        if (!cancelled) {
          if (passedNews) {
            setItem(passedNews);
          } else {
            setError(
              err.message ||
                "Unable to load the selected news."
            );
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadNewsDetails();

    return () => {
      cancelled = true;
    };
  }, [reporterId, newsId, isDraft, passedNews]);

  const getValue = (...values) =>
    values.find(
      (value) =>
        value !== undefined &&
        value !== null &&
        value !== ""
    ) ?? "Not available";

  function getMediaFiles() {
    if (!item) return [];

    let media = getValue(
      item.media_files,
      item.mediaFiles,
      item.attachments
    );

    if (media === "Not available") return [];

    if (typeof media === "string") {
      try {
        media = JSON.parse(media);
      } catch {
        return [{ type: "Media", name: media }];
      }
    }

    if (Array.isArray(media)) {
      return media.map((file) =>
        typeof file === "string"
          ? { type: "Media", name: file }
          : file
      );
    }

    if (typeof media === "object" && media !== null) {
      return Object.entries(media).flatMap(
        ([type, files]) => {
          const list = Array.isArray(files)
            ? files
            : [files];

          return list
            .filter(Boolean)
            .map((file) =>
              typeof file === "string"
                ? { type, name: file }
                : { type, ...file }
            );
        }
      );
    }

    return [];
  }

  if (loading) {
    return (
      <main className="my-news-page">
        <div className="my-news-message">
          <div className="my-news-loader" />
          <h2>Loading News Details...</h2>
          <p>Please wait while your news is fetched.</p>
        </div>
      </main>
    );
  }

  if (error || !item) {
    return (
      <main className="my-news-page">
        <div className="my-news-message error">
          <h2>Unable to Display News</h2>
          <p>
            {error || "News details are unavailable."}
          </p>

          <button
            className="my-news-primary-btn"
            onClick={() =>
              navigate("/reporter/total-news")
            }
            type="button"
          >
            Open Total News
          </button>
        </div>
      </main>
    );
  }

  const title = getValue(
    item.title,
    item.news_slug,
    item.newsSlug,
    item.news_title,
    item.newsTitle
  );

  const script = getValue(
    item.script,
    item.news_script,
    item.content,
    item.description
  );

  const mediaFiles = getMediaFiles();

  const status = isDraft
    ? "Draft"
    : normalizeStatus(
        item.status ??
          item.news_status ??
          item.newsStatus
      );

  return (
    <main className="my-news-page">
      {/* PAGE HEADING */}
      <header className="my-news-heading">
        <div>
          <p className="my-news-eyebrow">
            NEWS DETAILS
          </p>

          <h1>{title}</h1>

          <p className="my-news-subtitle">
            View the complete details of your news submission.
          </p>
        </div>

        <span
          className={`my-news-status status-${status
            .toLowerCase()
            .replace(/\s+/g, "-")}`}
        >
          {status}
        </span>
      </header>

      {/* NEWS INFORMATION */}
      <section className="my-news-card">
        <div className="my-news-card-heading">
          <div className="my-news-section-icon">📰</div>

          <div>
            <h2>News Information</h2>
            <p>
              Basic information about this news story.
            </p>
          </div>
        </div>

        <div className="my-news-details-grid">
          <div className="my-news-detail">
            <span>NEWS ID</span>
            <strong>
              {getValue(getNewsId(item))}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>NEWS FORMAT</span>
            <strong>
              {getValue(
                item.format,
                item.news_format,
                item.newsFormat
              )}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>NEWS SLUG / TITLE</span>
            <strong>{title}</strong>
          </div>

          <div className="my-news-detail">
            <span>REPORTING LOCATION</span>
            <strong>
              {getValue(item.location)}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>EVENT DATE &amp; TIME</span>
            <strong>
              {formatDate(
                getValue(
                  item.event_date,
                  item.eventDate
                )
              )}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>SUBMISSION DATE</span>
            <strong>
              {formatDate(
                getValue(
                  item.created_at,
                  item.createdAt
                )
              )}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>LAST UPDATED</span>
            <strong>
              {formatDate(
                getValue(
                  item.updated_at,
                  item.updatedAt
                )
              )}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>BREAKING NEWS</span>
            <strong>
              {item.breaking_news || item.breakingNews
                ? "Yes"
                : "No"}
            </strong>
          </div>
        </div>
      </section>

      {/* NEWS SCRIPT */}
      <section className="my-news-card">
        <div className="my-news-card-heading">
          <div className="my-news-section-icon">📝</div>

          <div>
            <h2>News Script</h2>
            <p>
              Complete script associated with this news.
            </p>
          </div>
        </div>

        <div className="my-news-script">
          {script !== "Not available" &&
          String(script).trim()
            ? script
            : "No news script was returned by the server for this item."}
        </div>
      </section>

      {/* MEDIA FILES */}
      <section className="my-news-card">
        <div className="my-news-card-heading">
          <div className="my-news-section-icon">📎</div>

          <div>
            <h2>Media Files</h2>
            <p>
              Audio, video, images and documents linked to this news.
            </p>
          </div>
        </div>

        {mediaFiles.length > 0 ? (
          <div className="my-news-media-list">
            {mediaFiles.map((file, index) => (
              <div
                className="my-news-media-item"
                key={`${file.type || "Media"}-${
                  file.name || file.filename || index
                }-${index}`}
              >
                <span className="my-news-media-icon">
                  {String(file.type || "")
                    .toLowerCase()
                    .includes("audio")
                    ? "🎵"
                    : String(file.type || "")
                        .toLowerCase()
                        .includes("video")
                    ? "🎥"
                    : String(file.type || "")
                        .toLowerCase()
                        .includes("image")
                    ? "🖼️"
                    : "📄"}
                </span>

                <div>
                  <strong>
                    {file.name ||
                      file.filename ||
                      "Media file"}
                  </strong>

                  <span>
                    {file.type || "Attachment"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="my-news-empty-media">
            No media file details are available for this news.
          </div>
        )}
      </section>

      {/* BOTTOM ACTIONS */}
      <div className="my-news-bottom-actions">
        <button
          type="button"
          className="my-news-secondary-btn"
          onClick={() =>
            navigate("/reporter/total-news")
          }
        >
          View Total News
        </button>
      </div>
    </main>
  );
}

export default MyNews;
