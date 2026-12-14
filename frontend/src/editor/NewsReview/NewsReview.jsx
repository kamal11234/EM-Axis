
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./NewsReview.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = `${API_BASE}/api/news`;

// =====================================
// DATE FORMAT
// =====================================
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

// =====================================
// SAFE SESSION DATA
// =====================================
const getSessionData = () => {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
  } catch (error) {
    console.error("Session parsing error:", error);
    return {};
  }
};

// =====================================
// PARSE MEDIA FILES
// =====================================
const parseMediaFiles = (media) => {
  if (!media) return {};

  if (typeof media === "string") {
    try {
      media = JSON.parse(media);
    } catch (error) {
      console.error("Media JSON parsing error:", error);
      return {};
    }
  }

  if (Array.isArray(media)) {
    const grouped = {
      images: [],
      video: [],
      audio: [],
      documents: [],
    };

    media.forEach((file) => {
      const mime = String(
        file?.mimeType || file?.mimetype || file?.type || ""
      ).toLowerCase();

      if (mime.startsWith("image/")) grouped.images.push(file);
      else if (mime.startsWith("video/")) grouped.video.push(file);
      else if (mime.startsWith("audio/")) grouped.audio.push(file);
      else grouped.documents.push(file);
    });

    return grouped;
  }

  return typeof media === "object" ? media : {};
};

// =====================================
// GET FILE URL
// =====================================
const getFileUrl = (file, category) => {
  if (!file) return "";

  if (typeof file === "string") {
    if (/^(https?:\/\/|blob:|data:)/i.test(file)) {
      return file;
    }

    return `${API_BASE}/${file.replace(/^\/+/, "")}`;
  }

  const savedUrl = file.url || file.fileUrl;

  if (savedUrl) {
    if (/^(https?:\/\/|blob:|data:)/i.test(savedUrl)) {
      return savedUrl;
    }

    return `${API_BASE}/${String(savedUrl).replace(/^\/+/, "")}`;
  }

  if (file.path || file.location) {
    let savedPath = String(file.path || file.location).replace(/\\/g, "/");

    const uploadsIndex = savedPath.toLowerCase().lastIndexOf("/uploads/");

    if (uploadsIndex !== -1) {
      savedPath = savedPath.substring(uploadsIndex + 1);
    } else if (savedPath.toLowerCase().startsWith("uploads/")) {
      // Already contains uploads folder
    } else if (!savedPath.startsWith("/")) {
      savedPath = `uploads/${savedPath}`;
    }

    return `${API_BASE}/${savedPath.replace(/^\/+/, "")}`;
  }

  if (file.filename) {
    return `${API_BASE}/uploads/${category}/${encodeURIComponent(
      file.filename
    )}`;
  }

  return "";
};

// =====================================
// GET FILE NAME
// =====================================
const getFileName = (file, fallback) => {
  if (typeof file === "object" && file) {
    return (
      file.originalname ||
      file.originalName ||
      file.name ||
      file.filename ||
      fallback
    );
  }

  const url = typeof file === "string" ? file : "";

  if (url) {
    try {
      return decodeURIComponent(url.split("/").pop().split("?")[0]);
    } catch {
      return fallback;
    }
  }

  return fallback;
};

// =====================================
// RESPONSE HANDLER
// =====================================
const getResponseData = async (response) => {
  try {
    return await response.json();
  } catch {
    throw new Error("Invalid server response. Please try again.");
  }
};

