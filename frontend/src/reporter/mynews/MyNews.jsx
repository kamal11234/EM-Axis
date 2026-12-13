
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./mynews.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_ORIGIN = new URL(API_URL).origin;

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
  if (!value || value === "Not available" || value === "—") {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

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
  if (Array.isArray(data)) return data;

  if (isDraft) {
    if (Array.isArray(data?.drafts)) return data.drafts;
    if (Array.isArray(data?.news)) return data.news;
    if (Array.isArray(data?.data?.drafts)) return data.data.drafts;
  } else {
    if (Array.isArray(data?.news)) return data.news;
    if (Array.isArray(data?.data?.news)) return data.data.news;
  }

  if (Array.isArray(data?.data)) return data.data;

  return [];
}

function normalizeCategory(value = "") {
  const type = String(value).toLowerCase();

  if (type.includes("image") || type.includes("photo")) {
    return "image";
  }

  if (type.includes("video")) return "video";
  if (type.includes("audio")) return "audio";

  return "document";
}

function resolveMediaUrl(file, category = "") {
  const rawUrl =
    file?.url ||
    file?.fileUrl ||
    file?.file_url ||
    file?.publicUrl ||
    file?.downloadUrl ||
    file?.download_url ||
    file?.path ||
    file?.file_path ||
    "";

  if (rawUrl) {
    if (/^(https?:\/\/|blob:|data:)/i.test(rawUrl)) {
      return rawUrl;
    }

    return `${API_ORIGIN}/${String(rawUrl).replace(/^\/+/, "")}`;
  }

  const filename =
    file?.filename ||
    file?.storedName ||
    file?.stored_name ||
    "";

  if (!filename) return "";

  const type = String(
    category || file?.category || file?.type || ""
  ).toLowerCase();

  let folder = "documents";

  if (type.includes("image")) folder = "images";
  else if (type.includes("video")) folder = "video";
  else if (type.includes("audio")) folder = "audio";

  return `${API_ORIGIN}/uploads/${folder}/${encodeURIComponent(filename)}`;
}

function getMediaKind(file, category = "") {
  const mime = String(
    file?.mimeType ||
    file?.mime_type ||
    file?.mimetype ||
    ""
  ).toLowerCase();

  const name = String(
    file?.name || file?.filename || ""
  ).toLowerCase();

  const type = normalizeCategory(
    category || file?.category || file?.type || ""
  );

  if (
    mime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name)
  ) {
    return "image";
  }

  if (
    mime.startsWith("video/") ||
    /\.(mp4|webm|ogg|mov|m4v)$/i.test(name)
  ) {
    return "video";
  }

  if (
    mime.startsWith("audio/") ||
    /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(name)
  ) {
    return "audio";
  }

  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return "pdf";
  }

  return type;
}

function getMediaFiles(item, navigationState = {}) {
  const sources = [
    item?.media_files,
    item?.mediaFiles,
    item?.attachments,
    navigationState?.mediaFiles,
    navigationState?.newsDetails?.media_files,
  ];

  let media = null;

  for (const source of sources) {
    if (source == null || source === "") continue;

    let parsed = source;

    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        continue;
      }
    }

    if (
      (Array.isArray(parsed) && parsed.length > 0) ||
      (parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        Object.values(parsed).some(
          (value) => Array.isArray(value) && value.length > 0
        ))
    ) {
      media = parsed;
      break;
    }
  }

  if (!media) return [];

  let files = [];

  if (Array.isArray(media)) {
    files = media.map((file) => ({
      ...file,
      category: file.category || file.type || "document",
    }));
  } else if (typeof media === "object") {
    files = Object.entries(media).flatMap(([category, values]) => {
      if (!Array.isArray(values)) return [];

      return values.map((file) => ({
        ...file,
        category: file.category || file.type || category,
      }));
    });
  }

  return files.map((file, index) => {
    const kind = getMediaKind(file, file.category);

    const name =
      file.name ||
      file.originalname ||
      file.originalName ||
      file.filename ||
      `Attachment ${index + 1}`;

    return {
      ...file,
      id: file.id || index,
      name,
      kind,
      type: file.category || kind,
      size: file.size || 0,
      url: resolveMediaUrl(file, file.category || kind),
    };
  });
}

