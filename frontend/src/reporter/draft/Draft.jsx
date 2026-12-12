getStoredUser
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./draft.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const ROWS_PER_PAGE = 5;

function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "null");
  } catch {
    return null;
  }
}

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

function mapDraft(record) {
  const id = record.id ?? record.news_id;

  return {
    id,
    displayId: String(id).padStart(3, ),
    title: record.news_slug || record.title || "Untitled News",
    format: record.news_format || record.format || "—",
    createdAt: record.created_at || record.createdAt,
    updatedAt:
      record.updated_at ||
      record.updatedAt ||
      record.created_at ||
      record.createdAt,
    location: record.location || "",
    eventDate: record.event_date || record.eventDate || "",
    script:
      record.script ||
      record.news_script ||
      record.content ||
      "",
    breakingNews: Boolean(
      record.breaking_news ?? record.breakingNews
    ),
    mediaFiles: record.media_files || record.mediaFiles || {},
    status: "In Progress",
    raw: record,
  };
}

function Draft() {
  const navigate = useNavigate();
  const menuRef = useRef(null);

  const [drafts, setDrafts] = useState([]);
  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("All Formats");
  const [currentPage, setCurrentPage] = useState(1);

  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deletingId, setDeletingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [openActionId, setOpenActionId] = useState(null);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
  });

  const user = useMemo(() => getStoredUser(), []);
  const currentUser = user?.user || user;

  const reporterId =
    currentUser?.id ??
    currentUser?.user_id ??
    currentUser?.userId;

  const userRole = String(currentUser?.role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  // FETCH DRAFTS
  const fetchDrafts = useCallback(async () => {
    if (
      !reporterId ||
      !Number.isInteger(Number(reporterId)) ||
      userRole !== "reporter"
    ) {
      setDrafts([]);
      setError(
        "Please log in with your Reporter account to view drafts."
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("token");

      const response = await fetch(
        `${API_BASE}/api/news/drafts/${encodeURIComponent(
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

      if (!response.ok || result.success !== true) {
        throw new Error(
          result.message || "Unable to load drafts."
        );
      }

      const loadedDrafts = Array.isArray(result.drafts)
        ? result.drafts.map(mapDraft)
        : [];

      setDrafts(loadedDrafts);
    } catch (err) {
      const message =
        err.message ||
        "Unable to connect to the server. Check whether the backend is running.";

      setError(message);
      setDrafts([]);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [reporterId, userRole]);

  useEffect(() => {
    fetchDrafts();
  }, [fetchDrafts]);

  // CLOSE THREE-DOT MENU WHEN CLICKING OUTSIDE
  useEffect(() => {
    if (!openActionId) return;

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
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openActionId]);

  // SEARCH AND FORMAT FILTER
  const filteredDrafts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return drafts.filter((draft) => {
      const matchesSearch =
        draft.displayId.toLowerCase().includes(query) ||
        draft.title.toLowerCase().includes(query);

      const matchesFormat =
        formatFilter === "All Formats" ||
        draft.format === formatFilter;

      return matchesSearch && matchesFormat;
    });
  }, [drafts, search, formatFilter]);

  // PAGINATION
  const totalPages = Math.max(
    1,
    Math.ceil(filteredDrafts.length / ROWS_PER_PAGE)
  );

  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ROWS_PER_PAGE;

  const visibleDrafts = filteredDrafts.slice(
    startIndex,
    startIndex + ROWS_PER_PAGE
  );

  // VIEW DRAFT
  const handleView = (draft) => {
    setOpenActionId(null);

    if (draft.id == null || draft.id === "") {
      toast.error("Draft ID not found. Unable to open this draft.");
      return;
    }

    navigate("/reporter/my-news", {
      state: {
        newsId: draft.id,
        isDraft: true,
        newsDetails: draft.raw,
        previousPath: "/reporter/draft",
      },
    });
  };

  // EDIT DRAFT
  const handleContinueEdit = (draft) => {
    setOpenActionId(null);

    if (draft.id == null || draft.id === "") {
      toast.error("Draft ID not found. Unable to edit this draft.");
      return;
    }

    navigate("/reporter/news-workspace", {
      state: {
        isEditingDraft: true,
        draftId: draft.id,
        newsDetails: {
          newsFormat: draft.format,
          newsSlug: draft.title,
          location: draft.location,
          eventDate: draft.eventDate,
        },
        script: draft.script,
        breakingNews: draft.breakingNews,
        mediaFiles: draft.mediaFiles,
      },
    });
  };

  // OPEN DELETE CONFIRMATION
  const askDeleteConfirmation = (draft) => {
    setOpenActionId(null);
    setConfirmDelete(draft);
  };

  // DELETE DRAFT
  const handleDelete = async (draft) => {
    if (!draft?.id) {
      toast.error("Draft ID not found.");
      return;
    }

    setDeletingId(draft.id);
    setConfirmDelete(null);
    setNotice("");
    setError("");

    try {
      const token = sessionStorage.getItem("token");

      const response = await fetch(
        `${API_BASE}/api/news/drafts/${encodeURIComponent(
          draft.id
        )}?reporterId=${encodeURIComponent(reporterId)}`,
        {
          method: "DELETE",
          headers: {
            Accept: "application/json",
            ...(token
              ? { Authorization: `Bearer ${token}` }
              : {}),
          },
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success !== true) {
        throw new Error(
          result.message || "Unable to delete draft."
        );
      }

      setDrafts((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(draft.id)
        )
      );

      setCurrentPage(1);
      setNotice(`Draft ${draft.displayId} has been deleted.`);
      toast.success("Draft deleted successfully.");
    } catch (err) {
      const message = err.message || "Unable to delete draft.";
      setError(message);
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  // RESET FILTERS
  const clearFilters = () => {
    setSearch("");
    setFormatFilter("All Formats");
    setCurrentPage(1);
    setNotice("");
    toast.info("Search and filters cleared.");
  };

  const inProgressCount = drafts.filter(
    (draft) => draft.status === "In Progress"
  ).length;

  const openActionMenu = (event, draft) => {
    if (openActionId === draft.id) {
      setOpenActionId(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    const menuWidth = 150;
    const estimatedMenuHeight = 145;

    let left = rect.right - menuWidth;
    let top = rect.bottom + 6;

    if (left < 8) left = 8;

    if (top + estimatedMenuHeight > window.innerHeight) {
      top = rect.top - estimatedMenuHeight - 6;
    }

    setMenuPosition({ top, left });
    setOpenActionId(draft.id);
  };

  return (
    <div className="main draft-page">
      {/* PAGE HEADER */}
      <div className="draft-page-header">
        <div className="draft-heading">
          <div className="draft-heading-icon">📝</div>

          <div>
            <h1>Draft</h1>
            <p>
              Manage your saved news and continue where you left off.
            </p>
          </div>
        </div>

        <div className="draft-top-controls">
          <div className="draft-search">
            <span className="draft-search-icon">⌕</span>

            <input
              type="text"
              placeholder="Search by News ID/Title"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
                setNotice("");
              }}
              aria-label="Search by News ID or title"
            />

            {search && (
              <button
                type="button"
                className="draft-clear-search"
                onClick={() => {
                  setSearch("");
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="draft-filter">
              <span className="draft-filter-icon">▽</span>

              <select
                value={formatFilter}
                onChange={(event) => {
                  setFormatFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by format"
              >
                <option value="All Formats">All Formats</option>

                {[...new Set(drafts.map((draft) => draft.format))]
                  .filter(Boolean)
                  .map((format) => (
                    <option key={format} value={format}>
                      {format}
                    </option>
                  ))}
              </select>
            </div>
        </div>
      </div>

      {/* SUCCESS NOTICE */}
      {notice && (
        <div className="draft-notice" role="status">
          <span>✓</span>
          <p>{notice}</p>

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      {/* ERROR NOTICE */}
      {error && (
        <div className="draft-notice draft-error-notice" role="alert">
          <p>{error}</p>

          <button
            type="button"
            onClick={fetchDrafts}
            disabled={loading}
          >
            {loading ? "Loading..." : "Retry"}
          </button>
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      {confirmDelete && (
        <div
          className="draft-delete-confirm"
          role="alertdialog"
          aria-label="Confirm draft deletion"
        >
          <div>
            <strong>Delete Draft?</strong>
            <p>
              Are you sure you want to delete {confirmDelete.displayId}
              {confirmDelete.title
                ? ` — "${confirmDelete.title}"?`
                : "?"}
            </p>
          </div>

          <div className="draft-confirm-actions">
            <button
              type="button"
              className="draft-confirm-delete"
              onClick={() => handleDelete(confirmDelete)}
              disabled={deletingId !== null}
            >
              {deletingId === confirmDelete.id
                ? "Deleting..."
                : "Delete"}
            </button>

            <button
              type="button"
              className="draft-confirm-cancel"
              onClick={() => setConfirmDelete(null)}
              disabled={deletingId !== null}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="draft-summary-grid">
        <div className="draft-summary-card draft-card-blue">
          <div className="draft-summary-icon icon-blue">▤</div>

          <div className="draft-summary-details">
            <span>Total Drafts</span>
            <h3>{drafts.length}</h3>
            <p>All saved news drafts</p>
          </div>
        </div>

        <div className="draft-summary-card draft-card-green">
          <div className="draft-summary-icon icon-green">✎</div>

          <div className="draft-summary-details">
            <span>In Progress</span>
            <h3>{inProgressCount}</h3>
            <p>Ready to continue editing</p>
          </div>
        </div>

        <div className="draft-summary-card draft-card-purple">
          <div className="draft-summary-icon icon-purple">⌕</div>

          <div className="draft-summary-details">
            <span>Filtered Results</span>
            <h3>{filteredDrafts.length}</h3>
            <p>Matching your search</p>
          </div>
        </div>

        <div className="draft-summary-card draft-card-orange">
          <div className="draft-summary-icon icon-orange">◷</div>

          <div className="draft-summary-details">
            <span>Not Submitted</span>
            <h3>{drafts.length}</h3>
            <p>Saved in your Draft list</p>
          </div>
        </div>
      </div>

      {/* DRAFT TABLE */}
      <div className="draft-table-card">
        <div className="draft-table-heading">
          <div>
            <h3>Saved Drafts</h3>
            <p>Review, edit, or delete your saved news.</p>
          </div>

          <span className="draft-count-badge">
            {filteredDrafts.length}{" "}
            {filteredDrafts.length === 1 ? "Draft" : "Drafts"}
          </span>
        </div>

        <div className="draft-table-scroll">
          <table className="draft-table">
            <thead>
              <tr>
                <th>NEWS ID</th>
                <th>NEWS SLUG</th>
                <th>FORMAT</th>
                <th>CREATED DATE</th>
                <th>LAST UPDATED DATE</th>
                <th>NEWS STATUS</th>
                <th className="draft-action-heading">ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="draft-empty-state">
                    Loading drafts from database...
                  </td>
                </tr>
              ) : visibleDrafts.length > 0 ? (
                visibleDrafts.map((draft) => (
                  <tr key={draft.id}>
                    <td>
                      <span className="draft-id">
                        {draft.displayId}
                      </span>
                    </td>

                    {/* NEWS SLUG: NO EXTRA ICON BOX */}
                    <td>
                      <span className="draft-news-title">
                        {draft.title}
                      </span>
                    </td>

                    <td>
                      <span className="draft-format-badge">
                        {draft.format}
                      </span>
                    </td>

                    <td>
                      <div className="draft-date">
                        <span>{formatDate(draft.createdAt)}</span>
                        <small>{formatTime(draft.createdAt)}</small>
                      </div>
                    </td>

                    <td>
                      <div className="draft-date">
                        <span>{formatDate(draft.updatedAt)}</span>
                        <small>{formatTime(draft.updatedAt)}</small>
                      </div>
                    </td>

                    <td>
                      <span className="draft-status-badge">
                        <span className="draft-status-dot" />
                        {draft.status}
                      </span>
                    </td>

                    {/* THREE DOT ACTION MENU */}
                    <td>
                      <div className="draft-actions">
                        <button
                          type="button"
                          className="draft-three-dot-button"
                          onClick={(event) =>
                            openActionMenu(event, draft)
                          }
                          aria-label={`Actions for draft ${draft.displayId}`}
                          aria-expanded={openActionId === draft.id}
                          disabled={deletingId === draft.id}
                        >
                          ⋮
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="draft-empty-state">
                    <div className="draft-empty-icon">⌕</div>

                    <strong>
                      {error
                        ? "Drafts could not be loaded"
                        : "No drafts found"}
                    </strong>

                    <p>
                      {error
                        ? "Check your backend connection and try again."
                        : drafts.length === 0
                          ? "Your saved drafts will appear here."
                          : "Try a different search or format filter."}
                    </p>

                    {error ? (
                      <button type="button" onClick={fetchDrafts}>
                        Retry
                      </button>
                    ) : (
                      <button type="button" onClick={clearFilters}>
                        Clear Filters
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* TABLE FOOTER */}
        <div className="draft-table-footer">
          <span>
            {filteredDrafts.length === 0
              ? "Showing 0 drafts"
              : `Showing ${startIndex + 1}–${Math.min(
                  startIndex + ROWS_PER_PAGE,
                  filteredDrafts.length
                )} of ${filteredDrafts.length} drafts`}
          </span>

          <div className="draft-pagination">
            <button
              type="button"
              disabled={safePage === 1 || loading}
              onClick={() =>
                setCurrentPage((page) => Math.max(1, page - 1))
              }
              aria-label="Previous page"
            >
              ‹
            </button>

            <span>{safePage}</span>

            <button
              type="button"
              disabled={safePage >= totalPages || loading}
              onClick={() =>
                setCurrentPage((page) =>
                  Math.min(totalPages, page + 1)
                )
              }
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* THREE DOT DROPDOWN */}
      {openActionId && (
        <div
          className="draft-action-dropdown"
          ref={menuRef}
          style={{
            position: "fixed",
            top: `${menuPosition.top}px`,
            left: `${menuPosition.left}px`,
          }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          {(() => {
            const selectedDraft = drafts.find(
              (item) => String(item.id) === String(openActionId)
            );

            if (!selectedDraft) return null;

            return (
              <>
                <button
                  type="button"
                  onClick={() => handleView(selectedDraft)}
                >
                  <span>👁</span>
                  View
                </button>

                <button
                  type="button"
                  onClick={() => handleContinueEdit(selectedDraft)}
                >
                  <span>✎</span>
                  Edit
                </button>

                <button
                  type="button"
                  className="draft-dropdown-delete"
                  onClick={() =>
                    askDeleteConfirmation(selectedDraft)
                  }
                >
                  <span>🗑</span>
                  Delete
                </button>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}

export default Draft;
