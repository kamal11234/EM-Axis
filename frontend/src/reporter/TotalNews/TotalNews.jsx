
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useLocation,
  useNavigate,
} from "react-router-dom";
import { toast } from "react-toastify";
import "./totalNews.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const formats = [
  "All",
  "AV",
  "AVB",
  "PKG",
  "WKT",
  "WKT Tiktak",
  "TikTak",
  "One-to-One",
  "One to One",
];

const statuses = [
  "All",
  "Published",
  "Approved",
  "Pending",
  "Correction Required",
  "Rejected",
];

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateForInput(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeFormat(value) {
  if (!value) return "—";

  const normalized = String(value).trim().toLowerCase();

  if (
    normalized === "one-to-one" ||
    normalized === "one to one"
  ) {
    return "One to One";
  }

  if (normalized === "wkt tiktak") {
    return "WKT Tiktak";
  }

  return value;
}

function normalizeStatus(value) {
  const normalized = String(value || "Pending")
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

  return statusMap[normalized] || "Pending";
}

function resolveMediaUrl(value) {
  if (!value || typeof value !== "string") return "";

  const url = value.trim();

  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("blob:") ||
    url.startsWith("data:")
  ) {
    return url;
  }

  return `${API_BASE}/${url.replace(/^\/+/, "")}`;
}

function getNewsMedia(item) {
  let media =
    item.media_files ??
    item.mediaFiles ??
    item.attachments ??
    item.media ??
    {};

  if (typeof media === "string") {
    try {
      media = JSON.parse(media);
    } catch {
      return [];
    }
  }

  if (!media || typeof media !== "object") return [];

  if (Array.isArray(media)) {
    media = { images: media };
  }

  const categories = [
    {
      keys: ["images", "image"],
      category: "images",
      label: "Image",
    },
    {
      keys: ["video", "videos"],
      category: "video",
      label: "Video",
    },
    {
      keys: ["audio", "audios"],
      category: "audio",
      label: "Audio",
    },
    {
      keys: ["documents", "document", "files"],
      category: "documents",
      label: "Document",
    },
  ];

  return categories.flatMap(({ keys, category, label }) => {
    const files = keys.flatMap((key) => {
      return Array.isArray(media[key]) ? media[key] : [];
    });

    return files.map((file, index) => {
      const entry =
        typeof file === "string"
          ? { name: file, url: file }
          : file || {};

      const url = resolveMediaUrl(
        entry.url ||
          entry.path ||
          entry.fileUrl ||
          entry.file_url ||
          entry.filename ||
          ""
      );

      return {
        id: `${category}-${index}`,
        category,
        label,
        name:
          entry.name ||
          entry.originalname ||
          entry.originalName ||
          entry.filename ||
          `${label} ${index + 1}`,
        url,
        mimeType:
          entry.mimeType ||
          entry.mimetype ||
          entry.mime_type ||
          "",
      };
    }).filter((file) => file.url);
  });
}

function getThumbnail(item, media) {
  // First uploaded image gets priority.
  const firstUploadedImage = media.find(
    (file) => file.category === "images"
  );

  if (firstUploadedImage?.url) {
    return firstUploadedImage.url;
  }

  const image =
    item.thumbnail ||
    item.thumbnail_url ||
    item.thumbnailUrl ||
    item.news_image ||
    item.newsImage ||
    item.image_url ||
    item.imageUrl ||
    item.image ||
    item.cover_image ||
    item.coverImage ||
    "";

  return resolveMediaUrl(image);
}

function mapNewsRecord(item) {
  const createdAt =
    item.created_at || item.createdAt || null;

  const media = getNewsMedia(item);

  return {
    id: String(item.id ?? item.news_id ?? item.newsId ?? ""),
    databaseId: item.id ?? item.news_id ?? item.newsId ?? "",

    title:
      item.news_slug ||
      item.title ||
      item.news_title ||
      item.newsTitle ||
      "Untitled News",

    thumbnail: getThumbnail(item, media),
    media,

    format: normalizeFormat(
      item.news_format ||
        item.newsFormat ||
        item.format
    ),

    date: formatDateForInput(createdAt),
    displayDate: formatDate(createdAt),
    time: formatTime(createdAt),

    eventDate:
      item.event_date ||
      item.eventDate ||
      createdAt,

    location: item.location || "—",

    status: normalizeStatus(
      item.status ??
        item.news_status ??
        item.newsStatus
    ),

    script:
      item.script ||
      item.news_script ||
      item.content ||
      item.description ||
      "",

    breakingNews: Boolean(
      item.breaking_news ?? item.breakingNews
    ),

    editorFeedback:
      item.editor_feedback ||
      item.editorFeedback ||
      "",

    raw: item,
  };
}

