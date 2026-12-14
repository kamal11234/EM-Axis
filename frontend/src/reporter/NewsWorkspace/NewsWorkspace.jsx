
import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./newsworkspace.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const emptyMedia = () => ({
  audio: [],
  video: [],
  documents: [],
  images: [],
});

function normalizeIncomingMedia(input) {
  const result = emptyMedia();

  if (!input) return result;

  let media = input;

  if (typeof media === "string") {
    try {
      media = JSON.parse(media);
    } catch {
      return result;
    }
  }

  if (Array.isArray(media)) {
    media.forEach((file) => {
      const category = String(
        file.category || file.type || "documents"
      ).toLowerCase();

      const type =
        category === "image" || category === "images"
          ? "images"
          : category === "video" || category === "videos"
            ? "video"
            : category === "audio" || category === "audios"
              ? "audio"
              : "documents";

      result[type].push(file);
    });

    return result;
  }

  const aliases = {
    audio: ["audio", "audios"],
    video: ["video", "videos"],
    images: ["images", "image"],
    documents: ["documents", "document", "files"],
  };

  Object.entries(aliases).forEach(([type, keys]) => {
    result[type] = keys.flatMap((key) =>
      Array.isArray(media[key]) ? media[key] : []
    );
  });

  return result;
}

function NewsWorkspace() {
  const location = useLocation();
  const navigate = useNavigate();

  const incomingState = location.state || {};
  const incoming = incomingState.newsDetails || {};

  const isViewMode =
    incomingState.openMediaOnView === true &&
    incomingState.editMode !== true;

  const previousPath =
    incomingState.previousPath || "/reporter/total-news";

  const initialMedia = normalizeIncomingMedia(
    incomingState.mediaFiles ||
    incoming.media_files ||
    incoming.mediaFiles ||
    incoming.attachments ||
    incoming.media ||
    {}
  );

  const toDateTimeLocal = (value) => {
    if (!value) return "";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    const offset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - offset)
      .toISOString()
      .slice(0, 16);
  };

  const restoreMedia = (files = []) =>
    files.map((file) => {
      if (typeof file === "string") {
        return {
          name: file,
          originalname: file,
          filename: "",
          url: "",
          isExisting: true,
        };
      }

      return {
        ...file,
        name:
          file.name ||
          file.originalname ||
          file.filename ||
          "Media file",
        isExisting: true,
      };
    });

  const [details, setDetails] = useState({
    newsId:
      incoming.newsId ||
      incoming.id ||
      incoming.news_id ||
      "Auto Generated",

    newsFormat:
      incoming.newsFormat ||
      incoming.news_format ||
      incoming.format ||
      "",

    newsSlug:
      incoming.newsSlug ||
      incoming.news_slug ||
      incoming.slug ||
      incoming.title ||
      "",

    location: incoming.location || "",

    eventDate: toDateTimeLocal(
      incoming.eventDate ||
      incoming.event_date ||
      incoming.dateTime ||
      incoming.created_at ||
      incoming.createdAt ||
      ""
    ),
  });

  const [script, setScript] = useState(
    incomingState.script ||
    incoming.script ||
    incoming.news_script ||
    incoming.content ||
    incoming.description ||
    ""
  );

  const [breakingNews, setBreakingNews] = useState(
    Boolean(
      incomingState.breakingNews ??
      incoming.breaking_news ??
      incoming.breakingNews
    )
  );

  const [mediaFiles, setMediaFiles] = useState(() => ({
    audio: restoreMedia(initialMedia.audio || []),
    video: restoreMedia(initialMedia.video || []),
    documents: restoreMedia(initialMedia.documents || []),
    images: restoreMedia(initialMedia.images || []),
  }));

  const [showMedia, setShowMedia] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previewMedia, setPreviewMedia] = useState(null);

  const [draftId, setDraftId] = useState(
    Number(incomingState.draftId) > 0
      ? Number(incomingState.draftId)
      : null
  );

  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const documentRef = useRef(null);
  const imageRef = useRef(null);

  const showValidationError = (text) => {
    setMessage(text);
    toast.warning(text);
  };

  const handleDetailChange = (event) => {
    const { name, value } = event.target;

    setDetails((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // SELECT MEDIA FILES - IMPORTANT UPLOAD FIX
  // =====================================================

  // SELECT MEDIA FILES
const handleMediaChange = (event, type) => {
  const selectedFiles = Array.from(event.target.files || []);

  if (selectedFiles.length === 0) return;

  const validFiles = selectedFiles.filter((file) => {
    if (type === "audio") {
  return (
    file.type.startsWith("audio/") ||
    /\.(mp3|wav|ogg|m4a|aac|flac|wma|aiff|opus)$/i.test(file.name)
  );
}

    if (type === "video") {
      return file.type.startsWith("video/");
    }

    if (type === "images") {
      return file.type.startsWith("image/");
    }

    if (type === "documents") {
      return /\.(pdf|doc|docx|txt|xls|xlsx)$/i.test(file.name);
    }

    return false;
  });

  if (validFiles.length !== selectedFiles.length) {
    toast.warning("Some selected files have an unsupported format.");
  }

  if (validFiles.length > 0) {
    setMediaFiles((previous) => ({
      ...previous,
      [type]: [...previous[type], ...validFiles],
    }));

    toast.success(`${validFiles.length} ${type} file(s) selected successfully.`);
  }

  // Same file ko dobara select karne ki permission
  event.target.value = "";
};

  const getFileName = (file) =>
    file?.name ||
    file?.originalname ||
    file?.filename ||
    "Media file";

  const getMediaUrl = (file, type) => {
    if (!file) return "";

    if (
      typeof File !== "undefined" &&
      file instanceof File
    ) {
      return URL.createObjectURL(file);
    }

    const rawUrl =
      file.url ||
      file.path ||
      file.fileUrl ||
      "";

    if (rawUrl) {
      if (
        rawUrl.startsWith("http://") ||
        rawUrl.startsWith("https://") ||
        rawUrl.startsWith("blob:") ||
        rawUrl.startsWith("data:")
      ) {
        return rawUrl;
      }

      return `${API_BASE}/${rawUrl.replace(/^\/+/, "")}`;
    }

    if (file.filename) {
      return `${API_BASE}/uploads/${type}/${encodeURIComponent(
        file.filename
      )}`;
    }

    return "";
  };

  const getMediaMimeType = (file, type) => {
    if (file?.type) return file.type;
    if (file?.mimeType) return file.mimeType;

    const name = getFileName(file).toLowerCase();

    if (type === "images") {
      if (name.endsWith(".png")) return "image/png";
      if (name.endsWith(".gif")) return "image/gif";
      if (name.endsWith(".webp")) return "image/webp";
      if (name.endsWith(".svg")) return "image/svg+xml";
      return "image/jpeg";
    }

    if (type === "video") {
      if (name.endsWith(".webm")) return "video/webm";
      if (name.endsWith(".mov")) return "video/quicktime";
      return "video/mp4";
    }

    if (type === "audio") {
      if (name.endsWith(".wav")) return "audio/wav";
      if (name.endsWith(".ogg")) return "audio/ogg";
      return "audio/mpeg";
    }

    if (name.endsWith(".pdf")) return "application/pdf";
    if (name.endsWith(".txt")) return "text/plain";

    return file?.mimeType || "";
  };

  const openMediaPreview = (file, type) => {
    const url = getMediaUrl(file, type);
    const mimeType = getMediaMimeType(file, type);

    if (!url) {
      toast.warning(
        "Preview is unavailable because this file has no stored file URL."
      );
      return;
    }

    setPreviewMedia({
      file,
      type,
      url,
      mimeType,
      name: getFileName(file),
    });
  };

  const closeMediaPreview = () => {
    setPreviewMedia(null);
  };

  useEffect(() => {
    if (!previewMedia) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        closeMediaPreview();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);

      if (previewMedia.url?.startsWith("blob:")) {
        URL.revokeObjectURL(previewMedia.url);
      }
    };
  }, [previewMedia]);

  
  const removeMediaFile = (type, index) => {
    const file = mediaFiles[type][index];

    setMediaFiles((previous) => ({
      ...previous,
      [type]: previous[type].filter(
        (_, fileIndex) => fileIndex !== index
      ),
    }));

    toast.info(
      `${getFileName(file)} removed from the workspace.`
    );
  };

  const allMedia = Object.entries(mediaFiles).flatMap(
    ([type, files]) =>
      files.map((file, index) => ({
        type,
        file,
        index,
      }))
  );

  const mediaIcon = (type) => {
    if (type === "audio") return "🎵";
    if (type === "video") return "🎥";
    if (type === "images") return "🖼️";
    return "📄";
  };

  const validateNews = () => {
    if (!details.newsFormat.trim()) {
      showValidationError("Please select a news format.");
      return false;
    }

    if (!details.newsSlug.trim()) {
      showValidationError("Please enter the news slug.");
      return false;
    }

    if (!details.location.trim()) {
      showValidationError("Please enter the reporting location.");
      return false;
    }

    if (!details.eventDate) {
      showValidationError("Please select the event date and time.");
      return false;
    }

    if (Number.isNaN(new Date(details.eventDate).getTime())) {
      showValidationError("Please enter a valid event date.");
      return false;
    }

    if (!script.trim()) {
      showValidationError("Please write the news script first.");
      return false;
    }

    return true;
  };

  const openPreview = () => {
    if (!validateNews()) return;

    setMessage("");
    setEditingDetails(false);
    setShowPreview(true);

    toast.info("News preview is ready.");
  };

  const getReporter = () => {
    const storedUser = sessionStorage.getItem("emAxisUser");

    if (!storedUser) {
      throw new Error(
        "Your session has expired. Please log in again."
      );
    }

    let parsedUser;

    try {
      parsedUser = JSON.parse(storedUser);
    } catch {
      throw new Error(
        "Invalid login session. Please log in again."
      );
    }

    const user = parsedUser?.user || parsedUser;
    const reporterId = Number(user?.id);

    const userRole = String(user?.role || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");

    if (!Number.isInteger(reporterId) || reporterId < 1) {
      throw new Error(
        "Reporter ID is missing. Please log in again."
      );
    }

    if (userRole !== "reporter") {
      throw new Error(
        "Only a reporter account can perform this action."
      );
    }

    return { reporterId };
  };

  // =====================================================
  // MEDIA METADATA
  // =====================================================

  const getMediaMetadata = () =>
    Object.fromEntries(
      Object.entries(mediaFiles).map(([type, files]) => [
        type,
        files.map((file) => {
          if (
            typeof File !== "undefined" &&
            file instanceof File
          ) {
            return {
              name: file.name,
              originalname: file.name,
              mimeType: file.type,
              size: file.size,
            };
          }

          return {
            ...file,
            name:
              file.name ||
              file.originalname ||
              file.filename ||
              "Media file",
          };
        }),
      ])
    );

  const getPayload = (reporterId) => ({
    reporterId,
    newsFormat: details.newsFormat.trim(),
    newsSlug: details.newsSlug.trim(),
    location: details.location.trim(),
    eventDate: details.eventDate
      ? new Date(details.eventDate).toISOString()
      : null,
    script: script.trim(),
    breakingNews,
    mediaFiles: getMediaMetadata(),
  });

  // =====================================================
  // MULTIPART FORM DATA FOR NEWS SUBMISSION
  // =====================================================

  const getSubmissionFormData = (reporterId) => {
    const formData = new FormData();

    formData.append("reporterId", String(reporterId));
    formData.append("newsFormat", details.newsFormat.trim());
    formData.append("newsSlug", details.newsSlug.trim());
    formData.append("location", details.location.trim());

    formData.append(
      "eventDate",
      new Date(details.eventDate).toISOString()
    );

    formData.append("script", script.trim());
    formData.append("breakingNews", String(breakingNews));

    formData.append(
      "mediaFiles",
      JSON.stringify(getMediaMetadata())
    );

    Object.entries(mediaFiles).forEach(([type, files]) => {
      (files || []).forEach((file) => {
        if (
          typeof File !== "undefined" &&
          file instanceof File
        ) {
          formData.append(type, file, file.name);
        }
      });
    });

    return formData;
  };

  // =====================================================
  // SAVE OR UPDATE DRAFT
  // =====================================================

  const saveDraft = async () => {
    if (submitting) return;

    if (!script.trim()) {
      showValidationError(
        "Please write the news script before saving."
      );
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const { reporterId } = getReporter();
      const payload = getPayload(reporterId);

      const isUpdating =
        Number.isInteger(draftId) && draftId > 0;

      const formData = new FormData();

      Object.entries(payload).forEach(([key, value]) => {
        if (key === "mediaFiles") {
          formData.append(
            "mediaFiles",
            JSON.stringify(value || {})
          );
        } else {
          formData.append(
            key,
            value === null || value === undefined
              ? ""
              : String(value)
          );
        }
      });

      Object.entries(mediaFiles).forEach(([type, files]) => {
        (files || []).forEach((file) => {
          if (
            typeof File !== "undefined" &&
            file instanceof File
          ) {
            formData.append(type, file, file.name);
          }
        });
      });

      const response = await fetch(
        isUpdating
          ? `${API_BASE}/api/news/drafts/${draftId}`
          : `${API_BASE}/api/news/drafts`,
        {
          method: isUpdating ? "PATCH" : "POST",
          body: formData,
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save draft."
        );
      }

      const savedId = Number(
        result.draft?.id || result.id || draftId
      );

      if (Number.isInteger(savedId) && savedId > 0) {
        setDraftId(savedId);
      }

      toast.success(
        isUpdating
          ? "Draft updated successfully!"
          : "News draft saved successfully!"
      );

      navigate("/reporter/draft", {
        replace: true,
        state: {
          refresh: true,
          savedDraftId: savedId || null,
        },
      });
    } catch (error) {
      console.error("DRAFT SAVE ERROR:", error);

      const errorMessage =
        error instanceof TypeError
          ? "Cannot connect to the backend. Check that the server is running."
          : error.message || "Unable to save draft. Please try again.";

      setMessage(errorMessage);
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // =====================================================
  // SEND NEWS TO EDITOR
  // =====================================================

  const sendToEditor = async () => {
    if (submitting) return;
    if (!validateNews()) return;

    setSubmitting(true);
    setMessage("");

    try {
      const { reporterId } = getReporter();
      const formData = getSubmissionFormData(reporterId);

      // Debug: check actual files before upload
      console.log(
        "FILES BEING SENT:",
        Object.fromEntries(
          ["audio", "video", "images", "documents"].map(
            (type) => [
              type,
              formData.getAll(type).map((file) => ({
                name: file.name,
                size: file.size,
                type: file.type,
              })),
            ]
          )
        )
      );

      const response = await fetch(`${API_BASE}/api/news`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to submit news."
        );
      }

      if (Number.isInteger(draftId) && draftId > 0) {
        try {
          const deleteResponse = await fetch(
            `${API_BASE}/api/news/drafts/${draftId}?reporterId=${reporterId}`,
            {
              method: "DELETE",
            }
          );

          const deleteResult = await deleteResponse
            .json()
            .catch(() => ({}));

          if (
            !deleteResponse.ok ||
            deleteResult.success === false
          ) {
            toast.warning(
              "News was submitted, but the saved draft could not be deleted."
            );
          }
        } catch (deleteError) {
          console.warn(
            "Draft deletion failed:",
            deleteError
          );

          toast.warning(
            "News was submitted, but the saved draft could not be deleted."
          );
        }
      }

      toast.success("News submitted successfully!");

      navigate("/reporter/total-news", {
        state: {
          refresh: true,
          submittedNews: result.news,
        },
      });
    } catch (error) {
      console.error("NEWS SUBMISSION ERROR:", error);

      const errorMessage =
        error instanceof TypeError
          ? "Cannot connect to the backend. Check that the server is running."
          : error.message || "Unable to submit news.";

      setMessage(errorMessage);
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";

    const parsedDate = new Date(value);

    if (Number.isNaN(parsedDate.getTime())) return value;

    return parsedDate.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // =====================================================
  // MEDIA PREVIEW MODAL
  // =====================================================

  const renderMediaModal = () => {
    if (!previewMedia) return null;

    const { type, url, mimeType, name } = previewMedia;

    const isPdf =
      mimeType === "application/pdf" ||
      (name || "").toLowerCase().endsWith(".pdf");

    return (
      <div
        className="media-preview-overlay"
        onClick={closeMediaPreview}
        role="presentation"
      >
        <section
          className="media-preview-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${name}`}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="media-preview-header">
            <div className="media-preview-title">
              <span>{mediaIcon(type)}</span>

              <div>
                <h3>{name}</h3>
                <p>Media Preview</p>
              </div>
            </div>

            <button
              type="button"
              className="media-preview-close"
              onClick={closeMediaPreview}
              aria-label="Close preview"
            >
              ×
            </button>
          </div>

          <div className="media-preview-content">
            {type === "images" && (
              <img
                className="media-preview-image"
                src={url}
                alt={name}
              />
            )}

            {type === "video" && (
              <video
                className="media-preview-video"
                src={url}
                controls
                playsInline
              >
                Your browser does not support video playback.
              </video>
            )}

            {type === "audio" && (
              <div className="media-preview-audio">
                <div className="audio-preview-icon">🎵</div>
                <h3>{name}</h3>
                <audio src={url} controls>
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}

            {type === "documents" && isPdf && (
              <iframe
                className="media-preview-pdf"
                src={url}
                title={name}
              />
            )}

            {type === "documents" && !isPdf && (
              <div className="media-preview-document">
                <div className="document-preview-icon">📄</div>
                <h3>{name}</h3>

                <p>
                  This document format cannot be displayed directly
                  in the preview window.
                </p>

                <div className="document-preview-actions">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open File
                  </a>

                  <a href={url} download={name}>
                    Download File
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="media-preview-footer">
            <span>{name}</span>

            <a href={url} download={name}>
              Download
            </a>
          </div>
        </section>
      </div>
    );
  };

  // =====================================================
  // READ ONLY NEWS VIEW
  // =====================================================

  if (isViewMode) {
    return (
      <main className="news-workspace-page">
        <header className="workspace-page-header">
          <span className="workspace-badge">REPORTER PANEL</span>
          <h1>News Details</h1>
          <p>
            View your submitted news and uploaded media files.
          </p>
        </header>

        <section className="workspace-card">
          <div className="section-heading">
            <div className="section-icon">📰</div>

            <div>
              <h2>{details.newsSlug || "News Details"}</h2>
              <p>
                Complete news information and attachments.
              </p>
            </div>
          </div>

          <div className="preview-details">
            <div>
              <span>NEWS ID</span>
              <strong>{details.newsId || "—"}</strong>
            </div>

            <div>
              <span>NEWS FORMAT</span>
              <strong>{details.newsFormat || "—"}</strong>
            </div>

            <div>
              <span>NEWS SLUG</span>
              <strong>{details.newsSlug || "—"}</strong>
            </div>

            <div>
              <span>REPORTING LOCATION</span>
              <strong>{details.location || "—"}</strong>
            </div>

            <div>
              <span>EVENT DATE & TIME</span>
              <strong>{formatDate(details.eventDate)}</strong>
            </div>

            <div>
              <span>BREAKING NEWS</span>
              <strong>{breakingNews ? "Yes" : "No"}</strong>
            </div>
          </div>

          <div className="preview-block">
            <label>NEWS SCRIPT</label>

            <div className="preview-script">
              {script || "No news script available."}
            </div>
          </div>

          <div className="preview-block">
            <label>
              UPLOADED MEDIA ({allMedia.length})
            </label>

            {allMedia.length === 0 ? (
              <div className="no-media">
                No media files uploaded for this news.
              </div>
            ) : (
              <div className="preview-media">
                {allMedia.map(({ type, file, index }) => (
                  <button
                    type="button"
                    className="preview-media-item preview-media-clickable"
                    key={`${type}-${getFileName(file)}-${index}`}
                    onClick={() => openMediaPreview(file, type)}
                    title={`Preview ${getFileName(file)}`}
                  >
                    <span>
                      {mediaIcon(type)} {getFileName(file)}
                    </span>

                    <span className="media-view-label">
                      View
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="preview-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => navigate(previousPath)}
            >
              ← Back to Total News
            </button>
          </div>
        </section>

        {renderMediaModal()}
      </main>
    );
  }

  // =====================================================
  // NEWS PREVIEW
  // =====================================================

  if (showPreview) {
    return (
      <main className="news-workspace-page">
        <header className="workspace-page-header">
          <h1>News Preview</h1>
          <p>Review your news before submission.</p>
        </header>

        <section className="preview-card">
          <div className="section-heading">
            <div className="section-icon">📰</div>

            <div>
              <h2>News Details</h2>
              <p>Review or edit the information below.</p>
            </div>
          </div>

          <div className="preview-details">
            <div>
              <span>NEWS ID</span>
              <strong>{details.newsId || "Auto Generated"}</strong>
            </div>

            <div>
              <span>NEWS FORMAT</span>
              <strong>{details.newsFormat || "—"}</strong>
            </div>

            <div>
              <span>NEWS SLUG</span>
              <strong>{details.newsSlug || "—"}</strong>
            </div>

            <div>
              <span>REPORTING LOCATION</span>
              <strong>{details.location || "—"}</strong>
            </div>

            <div>
              <span>EVENT DATE &amp; TIME</span>
              <strong>{formatDate(details.eventDate)}</strong>
            </div>
          </div>

          <div className="details-edit-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                setEditingDetails((previous) => !previous)
              }
            >
              {editingDetails ? "Cancel Edit" : "Edit News Details"}
            </button>
          </div>

          {editingDetails && (
            <div className="details-edit-box">
              <div className="details-edit-grid">
                <div className="detail-edit-field">
                  <label htmlFor="preview-news-id">News ID</label>
                  <input
                    id="preview-news-id"
                    value={details.newsId}
                    readOnly
                  />
                </div>

                <div className="detail-edit-field">
                  <label htmlFor="preview-format">News Format</label>
                  <select
                    id="preview-format"
                    name="newsFormat"
                    value={details.newsFormat}
                    onChange={handleDetailChange}
                  >
                    <option value="">Select Format</option>
                    <option value="AV">AV</option>
                    <option value="AVB">AVB</option>
                    <option value="TikTak">TikTak</option>
                    <option value="WKT">WKT</option>
                    <option value="PKG">PKG</option>
                    <option value="One-to-One">One-to-One</option>
                  </select>
                </div>

                <div className="detail-edit-field">
                  <label htmlFor="preview-slug">News Slug</label>
                  <input
                    id="preview-slug"
                    name="newsSlug"
                    value={details.newsSlug}
                    onChange={handleDetailChange}
                    placeholder="Enter news slug"
                  />
                </div>

                <div className="detail-edit-field">
                  <label htmlFor="preview-location">
                    Reporting Location
                  </label>
                  <input
                    id="preview-location"
                    name="location"
                    value={details.location}
                    onChange={handleDetailChange}
                    placeholder="Enter location"
                  />
                </div>

                <div className="detail-edit-field">
                  <label htmlFor="preview-event-date">
                    Event Date &amp; Time
                  </label>
                  <input
                    id="preview-event-date"
                    type="datetime-local"
                    name="eventDate"
                    value={details.eventDate}
                    onChange={handleDetailChange}
                  />
                </div>
              </div>

              <div className="details-edit-actions">
                <button
                  type="button"
                  className="preview-button"
                  onClick={() => {
                    setEditingDetails(false);
                    setMessage("");
                    toast.success(
                      "News details updated in the preview."
                    );
                  }}
                >
                  Save Details
                </button>
              </div>
            </div>
          )}

          <div className="preview-block">
            <label>NEWS SCRIPT</label>
            <div className="preview-script">{script}</div>
          </div>

          <div className="preview-block">
            <label>MEDIA FILES ({allMedia.length})</label>

            {allMedia.length === 0 ? (
              <div className="no-media">
                No media files added.
              </div>
            ) : (
              <div className="preview-media">
                {allMedia.map(({ type, file, index }) => (
                  <button
                    type="button"
                    className="preview-media-item preview-media-clickable"
                    key={`${type}-${getFileName(file)}-${index}`}
                    onClick={() => openMediaPreview(file, type)}
                  >
                    <span>
                      {mediaIcon(type)} {getFileName(file)}
                    </span>

                    <span className="media-view-label">
                      View
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className={`preview-breaking ${
              breakingNews ? "active" : ""
            }`}
          >
            <span className="breaking-dot" />
            Breaking News: {breakingNews ? "Yes" : "No"}
          </div>

          <div className="preview-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setShowPreview(false);
                setEditingDetails(false);
                setMessage("");
              }}
            >
              Back to News
            </button>

            <button
              type="button"
              className="draft-button"
              onClick={saveDraft}
              disabled={submitting}
            >
              {submitting ? "Saving..." : "Save as Draft"}
            </button>

            <button
              type="button"
              className="editor-button"
              onClick={sendToEditor}
              disabled={submitting}
            >
              {submitting ? "Submitting..." : "Send to Editor →"}
            </button>
          </div>

          {message && (
            <div className="workspace-message" role="status">
              {message}
            </div>
          )}
        </section>

        {renderMediaModal()}
      </main>
    );
  }

  // =====================================================
  // NEWS WORKSPACE
  // =====================================================

  return (
    <main className="news-workspace-page">
      <header className="workspace-page-header">
        <span className="workspace-badge">REPORTER PANEL</span>
        <h1>News Workspace</h1>
        <p>Write and prepare your news.</p>
      </header>

      <section className="workspace-card">
        <div className="workspace-section">
          <div className="section-heading">
            <div className="section-icon">📝</div>

            <div>
              <h2>News Script</h2>
              <p>Write the complete news script.</p>
            </div>
          </div>

          <textarea
            className="script-editor"
            value={script}
            onChange={(event) => {
              setScript(event.target.value);
              setMessage("");
            }}
            placeholder="Write your complete news script here..."
          />

          <div className="character-count">
            {script.length} characters
          </div>
        </div>

       <input
  ref={audioRef}
  type="file"
  accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.wma,.aiff,.opus"
  multiple
  hidden
  onChange={(event) => handleMediaChange(event, "audio")}
/>

        <input
          ref={videoRef}
          type="file"
          accept="video/*"
          multiple
          hidden
          onChange={(event) =>
            handleMediaChange(event, "video")
          }
        />

        <input
          ref={documentRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.xls,.xlsx"
          multiple
          hidden
          onChange={(event) =>
            handleMediaChange(event, "documents")
          }
        />

        <input
          ref={imageRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(event) =>
            handleMediaChange(event, "images")
          }
        />

        <div className="workspace-tools-row">
          <div className="media-action-wrapper">
            <button
              type="button"
              className="media-action-button"
              aria-expanded={showMedia}
              onClick={() =>
                setShowMedia((previous) => !previous)
              }
            >
              <span className="media-action-icon">📎</span>
              Media File

              <span className="media-arrow">
                {showMedia ? "▲" : "▼"}
              </span>
            </button>

            {showMedia && (
              <div className="media-popup">
               
                <button
                  type="button"
                  onClick={() => audioRef.current?.click()}
                >
                  🎵 Audio
                </button>

                <button
                  type="button"
                  onClick={() => videoRef.current?.click()}
                >
                  🎥 Video
                </button>

                <button
                  type="button"
                  onClick={() => documentRef.current?.click()}
                >
                  📄 Documents
                </button>

                <button
                  type="button"
                  onClick={() => imageRef.current?.click()}
                >
                  🖼️ Images
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`breaking-button ${
              breakingNews ? "active" : ""
            }`}
            aria-pressed={breakingNews}
            onClick={() => {
              const nextValue = !breakingNews;

              setBreakingNews(nextValue);

              toast.info(
                nextValue
                  ? "Breaking News enabled."
                  : "Breaking News disabled."
              );
            }}
          >
            <span className="breaking-dot" />
            {breakingNews
              ? "Breaking News: ON"
              : "Breaking News"}
          </button>
        </div>

        {allMedia.length > 0 && (
          <div className="uploaded-files">
            {allMedia.map(({ type, file, index }) => (
              <div
                className="uploaded-file"
                key={`${type}-${getFileName(file)}-${index}`}
              >
                <button
                  type="button"
                  className="uploaded-file-preview"
                  onClick={() =>
                    openMediaPreview(file, type)
                  }
                  title="Click to preview"
                >
                  <span className="uploaded-file-icon">
                    {mediaIcon(type)}
                  </span>

                  <span className="uploaded-file-name">
                    {getFileName(file)}
                  </span>

                  <span className="uploaded-file-view">
                    View
                  </span>
                </button>

                <button
                  type="button"
                  className="uploaded-file-remove"
                  aria-label={`Remove ${getFileName(file)}`}
                  onClick={() => removeMediaFile(type, index)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="workspace-actions">
          <button
            type="button"
            className="preview-button"
            onClick={openPreview}
          >
            Preview →
          </button>

          <button
            type="button"
            className="draft-button"
            onClick={saveDraft}
            disabled={submitting}
          >
            {submitting ? "Saving..." : "Save as Draft"}
          </button>

          <button
            type="button"
            className="editor-button"
            onClick={sendToEditor}
            disabled={submitting}
          >
            {submitting ? "Submitting..." : "Send to Editor →"}
          </button>
        </div>

        {message && (
          <div className="workspace-message" role="status">
            {message}
          </div>
        )}
      </section>

      {renderMediaModal()}
    </main>
  );
}

export default NewsWorkspace;