// =====================================
// COMPONENT
// =====================================
function NewsReview() {
  const navigate = useNavigate();
  const location = useLocation();

  const selectedNews = location.state?.news || null;

  // =====================================
  // CURRENT EDITOR DETAILS
  // =====================================
  const savedUser = getSessionData();
  const currentUser = savedUser.user || savedUser;

  const editorId = Number(currentUser.id);

  // Supports token stored at either session object level.
  const token =
    savedUser.token ||
    currentUser.token ||
    savedUser.accessToken ||
    currentUser.accessToken ||
    "";

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  // =====================================
  // STATES
  // =====================================
  const [news, setNews] = useState(selectedNews);
  const [status, setStatus] = useState(selectedNews?.status || "Pending");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [activeMedia, setActiveMedia] = useState("images");
  const [selectedFile, setSelectedFile] = useState(0);

  const [showDialog, setShowDialog] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  // =====================================
  // LOAD NEWS
  // =====================================
  useEffect(() => {
    let cancelled = false;

    const loadNews = async () => {
      try {
        setLoading(true);
        setError("");

        if (!token) {
          throw new Error("Authentication token not found. Please login again.");
        }

        const response = await fetch(API_URL, {
          method: "GET",
          headers: {
            ...authHeaders,
          },
        });

        const result = await getResponseData(response);

        if (response.status === 401 || response.status === 403) {
          throw new Error(
            result.message || "Authentication failed. Please login again."
          );
        }

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load news.");
        }

        const allNews = Array.isArray(result.news) ? result.news : [];

        const currentNews =
          selectedNews?.id != null
            ? allNews.find(
                (item) => String(item.id) === String(selectedNews.id)
              )
            : null;

        if (!currentNews) {
          throw new Error(
            "News record not found. Please return to All News and select a news item."
          );
        }

        if (!cancelled) {
          setNews(currentNews);
          setStatus(currentNews.status || "Pending");
        }
      } catch (err) {
        if (!cancelled) {
          const errorMessage =
            err.message || "Unable to load news from the server.";

          setError(errorMessage);
          toast.error(errorMessage);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadNews();

    return () => {
      cancelled = true;
    };
  }, [selectedNews?.id, token, authHeaders]);

  // =====================================
  // MEDIA FILES
  // =====================================
  const mediaFiles = useMemo(() => {
    const files = parseMediaFiles(news?.media_files);

    const normalize = (items, type) =>
      (Array.isArray(items) ? items : []).map((file, index) => ({
        original: file,
        url: getFileUrl(file, type),
        name: getFileName(file, `${type} ${index + 1}`),
        type,
      }));

    return {
      images: normalize(files.images, "images"),
      video: normalize(files.video || files.videos, "video"),
      audio: normalize(files.audio, "audio"),
      documents: normalize(
        files.documents || files.document,
        "documents"
      ),
    };
  }, [news]);

  const currentFiles = mediaFiles[activeMedia] || [];
  const currentFile = currentFiles[selectedFile] || null;

  // =====================================
  // CLOSE DIALOG
  // =====================================
  const closeDialog = () => {
    setShowDialog("");
    setReason("");
  };

  // =====================================
  // UPDATE NEWS STATUS
  // =====================================
  const updateStatus = async (nextStatus, feedback = "") => {
    if (!news?.id) {
      toast.error("News ID is missing. Please reopen the news from All News.");
      return false;
    }

    if (!token) {
      toast.error("Authentication token not found. Please login again.");
      return false;
    }

    if (!Number.isInteger(editorId) || editorId <= 0) {
      toast.error("Editor ID not found. Please login again.");
      return false;
    }

    try {
      setSaving(true);
      setError("");

      const response = await fetch(`${API_URL}/${news.id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          status: nextStatus,
          editor_feedback: feedback,
          editorId: editorId,
        }),
      });

      const result = await getResponseData(response);

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          result.message || "Authentication failed. Please login again."
        );
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update news status.");
      }

      setStatus(nextStatus);

      setNews((previous) => ({
        ...previous,
        ...(result.news || {}),
        status: nextStatus,
        editor_feedback: feedback || null,
        updated_at: new Date().toISOString(),
      }));

      return true;
    } catch (err) {
      const errorMessage =
        err.message || "Server error. Please try again.";

      setError(errorMessage);
      toast.error(errorMessage);
      return false;
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // APPROVE NEWS
  // =====================================
  const handleApprove = async () => {
    const success = await updateStatus("Approved");

    if (success) {
      toast.success("News approved successfully.");
    }
  };

  // =====================================
  // PUBLISH NEWS
  // =====================================
  const handlePublish = async () => {
    if (status !== "Approved") {
      toast.warning("Approve the news before publishing it.");
      return;
    }

    const success = await updateStatus("Published");

    if (success) {
      toast.success("News published successfully.");
    }
  };

  // =====================================
  // REJECT / CORRECTION ACTION
  // =====================================
  const handleAction = async () => {
    if (!reason.trim()) {
      toast.warning(
        showDialog === "reject"
          ? "Please enter a rejection reason."
          : "Please enter correction remarks."
      );
      return;
    }

    const nextStatus =
      showDialog === "reject" ? "Rejected" : "Correction Required";

    const success = await updateStatus(nextStatus, reason.trim());

    if (success) {
      toast.success(
        nextStatus === "Rejected"
          ? "News rejected successfully."
          : "Correction request saved successfully."
      );

      closeDialog();
    }
  };

  // =====================================
  // CHANGE MEDIA TYPE
  // =====================================
  const changeMediaType = (type) => {
    setActiveMedia(type);
    setSelectedFile(0);
  };

  // =====================================
  // LOADING
  // =====================================
  if (loading) {
    return (
      <div className="ndr-page">
        <div className="ndr-card">
          <p>Loading news details from the database...</p>
        </div>
      </div>
    );
  }

  // =====================================
  // ERROR
  // =====================================
  if (error && !news) {
    return (
      <div className="ndr-page">
        <div className="ndr-card">
          <h2>Unable to Open News</h2>
          <p>{error}</p>

          <button
            type="button"
            className="ndr-back"
            onClick={() => navigate("/editor/all-news")}
          >
            ← Back to All News
          </button>
        </div>
      </div>
    );
  }

  // =====================================
  // NO NEWS
  // =====================================
  if (!news) {
    return (
      <div className="ndr-page">
        <div className="ndr-card">
          <h2>No News Selected</h2>
          <p>Please select a news item from All News to review it.</p>

          <button
            type="button"
            className="ndr-back"
            onClick={() => navigate("/editor/all-news")}
          >
            ← Back to All News
          </button>
        </div>
      </div>
    );
  }

  const reporterName = news.reporter_name || "Unknown Reporter";

  const reporterId =
    news.reporter_id != null
      ? `REP-${String(news.reporter_id).padStart(3, "0")}`
      : "—";

  const title = news.news_slug || news.title || "Untitled News";
  const submissionDate = formatDate(news.created_at);
  const updatedDate = formatDate(news.updated_at);

  const isFinal = ["Rejected", "Published"].includes(status);

  // =====================================
  // MAIN UI
  // =====================================
  return (
    <div className="ndr-page">
      <header className="ndr-header">
        <div className="ndr-banner">
          <div className="ndr-banner-icon" aria-hidden="true">
            ▤
          </div>

          <div className="ndr-banner-copy">
            <h1>News Details &amp; Review</h1>

            <p>
              Review submitted news, verify attachments and manage editorial
              decisions.
            </p>
          </div>

          <button
            type="button"
            className="ndr-back"
            onClick={() => navigate("/editor/all-news")}
          >
            ← Back to All News
          </button>
        </div>

        <div className="ndr-meta">
          <span className="ndr-meta-id">
            ▤ News ID: <b>{news.id}</b>
          </span>

          <span
            className={`ndr-status ${status
              .toLowerCase()
              .replaceAll(" ", "-")}`}
          >
            ◷ {status}
          </span>

          <span className="ndr-meta-date">
            ▦ Submission Date: <b>{submissionDate}</b>
          </span>
        </div>
      </header>

      <div className="ndr-layout">
        <main className="ndr-main">
          {/* REPORTER DETAILS */}
          <section className="ndr-card ndr-reporter">
            <div className="ndr-avatar">👤</div>

            <div className="ndr-reporter-info">
              <h3>
                {reporterName}
                <span className="ndr-badge">Reporter</span>
              </h3>

              <p>{reporterId}</p>
              <p>News ID: {news.id}</p>
            </div>

            <div className="ndr-date">
              <span>▦ Submitted On</span>
              <b>{submissionDate}</b>
            </div>

            <div className="ndr-date">
              <span>▦ Last Updated</span>
              <b>{updatedDate}</b>
            </div>
          </section>

          {/* NEWS INFORMATION */}
          <section className="ndr-card ndr-information">
            <div className="ndr-section-heading">
              <div>
                <span className="ndr-section-kicker">
                  SUBMISSION DETAILS
                </span>
                <h2>▤ News Information</h2>
              </div>

              <span className="ndr-id">ID: {news.id}</span>
            </div>

            <div className="ndr-news-row">
              <div className="ndr-slug">
                <label>News Slug / Title</label>
                <h3>{title}</h3>
              </div>

              <div className="ndr-formats">
                <label>News Format</label>

                <div className="ndr-format-list">
                  <button type="button" className="selected">
                    {news.news_format || news.format || "—"}
                  </button>
                </div>
              </div>
            </div>

            <div className="ndr-content">
              <h3>Full News Script</h3>

              <p style={{ whiteSpace: "pre-wrap" }}>
                {news.script || "No news script was provided."}
              </p>

              {news.location && (
                <p>
                  <strong>Location:</strong> {news.location}
                </p>
              )}

              {news.event_date && (
                <p>
                  <strong>Event Date:</strong> {formatDate(news.event_date)}
                </p>
              )}

              <p>
                <strong>Breaking News:</strong>{" "}
                {news.breaking_news ? "Yes" : "No"}
              </p>

              {news.editor_feedback && (
                <p>
                  <strong>Previous Editor Feedback:</strong>{" "}
                  {news.editor_feedback}
                </p>
              )}
            </div>

            {/* MEDIA ATTACHMENTS */}
            <div className="ndr-media">
              <div className="ndr-media-heading">
                <div>
                  <span className="ndr-section-kicker">ATTACHED FILES</span>
                  <h3>📎 Media Attachments</h3>
                </div>

                <span className="ndr-attachment-count">
                  {Object.values(mediaFiles).reduce(
                    (total, files) => total + files.length,
                    0
                  )}{" "}
                  Attachments
                </span>
              </div>

              <div className="ndr-preview-tabs">
                {[
                  ["images", "Images"],
                  ["video", "Video"],
                  ["audio", "Audio"],
                  ["documents", "Documents"],
                ].map(([type, label]) => (
                  <button
                    type="button"
                    key={type}
                    className={activeMedia === type ? "active" : ""}
                    onClick={() => changeMediaType(type)}
                  >
                    {label} ({mediaFiles[type].length})
                  </button>
                ))}
              </div>

              {currentFiles.length > 0 ? (
                <div className="ndr-media-layout">
                  <div className="ndr-media-list">
                    {currentFiles.map((file, index) => (
                      <button
                        type="button"
                        className={`ndr-media-item ${
                          selectedFile === index ? "active" : ""
                        }`}
                        key={`${file.name}-${index}`}
                        onClick={() => setSelectedFile(index)}
                        aria-pressed={selectedFile === index}
                      >
                        <span aria-hidden="true">
                          {activeMedia === "images"
                            ? "🖼"
                            : activeMedia === "video"
                              ? "🎬"
                              : activeMedia === "audio"
                                ? "🎧"
                                : "📄"}
                        </span>

                        <span>{file.name}</span>
                      </button>
                    ))}
                  </div>

                  <div className="ndr-preview">
                    <div className="ndr-preview-header">
                      <b>{currentFile?.name || "Attachment Preview"}</b>
                      <span>{activeMedia}</span>
                    </div>

                    {currentFile?.url ? (
                      <>
                        {activeMedia === "images" && (
                          <img
                            className="ndr-preview-image"
                            src={currentFile.url}
                            alt={currentFile.name}
                            onError={() =>
                              console.error(
                                "Image failed to load:",
                                currentFile.url
                              )
                            }
                          />
                        )}

                        {activeMedia === "video" && (
                          <video
                            className="ndr-preview-image"
                            src={currentFile.url}
                            controls
                            preload="metadata"
                          >
                            Your browser does not support video playback.
                          </video>
                        )}

                        {activeMedia === "audio" && (
                          <div className="ndr-video-message">
                            <p>{currentFile.name}</p>
                            <audio src={currentFile.url} controls>
                              Your browser does not support audio playback.
                            </audio>
                          </div>
                        )}

                        {activeMedia === "documents" && (
                          <div className="ndr-video-message">
                            <p>{currentFile.name}</p>

                            <a
                              href={currentFile.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open Document
                            </a>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="ndr-video-message">
                        <p>File URL is not available.</p>
                        <small>
                          Check the saved filename and media path in the
                          database.
                        </small>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="ndr-video-message">
                  <p>No {activeMedia} attachments submitted.</p>
                </div>
              )}
            </div>
          </section>
        </main>

        {/* RIGHT SIDEBAR */}
        <aside className="ndr-right">
          <section className="ndr-card ndr-lock">
            <div className="ndr-lock-heading">
              <span className="ndr-lock-icon">🔎</span>

              <div>
                <span className="ndr-section-kicker">REVIEW DETAILS</span>
                <h3>News Review</h3>
              </div>
            </div>

            <h4>{reporterName}</h4>
            <p>Submitted by reporter</p>
            <b className="ndr-lock-time">{status}</b>
          </section>

          {/* TIMELINE */}
          <section className="ndr-card ndr-timeline">
            <span className="ndr-section-kicker">ACTIVITY LOG</span>
            <h2>◷ Review Activity Timeline</h2>

            <div className="ndr-timeline-item">
              <span className="ndr-timeline-icon">▤</span>

              <div>
                <h4>News Submitted</h4>
                <p>{reporterName} submitted the news.</p>
                <small>{submissionDate}</small>
              </div>
            </div>

            <div className="ndr-timeline-item">
              <span className="ndr-timeline-icon">↻</span>

              <div>
                <h4>Current Status</h4>
                <p>Status: {status}</p>
                <small>Last updated: {updatedDate}</small>
              </div>
            </div>
          </section>

          {/* REVIEW ACTIONS */}
          <section className="ndr-card ndr-actions">
            <span className="ndr-section-kicker">EDITORIAL CONTROLS</span>
            <h2>🛡 Review Actions</h2>

            <button
              type="button"
              className="ndr-action approve"
              onClick={handleApprove}
              disabled={saving || isFinal || status === "Approved"}
            >
              <span>✓</span>
              {status === "Approved" ? "News Approved" : "Approve News"}
            </button>

            <button
              type="button"
              className="ndr-action reject"
              onClick={() => {
                setReason("");
                setShowDialog("reject");
              }}
              disabled={saving || isFinal}
            >
              <span>✕</span> Reject News
            </button>

            <button
              type="button"
              className="ndr-action correction"
              onClick={() => {
                setReason("");
                setShowDialog("correction");
              }}
              disabled={saving || isFinal}
            >
              <span>↻</span> Send for Correction
            </button>

            <button
              type="button"
              className="ndr-action output"
              onClick={handlePublish}
              disabled={saving || status !== "Approved"}
            >
              <span>↑</span> Publish News
              <small>Available after approval</small>
            </button>

            {saving && <p>Saving changes to database...</p>}

            {error && news && (
              <p role="alert" className="ndr-error">
                {error}
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* REJECT / CORRECTION DIALOG */}
      {showDialog && (
        <div
          className="ndr-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              closeDialog();
            }
          }}
        >
          <div
            className="ndr-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ndr-dialog-title"
          >
            <button
              type="button"
              className="ndr-modal-close"
              onClick={closeDialog}
              aria-label="Close dialog"
              disabled={saving}
            >
              ×
            </button>

            <div className="ndr-modal-icon">
              {showDialog === "reject" ? "✕" : "↻"}
            </div>

            <h2 id="ndr-dialog-title">
              {showDialog === "reject"
                ? "Reject News"
                : "Send for Correction"}
            </h2>

            <p>
              {showDialog === "reject"
                ? "Enter the reason for rejecting this news."
                : "Enter the corrections required in this news."}
            </p>

            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={
                showDialog === "reject"
                  ? "Enter rejection reason..."
                  : "Enter correction remarks..."
              }
              autoFocus
              disabled={saving}
            />

            <div className="ndr-modal-actions">
              <button
                type="button"
                onClick={closeDialog}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleAction}
                disabled={saving}
              >
                {saving ? "Saving..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NewsReview;