function TotalNews() {
  const location = useLocation();
  const navigate = useNavigate();

  const menuRef = useRef(null);

  const [news, setNews] = useState([]);
  const [search, setSearch] = useState("");
  const [format, setFormat] = useState("All");
  const [status, setStatus] = useState("All");
  const [selectedDate, setSelectedDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [openActionId, setOpenActionId] = useState(null);

  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
  });

  const [previewMedia, setPreviewMedia] = useState(null);

  // FETCH REPORTER NEWS
  const fetchNews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const storedUser = sessionStorage.getItem("emAxisUser");

      if (!storedUser) {
        throw new Error(
          "Login session not found. Please log in again."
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

      const rawReporterId =
        user?.id ?? user?.user_id ?? user?.userId;

      const reporterId = Number(rawReporterId);

      const role = String(user?.role || "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");

      if (
        rawReporterId == null ||
        rawReporterId === "" ||
        !Number.isInteger(reporterId) ||
        reporterId < 1
      ) {
        throw new Error(
          "Reporter ID is missing. Please log in again."
        );
      }

      if (role !== "reporter") {
        throw new Error(
          "Please log in with a reporter account."
        );
      }

      const token = sessionStorage.getItem("token");

      const response = await fetch(
        `${API_BASE}/api/news/reporter/${encodeURIComponent(
          reporterId
        )}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            ...(token
              ? { Authorization: `Bearer ${token}` }
              : {}),
          },
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result?.success === false) {
        throw new Error(
          result.message ||
            result.error ||
            "Unable to fetch your news records."
        );
      }

      const records = Array.isArray(result.news)
        ? result.news
        : Array.isArray(result.data?.news)
          ? result.data.news
          : Array.isArray(result.data)
            ? result.data
            : [];

      setNews(records.map(mapNewsRecord));
    } catch (err) {
      console.error("TOTAL NEWS FETCH ERROR:", err);

      const errorMessage =
        err instanceof TypeError
          ? "Cannot connect to the backend. Check that the server is running."
          : err.message || "Unable to load news records.";

      setError(errorMessage);
      setNews([]);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
  }, [fetchNews, location.key, location.state?.refresh]);

  // MEDIA PREVIEW
  const openMediaPreview = (file) => {
    if (!file?.url) {
      toast.error("Media file URL is not available.");
      return;
    }

    setPreviewMedia(file);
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
    };
  }, [previewMedia]);

  // CLOSE DROPDOWN
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setOpenActionId(null);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpenActionId(null);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  // VIEW NEWS
  const handleViewNews = (item) => {
    if (
      !item ||
      item.databaseId == null ||
      item.databaseId === ""
    ) {
      toast.error("News ID not found. Unable to open this news.");
      return;
    }

    navigate("/reporter/my-news", {
      state: {
        newsId: item.databaseId,
        isDraft: item.status === "Draft",
        editMode: false,

        // Complete original record
        newsDetails: {
          ...item.raw,

          // Ensure media data is passed to the next page.
          media_files:
            item.raw?.media_files ||
            item.raw?.mediaFiles ||
            item.media,
        },

        // Normalized attachments for easy rendering.
        mediaFiles: item.media,

        openMediaOnView: true,

        previousPath: `${location.pathname}${location.search}`,
      },
    });
  };

  // EDIT NEWS
  const handleEditNews = (item) => {
    if (
      !item ||
      item.databaseId == null ||
      item.databaseId === ""
    ) {
      toast.error("News ID not found. Unable to edit this news.");
      return;
    }

    if (
      item.status !== "Draft" &&
      item.status !== "Correction Required"
    ) {
      toast.error("This news cannot be edited.");
      return;
    }

    navigate("/reporter/my-news", {
      state: {
        newsId: item.databaseId,
        isDraft: item.status === "Draft",
        editMode: true,
        newsDetails: item.raw,
        mediaFiles: item.media,
        previousPath: `${location.pathname}${location.search}`,
      },
    });
  };

  // THREE DOT MENU
  const handleActionClick = (event, item) => {
    if (openActionId === item.id) {
      setOpenActionId(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    const menuWidth = 150;
    const menuHeight =
      item.status === "Draft" ||
      item.status === "Correction Required"
        ? 100
        : 52;

    const left = Math.max(
      8,
      Math.min(
        rect.right - menuWidth,
        window.innerWidth - menuWidth - 8
      )
    );

    let top = rect.bottom + 6;

    if (top + menuHeight > window.innerHeight - 8) {
      top = rect.top - menuHeight - 6;
    }

    setMenuPosition({ top, left });
    setOpenActionId(item.id);
  };

  // FILTER NEWS
  const filteredNews = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return news.filter((item) => {
      const searchMatch =
        !searchText ||
        item.title.toLowerCase().includes(searchText) ||
        item.id.toLowerCase().includes(searchText) ||
        String(item.location).toLowerCase().includes(searchText);

      const formatMatch =
        format === "All" || item.format === format;

      const statusMatch =
        status === "All" || item.status === status;

      const dateMatch =
        !selectedDate || item.date === selectedDate;

      return (
        searchMatch &&
        formatMatch &&
        statusMatch &&
        dateMatch
      );
    });
  }, [news, search, format, status, selectedDate]);

  // SUMMARY COUNTS
  const counts = useMemo(
    () => ({
      total: news.length,

      published: news.filter(
        (item) => item.status === "Published"
      ).length,

      approved: news.filter(
        (item) => item.status === "Approved"
      ).length,

      pending: news.filter(
        (item) => item.status === "Pending"
      ).length,

      rejected: news.filter(
        (item) => item.status === "Rejected"
      ).length,
    }),
    [news]
  );

  // RESET FILTERS
  const resetFilters = () => {
    setSearch("");
    setFormat("All");
    setStatus("All");
    setSelectedDate("");
    toast.info("Filters have been reset.");
  };

  const selectedNews = news.find(
    (item) => item.id === openActionId
  );

  const canEditSelected =
    selectedNews &&
    (
      selectedNews.status === "Draft" ||
      selectedNews.status === "Correction Required"
    );

  return (
    <div className="total-news-page">
      <main className="total-news-main">

        {/* PAGE HEADER */}
        <section className="total-news-heading">
          <div className="total-heading-left">
            <div className="total-heading-icon">📰</div>

            <div>
              <h1>Total News</h1>
              <p>
                Manage and track all your submitted news stories.
              </p>
            </div>
          </div>

          <div className="total-heading-count">
            <span>Total Records</span>
            <strong>{counts.total}</strong>
          </div>
        </section>

        {/* SUMMARY CARDS */}
        <section className="total-summary-grid">
          <div className="total-summary-card summary-blue">
            <span className="summary-icon">📰</span>
            <div className="summary-details">
              <span className="summary-caption">All Records</span>
              <strong className="summary-number">{counts.total}</strong>
              <span className="summary-description">Total news stories</span>
            </div>
          </div>

          <div className="total-summary-card summary-purple">
            <span className="summary-icon">✓</span>
            <div className="summary-details">
              <span className="summary-caption">Published</span>
              <strong className="summary-number">{counts.published}</strong>
              <span className="summary-description">Published stories</span>
            </div>
          </div>

          <div className="total-summary-card summary-green">
            <span className="summary-icon">✓</span>
            <div className="summary-details">
              <span className="summary-caption">Approved</span>
              <strong className="summary-number">{counts.approved}</strong>
              <span className="summary-description">Approved stories</span>
            </div>
          </div>

          <div className="total-summary-card summary-yellow">
            <span className="summary-icon">◷</span>
            <div className="summary-details">
              <span className="summary-caption">Pending</span>
              <strong className="summary-number">{counts.pending}</strong>
              <span className="summary-description">Awaiting review</span>
            </div>
          </div>

          <div className="total-summary-card summary-red">
            <span className="summary-icon">!</span>
            <div className="summary-details">
              <span className="summary-caption">Rejected</span>
              <strong className="summary-number">{counts.rejected}</strong>
              <span className="summary-description">Rejected stories</span>
            </div>
          </div>
        </section>

        {/* FILTER PANEL */}
        <section className="total-filter-panel">
          <div className="total-filter-heading">
            <div>
              <h2>News Records</h2>
              <p>Search, filter and manage your news.</p>
            </div>

            <button
              type="button"
              className="total-reset-button"
              onClick={resetFilters}
            >
              ↺ Reset Filters
            </button>
          </div>

          <div className="total-filter-grid">
            <label className="total-filter-field total-search-field">
              <span>Search News</span>

              <div className="total-search-box">
                <span className="total-search-icon">⌕</span>

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search headline, ID or location..."
                />
              </div>
            </label>

            <label className="total-filter-field">
              <span>News Format</span>

              <select
                value={format}
                onChange={(event) => setFormat(event.target.value)}
              >
                {formats.map((item) => (
                  <option key={item} value={item}>
                    {item === "All" ? "All Formats" : item}
                  </option>
                ))}
              </select>
            </label>

            <label className="total-filter-field">
              <span>News Status</span>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {item === "All" ? "All Statuses" : item}
                  </option>
                ))}
              </select>
            </label>

            <label className="total-filter-field">
              <span>Created Date</span>

              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
              />
            </label>
          </div>

          <div className="total-filter-footer">
            <span>
              Showing <strong>{filteredNews.length}</strong> of{" "}
              <strong>{news.length}</strong> news records
            </span>

            {(search ||
              format !== "All" ||
              status !== "All" ||
              selectedDate) && (
              <span className="total-filter-active">
                Filters applied
              </span>
            )}
          </div>
        </section>

        {/* FETCH ERROR */}
        {error && (
          <section className="total-filter-panel" role="alert">
            <p>{error}</p>

            <button
              type="button"
              className="total-reset-button"
              onClick={fetchNews}
            >
              Retry
            </button>
          </section>
        )}

        {/* NEWS TABLE */}
        <section className="total-table-card">
          <div className="total-table-scroll">
            <table className="total-news-table">
              <thead>
                <tr>
                  <th>NEWS ID</th>
                  <th>THUMBNAIL</th>
                  <th>NEWS SLUG</th>
                  <th>FORMAT</th>
                  <th>CREATED DATE</th>
                  <th>LOCATION</th>
                  <th>STATUS</th>
                  <th className="total-action-heading">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="total-empty-state">
                      <strong>Loading news from database...</strong>
                    </td>
                  </tr>
                ) : filteredNews.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="total-empty-state">
                      <div className="total-empty-icon">📰</div>

                      <strong>
                        {error
                          ? "News could not be loaded"
                          : "No news records found"}
                      </strong>

                      <p>
                        {error
                          ? "Check your backend connection and try again."
                          : news.length === 0
                            ? "Your submitted news will appear here."
                            : "Try changing your search or filter options."}
                      </p>

                      {news.length > 0 && (
                        <button type="button" onClick={resetFilters}>
                          Clear Filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredNews.map((item) => (
                    <tr key={item.id}>
                      {/* NEWS ID */}
                      <td>
                        <span className="total-news-id">
                          {String(item.id).padStart(3, "0")}
                        </span>
                      </td>

                      {/* THUMBNAIL: ONLY FIRST IMAGE */}
                      <td>
                        <div className="total-media-cell">
                          {item.thumbnail ? (
                            <button
                              type="button"
                              className="total-media-image-button"
                              title="Preview thumbnail"
                              onClick={() =>
                                openMediaPreview(
                                  item.media.find(
                                    (file) => file.category === "images"
                                  ) || {
                                    name: item.title,
                                    url: item.thumbnail,
                                    category: "images",
                                    mimeType: "image",
                                  }
                                )
                              }
                            >
                              <img
                                src={item.thumbnail}
                                alt={item.title}
                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                }}
                              />
                            </button>
                          ) : (
                            <span className="thumbnail-placeholder">
                              📰
                            </span>
                          )}
                        </div>
                      </td>

                      {/* NEWS SLUG + ALL ATTACHMENTS */}
                      <td>
                        <div className="total-headline-text">
                          <strong>{item.title}</strong>
                          <span>News Story</span>

                          {item.media.length > 0 && (
                            <div className="total-attachment-list">
                              {item.media.map((file) => (
                                <button
                                  type="button"
                                  key={file.id}
                                  className="total-attachment-button"
                                  title={`Preview ${file.name}`}
                                  onClick={() => openMediaPreview(file)}
                                >
                                  {file.category === "images"
                                    ? "🖼️"
                                    : file.category === "video"
                                      ? "🎬"
                                      : file.category === "audio"
                                        ? "🎵"
                                        : "📄"}

                                  <span>{file.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* FORMAT */}
                      <td>
                        <span className="total-format-tag">
                          {item.format}
                        </span>
                      </td>

                      {/* CREATED DATE */}
                      <td>
                        <div className="total-date-cell">
                          <strong>{item.displayDate}</strong>
                          <span>{item.time}</span>
                        </div>
                      </td>

                      {/* LOCATION */}
                      <td>
                        <span className="total-location">
                          <span>📍</span> {item.location}
                        </span>
                      </td>

                      {/* STATUS */}
                      <td>
                        <span
                          className={`total-status-badge status-${item.status
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`}
                        >
                          <span className="total-status-dot" />
                          {item.status}
                        </span>
                      </td>

                      {/* ACTIONS */}
                      <td>
                        <div className="total-action-menu-wrapper">
                          <button
                            type="button"
                            className="total-three-dot-button"
                            title="More actions"
                            aria-label={`Actions for ${item.title}`}
                            aria-expanded={openActionId === item.id}
                            onClick={(event) =>
                              handleActionClick(event, item)
                            }
                          >
                            ⋮
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="total-table-bottom">
            <span>
              {filteredNews.length} record
              {filteredNews.length === 1 ? "" : "s"} displayed
            </span>
          </div>
        </section>

        {/* ACTION DROPDOWN */}
        {openActionId && selectedNews && (
          <div
            ref={menuRef}
            className="total-action-dropdown"
            style={{
              position: "fixed",
              top: `${menuPosition.top}px`,
              left: `${menuPosition.left}px`,
              zIndex: 99999,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setOpenActionId(null);
                handleViewNews(selectedNews);
              }}
            >
              <span>👁</span>
              View
            </button>

            {canEditSelected && (
              <button
                type="button"
                onClick={() => {
                  setOpenActionId(null);
                  handleEditNews(selectedNews);
                }}
              >
                <span>✏️</span>
                Edit
              </button>
            )}
          </div>
        )}

        {/* MEDIA PREVIEW MODAL */}
        {previewMedia && (
          <div
            className="total-media-preview-overlay"
            onClick={closeMediaPreview}
          >
            <div
              className="total-media-preview-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="total-media-preview-header">
                <div>
                  <strong>{previewMedia.name}</strong>
                  <span>
                    {previewMedia.label || previewMedia.category}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={closeMediaPreview}
                  aria-label="Close preview"
                >
                  ×
                </button>
              </div>

              <div className="total-media-preview-content">
                {previewMedia.category === "images" ||
                (previewMedia.mimeType || "").startsWith("image/") ? (
                  <img
                    src={previewMedia.url}
                    alt={previewMedia.name || "Uploaded image"}
                  />
                ) : previewMedia.category === "video" ||
                  (previewMedia.mimeType || "").startsWith("video/") ? (
                  <video controls autoPlay>
                    <source
                      src={previewMedia.url}
                      type={previewMedia.mimeType || undefined}
                    />
                    Your browser does not support video playback.
                  </video>
                ) : previewMedia.category === "audio" ||
                  (previewMedia.mimeType || "").startsWith("audio/") ? (
                  <audio controls autoPlay>
                    <source
                      src={previewMedia.url}
                      type={previewMedia.mimeType || undefined}
                    />
                    Your browser does not support audio playback.
                  </audio>
                ) : previewMedia.mimeType === "application/pdf" ||
                  (previewMedia.name || "").toLowerCase().endsWith(".pdf") ? (
                  <iframe
                    src={previewMedia.url}
                    title={previewMedia.name || "PDF preview"}
                    className="total-media-pdf"
                  />
                ) : (
                  <div className="total-media-document">
                    <span>📄</span>
                    <strong>{previewMedia.name}</strong>
                    <p>
                      Preview is not available for this file type.
                    </p>
                    <a
                      href={previewMedia.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Document
                    </a>
                  </div>
                )}
              </div>

              <div className="total-media-preview-footer">
                <a
                  href={previewMedia.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={previewMedia.name}
                >
                  Download File
                </a>

                <button
                  type="button"
                  onClick={closeMediaPreview}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default TotalNews;