function getFileIcon(kind) {
  switch (kind) {
    case "image":
      return "🖼️";
    case "video":
      return "🎥";
    case "audio":
      return "🎵";
    case "pdf":
      return "📕";
    default:
      return "📄";
  }
}

function MyNews() {
  const navigate = useNavigate();
  const location = useLocation();

  const navigationState = location.state || {};
  const newsId = navigationState.newsId;
  const isDraft = Boolean(navigationState.isDraft);
  const passedNews = navigationState.newsDetails;

  const user = getStoredUser();
  const reporterId = user?.id ?? user?.user_id ?? user?.userId;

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
  const [selectedMedia, setSelectedMedia] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadNewsDetails() {
      if (!reporterId || newsId == null || newsId === "") {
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
          ? `${API_URL}/api/news/drafts/${encodeURIComponent(reporterId)}`
          : `${API_URL}/api/news/reporter/${encodeURIComponent(reporterId)}`;

        const token = sessionStorage.getItem("token");

        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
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

        if (!cancelled) {
          if (selected) {
            setItem({
              ...passedNews,
              ...selected,
              media_files:
                selected.media_files ||
                selected.mediaFiles ||
                passedNews?.media_files ||
                passedNews?.mediaFiles ||
                navigationState.mediaFiles,
            });
          } else if (passedNews) {
            setItem(passedNews);
          } else {
            throw new Error(
              "This news could not be found."
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          if (passedNews) {
            setItem(passedNews);
          } else {
            setError(
              err.message || "Unable to load the selected news."
            );
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadNewsDetails();

    return () => {
      cancelled = true;
    };
  }, [reporterId, newsId, isDraft, passedNews]);

  useEffect(() => {
    if (!selectedMedia) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") setSelectedMedia(null);
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedMedia]);

  const getValue = (...values) =>
    values.find(
      (value) =>
        value !== undefined &&
        value !== null &&
        value !== ""
    ) ?? "Not available";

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
          <p>{error || "News details are unavailable."}</p>

          <button
            className="my-news-primary-btn"
            onClick={() => navigate("/reporter/total-news")}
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
    item.newsScript,
    item.content,
    item.description
  );

  // IMPORTANT: use item, not undefined selectedNews
  const mediaFiles = getMediaFiles(item, navigationState);

  const status = isDraft
    ? "Draft"
    : normalizeStatus(
        item.status ?? item.news_status ?? item.newsStatus
      );

  function renderMediaPreview() {
    if (!selectedMedia) return null;

    const { kind, url, name } = selectedMedia;

    return (
      <div
        className="my-news-preview-overlay"
        onClick={() => setSelectedMedia(null)}
        role="presentation"
      >
        <div
          className="my-news-preview-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${name}`}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="my-news-preview-header">
            <div>
              <span className="my-news-preview-icon">
                {getFileIcon(kind)}
              </span>
              <strong>{name}</strong>
            </div>

            <button
              type="button"
              className="my-news-preview-close"
              onClick={() => setSelectedMedia(null)}
              aria-label="Close preview"
            >
              ×
            </button>
          </div>

          <div className="my-news-preview-content">
            {!url ? (
              <div className="my-news-preview-unavailable">
                <h3>Preview unavailable</h3>
                <p>
                  This attachment does not have a valid file URL.
                  Please check the media URL saved by the backend.
                </p>
              </div>
            ) : kind === "image" ? (
              <img src={url} alt={name} />
            ) : kind === "video" ? (
              <video src={url} controls autoPlay playsInline>
                Your browser does not support video playback.
              </video>
            ) : kind === "audio" ? (
              <div className="my-news-audio-preview">
                <span>🎵</span>
                <h3>{name}</h3>
                <audio src={url} controls autoPlay>
                  Your browser does not support audio playback.
                </audio>
              </div>
            ) : kind === "pdf" ? (
              <iframe
                src={url}
                title={name}
                className="my-news-pdf-preview"
              />
            ) : (
              <div className="my-news-document-preview">
                <span>📄</span>
                <h3>{name}</h3>
                <p>
                  This document type may not support an in-page preview.
                  You can open or download it below.
                </p>
                <div className="my-news-document-actions">
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    Open Document
                  </a>
                  <a href={url} download={name}>
                    Download
                  </a>
                </div>
              </div>
            )}
          </div>

          {url && (
            <div className="my-news-preview-footer">
              <a href={url} target="_blank" rel="noopener noreferrer">
                Open in New Tab
              </a>
              <a href={url} download={name}>
                Download File
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <main className="my-news-page">
      <header className="my-news-heading">
        <div>
          <p className="my-news-eyebrow">NEWS DETAILS</p>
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

      <section className="my-news-card">
        <div className="my-news-card-heading">
          <div className="my-news-section-icon">📰</div>
          <div>
            <h2>News Information</h2>
            <p>Basic information about this news story.</p>
          </div>
        </div>

        <div className="my-news-details-grid">
          <div className="my-news-detail">
            <span>NEWS ID</span>
            <strong>{getValue(getNewsId(item))}</strong>
          </div>

          <div className="my-news-detail">
            <span>NEWS FORMAT</span>
            <strong>
              {getValue(item.format, item.news_format, item.newsFormat)}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>NEWS SLUG / TITLE</span>
            <strong>{title}</strong>
          </div>

          <div className="my-news-detail">
            <span>REPORTING LOCATION</span>
            <strong>{getValue(item.location)}</strong>
          </div>

          <div className="my-news-detail">
            <span>EVENT DATE &amp; TIME</span>
            <strong>
              {formatDate(getValue(item.event_date, item.eventDate))}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>SUBMISSION DATE</span>
            <strong>
              {formatDate(getValue(item.created_at, item.createdAt))}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>LAST UPDATED</span>
            <strong>
              {formatDate(getValue(item.updated_at, item.updatedAt))}
            </strong>
          </div>

          <div className="my-news-detail">
            <span>BREAKING NEWS</span>
            <strong>
              {item.breaking_news || item.breakingNews ? "Yes" : "No"}
            </strong>
          </div>
        </div>
      </section>

      <section className="my-news-card">
        <div className="my-news-card-heading">
          <div className="my-news-section-icon">📝</div>
          <div>
            <h2>News Script</h2>
            <p>Complete script associated with this news.</p>
          </div>
        </div>

        <div className="my-news-script">
          {script !== "Not available" && String(script).trim()
            ? script
            : "No news script was returned by the server for this item."}
        </div>
      </section>

      <section className="my-news-card">
        <div className="my-news-card-heading">
          <div className="my-news-section-icon">📎</div>
          <div>
            <h2>Media Files ({mediaFiles.length})</h2>
            <p>Click any attached file to preview it on the screen.</p>
          </div>
        </div>

        {mediaFiles.length > 0 ? (
          <div className="my-news-media-list">
            {mediaFiles.map((file, index) => (
              <button
                type="button"
                className="my-news-media-item my-news-media-clickable"
                key={`${file.name}-${index}`}
                onClick={() => setSelectedMedia(file)}
              >
                <span className="my-news-media-icon">
                  {getFileIcon(file.kind)}
                </span>

                <span className="my-news-media-info">
                  <strong>{file.name}</strong>
                  <small>
                    {file.type || file.kind}
                    {file.size
                      ? ` • ${(Number(file.size) / 1024).toFixed(1)} KB`
                      : ""}
                  </small>
                </span>

                <span className="my-news-media-view">
                  {file.url ? "View File ↗" : "URL Missing"}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="my-news-empty-media">
            No media file details are available for this news.
          </div>
        )}
      </section>

      <div className="my-news-bottom-actions">
        <button
          type="button"
          className="my-news-secondary-btn"
          onClick={() =>
            navigate(
              navigationState.previousPath || "/reporter/total-news"
            )
          }
        >
          Back to News
        </button>
      </div>

      {renderMediaPreview()}
    </main>
  );
}

export default MyNews;
