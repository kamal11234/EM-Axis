
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "react-toastify";
import "./EditorProfile.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/+$/, "");

const API_URL = `${API_BASE}/api`;

// =========================================
// GET LOGGED-IN USER
// =========================================

const getUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
  } catch {
    return {};
  }
};

// =========================================
// FORMAT DATE
// =========================================

const formatDate = (value) => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// =========================================
// PROFILE IMAGE URL
// =========================================

const getImageUrl = (image) => {
  if (!image) return "";

  const value = String(image).trim();

  if (!value) return "";

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  // Raw Base64 support
  if (
    /^[A-Za-z0-9+/]+={0,2}$/.test(value) &&
    value.length > 100
  ) {
    return `data:image/jpeg;base64,${value}`;
  }

  return `${API_BASE}/${value.replace(/^\/+/, "")}`;
};

// =========================================
// EDITOR PROFILE COMPONENT
// =========================================

const EditorProfile = () => {
  const [user] = useState(getUser);

  const [profile, setProfile] = useState(null);

  // PERFORMANCE DATA FROM DATABASE
  const [performance, setPerformance] = useState([]);

  // PERFORMANCE SUMMARY FROM DATABASE
  const [summary, setSummary] = useState({
    total_reviews: 0,
    approved: 0,
    rejected: 0,
    pending: 0,
  });

  const [period, setPeriod] = useState("6");

  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [imageError, setImageError] = useState(false);

  const photoInputRef = useRef(null);

  const [formData, setFormData] = useState({
    full_name: "",
    mobile: "",
    gender: "",
    address: "",
    account_status: "Active",
  });

  const token = user?.token || user?.accessToken;
  const editorId = user?.id || user?.userId;

  // =========================================
  // AUTH HEADERS
  // =========================================

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    }),
    [token]
  );

  // =========================================
  // UPDATE PROFILE STATE
  // =========================================

  const updateProfileState = (data) => {
    if (!data) return;

    setProfile(data);
    setImageError(false);

    setFormData({
      full_name: data.full_name || "",
      mobile: data.mobile || "",
      gender: data.gender || "",
      address: data.address || "",
      account_status: data.account_status || "Active",
    });
  };

  // =========================================
  // UPDATE COMPLETE API DATA
  // =========================================

  const updateProfileResponse = (result) => {
    if (result.user) {
      updateProfileState(result.user);
    }

    if (result.summary) {
      setSummary({
        total_reviews: Number(result.summary.total_reviews || 0),
        approved: Number(result.summary.approved || 0),
        rejected: Number(result.summary.rejected || 0),
        pending: Number(result.summary.pending || 0),
      });
    }

    if (Array.isArray(result.performance)) {
      setPerformance(result.performance);
    }
  };

  // =========================================
  // FETCH EDITOR PROFILE
  // =========================================

  const fetchProfile = async () => {
    const response = await fetch(
      `${API_URL}/editor/profile/${editorId}`,
      {
        method: "GET",
        headers: authHeaders,
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success || !result.user) {
      throw new Error(
        result.message || "Unable to load editor profile."
      );
    }

    updateProfileResponse(result);

    return result;
  };

  // =========================================
  // LOAD PROFILE
  // =========================================

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      if (!editorId || !token) {
        if (isMounted) {
          setLoading(false);
          toast.error(
            "Editor login session not found. Please login again."
          );
        }
        return;
      }

      try {
        setLoading(true);

        const response = await fetch(
          `${API_URL}/editor/profile/${editorId}`,
          {
            method: "GET",
            headers: authHeaders,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success || !result.user) {
          throw new Error(
            result.message || "Unable to load editor profile."
          );
        }

        if (isMounted) {
          updateProfileResponse(result);
        }
      } catch (error) {
        console.error("Editor profile fetch error:", error);

        if (isMounted) {
          toast.error(error.message || "Failed to load profile.");
          setProfile(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [editorId, token, authHeaders]);

  // =========================================
  // PROFILE PHOTO UPLOAD
  // =========================================

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image.");
      e.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      toast.error("Image size must be less than 3 MB.");
      e.target.value = "";
      return;
    }

    try {
      setPhotoUploading(true);

      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);

        reader.onerror = () =>
          reject(new Error("Unable to read selected image."));

        reader.readAsDataURL(file);
      });

      const response = await fetch(
        `${API_URL}/editor/profile/${editorId}/photo`,
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            profile_image: imageData,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to upload profile photo."
        );
      }

      if (result.user) {
        updateProfileState(result.user);
      } else {
        await fetchProfile();
      }

      setImageError(false);

      toast.success(
        result.message || "Profile photo updated successfully."
      );
    } catch (error) {
      console.error("Editor photo upload error:", error);

      toast.error(error.message || "Photo upload failed.");
    } finally {
      setPhotoUploading(false);

      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
    }
  };

  // =========================================
  // REMOVE PROFILE PHOTO
  // =========================================

  const handleRemovePhoto = async () => {
    if (!profile?.profile_image) {
      toast.info("No profile photo available.");
      return;
    }

    const confirmRemove = window.confirm(
      "Are you sure you want to remove your profile photo?"
    );

    if (!confirmRemove) return;

    try {
      setPhotoUploading(true);

      const response = await fetch(
        `${API_URL}/editor/profile/${editorId}/photo`,
        {
          method: "DELETE",
          headers: authHeaders,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to remove profile photo."
        );
      }

      if (result.user) {
        updateProfileState(result.user);
      } else {
        await fetchProfile();
      }

      setImageError(false);

      toast.success(
        result.message || "Profile photo removed successfully."
      );
    } catch (error) {
      console.error("Editor photo remove error:", error);

      toast.error(error.message || "Unable to remove photo.");
    } finally {
      setPhotoUploading(false);
    }
  };

  // =========================================
  // PERFORMANCE CHART DATA
  // =========================================

  const chartData = useMemo(() => {
    return performance.slice(-Number(period));
  }, [performance, period]);

  // =========================================
  // CHART MAXIMUM VALUE
  // =========================================

  const chartMax = useMemo(() => {
    const max = Math.max(
      5,
      ...chartData.map((item) =>
        Number(item.submissions || 0)
      )
    );

    return Math.ceil(max / 5) * 5;
  }, [chartData]);

  // =========================================
  // CHART Y AXIS LABELS
  // =========================================

  const chartYLabels = useMemo(() => {
    return [
      chartMax,
      chartMax * 0.75,
      chartMax * 0.5,
      chartMax * 0.25,
      0,
    ];
  }, [chartMax]);

  // =========================================
  // CHART POINTS
  // =========================================

  const chartPoints = useMemo(() => {
    if (!chartData.length) return "";

    return chartData
      .map((item, index) => {
        const x =
          45 +
          (index * 510) /
            Math.max(chartData.length - 1, 1);

        const value = Number(item.submissions || 0);

        const y = 170 - (value / chartMax) * 135;

        return `${x},${y}`;
      })
      .join(" ");
  }, [chartData, chartMax]);

  // =========================================
  // FORM HANDLING
  // =========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // =========================================
  // CANCEL EDIT
  // =========================================

  const handleCancel = () => {
    if (!profile) return;

    setFormData({
      full_name: profile.full_name || "",
      mobile: profile.mobile || "",
      gender: profile.gender || "",
      address: profile.address || "",
      account_status: profile.account_status || "Active",
    });

    setEditing(false);
  };

  // =========================================
  // SAVE PROFILE
  // =========================================

  const handleSave = async () => {
    const payload = {
      full_name: formData.full_name.trim(),
      mobile: formData.mobile.trim(),
      gender: formData.gender,
      address: formData.address.trim(),
      account_status: formData.account_status,
    };

    if (!payload.full_name) {
      toast.error("Editor name is required.");
      return;
    }

    if (!/^[0-9]{10}$/.test(payload.mobile)) {
      toast.error("Enter a valid 10-digit mobile number.");
      return;
    }

    if (!["Active", "Inactive"].includes(payload.account_status)) {
      toast.error("Please select a valid account status.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(
        `${API_URL}/editor/profile/${editorId}`,
        {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to update profile."
        );
      }

      if (result.user) {
        updateProfileState(result.user);
      } else {
        await fetchProfile();
      }

      setEditing(false);

      toast.success(
        result.message || "Profile updated successfully."
      );
    } catch (error) {
      console.error("Editor profile update error:", error);

      toast.error(error.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  // =========================================
  // LOADING SCREEN
  // =========================================

  if (loading) {
    return (
      <div className="editor-profile-page">
        <div className="editor-profile-loading">
          <div className="editor-profile-spinner"></div>
          <p>Loading editor profile...</p>
        </div>
      </div>
    );
  }

  // =========================================
  // PROFILE NOT FOUND
  // =========================================

  if (!profile) {
    return (
      <div className="editor-profile-page">
        <div className="editor-profile-loading">
          <h2>Unable to load profile</h2>

          <p>
            Editor information could not be retrieved from the database.
          </p>

          <button
            className="editor-profile-edit-btn"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // =========================================
  // DATABASE PROFILE DATA
  // =========================================

  const editorName = profile.full_name || "Not available";
  const email = profile.email || "Not available";
  const mobile = profile.mobile || "Not available";
  const editorDatabaseId = profile.id || "Not available";
  const designation = profile.department || "Not assigned";
  const location = profile.address || "Not available";
  const joiningDate = formatDate(profile.joining_date);
  const profileImage = getImageUrl(profile.profile_image);
  const accountStatus = profile.account_status || "Not available";

  const isActive = accountStatus.toLowerCase() === "active";

  // =========================================
  // MAIN JSX
  // =========================================

  return (
    <div className="editor-profile-page">

      {/* HEADER */}

      <div className="editor-profile-header">

        <div className="editor-profile-heading">
          <div className="editor-profile-heading-icon">
            👨‍💼
          </div>

          <div>
            <h1>My Profile</h1>

            <p>
              Manage your personal information and view your activity.
            </p>
          </div>
        </div>

        {!editing ? (
          <button
            className="editor-profile-edit-btn"
            onClick={() => setEditing(true)}
          >
            <span>✎</span>
            Edit Profile
          </button>
        ) : (
          <div className="editor-profile-header-actions">

            <button
              className="editor-profile-cancel-btn"
              onClick={handleCancel}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              className="editor-profile-save-btn"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "✓ Save Changes"}
            </button>

          </div>
        )}

      </div>

      {/* PROFILE SUMMARY */}

      <section className="editor-profile-summary">

        <div className="editor-profile-identity">

          {/* PROFILE AVATAR */}

          <div className="editor-profile-avatar-wrapper">

            <div className="editor-profile-avatar">

              {profileImage && !imageError ? (
                <img
                  src={profileImage}
                  alt={editorName}
                  onError={() => setImageError(true)}
                />
              ) : (
                <span>
                  {editorName !== "Not available"
                    ? editorName.charAt(0).toUpperCase()
                    : "E"}
                </span>
              )}

              <span className="editor-online-indicator"></span>

            </div>

            {/* HIDDEN IMAGE INPUT */}

            <input
              type="file"
              ref={photoInputRef}
              accept="image/*"
              onChange={handlePhotoUpload}
              className="editor-photo-file-input"
            />

            {/* CAMERA BUTTON */}

            <button
              type="button"
              className="editor-photo-camera-btn"
              title="Change profile photo"
              disabled={photoUploading}
              onClick={() => photoInputRef.current?.click()}
            >
              {photoUploading ? (
                <span className="editor-photo-loader"></span>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 4h-4l-2 3H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              )}
            </button>

            {/* REMOVE PHOTO BUTTON */}

            {profileImage && (
              <button
                type="button"
                className="editor-photo-remove-btn"
                onClick={handleRemovePhoto}
                disabled={photoUploading}
                title="Remove profile photo"
              >
                Remove Photo
              </button>
            )}

          </div>

          {/* BASIC INFORMATION */}

          <div className="editor-profile-basic-info">

            <h2>{editorName}</h2>

            <span className="editor-role-badge">
              {designation}
            </span>

            <p>
              <span>✉</span>
              {email}
            </p>

            <p>
              <span>☎</span>
              {mobile}
            </p>

            <p>
              <span>⌖</span>
              {location}
            </p>

          </div>

        </div>

        {/* PROFILE STATISTICS */}

        <div className="editor-profile-stats">

          <div className="editor-profile-stat-card total-stat">
            <div className="editor-stat-icon">▤</div>

            <h3>{summary.total_reviews}</h3>

            <p>Total Reviews</p>
          </div>

          <div className="editor-profile-stat-card approved-stat">
            <div className="editor-stat-icon">✓</div>

            <h3>{summary.approved}</h3>

            <p>Approved</p>
          </div>

          <div className="editor-profile-stat-card pending-stat">
            <div className="editor-stat-icon">◷</div>

            <h3>{summary.pending}</h3>

            <p>Pending</p>
          </div>

        </div>

      </section>

      {/* PERSONAL DETAILS + PERFORMANCE */}

      <div className="editor-profile-main-grid">

        {/* PERSONAL DETAILS */}

        <section className="editor-profile-card personal-details-card">

          <div className="editor-profile-card-heading">
            <h2>Personal Details</h2>

            <div className="editor-details-heading-icon">
              ▣
            </div>
          </div>

          <div className="editor-personal-details">

            <div className="editor-detail-row">
              <span>Editor Name</span>

              {editing ? (
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  placeholder="Enter editor name"
                />
              ) : (
                <strong>{editorName}</strong>
              )}
            </div>

            <div className="editor-detail-row">
              <span>Editor ID</span>
              <strong>{editorDatabaseId}</strong>
            </div>

            <div className="editor-detail-row">
              <span>Email ID</span>
              <strong>{email}</strong>
            </div>

            <div className="editor-detail-row">
              <span>Mobile Number</span>

              {editing ? (
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  maxLength={10}
                  placeholder="Enter mobile number"
                />
              ) : (
                <strong>{mobile}</strong>
              )}
            </div>

            <div className="editor-detail-row">
              <span>Gender</span>

              {editing ? (
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              ) : (
                <strong>
                  {profile.gender || "Not available"}
                </strong>
              )}
            </div>

            <div className="editor-detail-row">
              <span>Designation</span>
              <strong>{designation}</strong>
            </div>

            <div className="editor-detail-row">
              <span>Location</span>

              {editing ? (
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Enter location"
                />
              ) : (
                <strong>{location}</strong>
              )}
            </div>

            <div className="editor-detail-row">
              <span>Joining Date</span>
              <strong>{joiningDate}</strong>
            </div>

            <div className="editor-detail-row">
              <span>Account Status</span>

              {editing ? (
                <select
                  name="account_status"
                  value={formData.account_status}
                  onChange={handleChange}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              ) : (
                <span
                  className={`editor-account-status ${
                    isActive ? "status-active" : "status-inactive"
                  }`}
                >
                  {accountStatus}
                </span>
              )}
            </div>

          </div>

          {editing && (
            <div className="editor-profile-form-actions">

              <button
                className="editor-profile-cancel-btn"
                onClick={handleCancel}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                className="editor-profile-save-btn"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>

            </div>
          )}

        </section>

        {/* PERFORMANCE OVERVIEW */}

        <section className="editor-profile-card performance-card">

          <div className="editor-profile-card-heading">

            <h2>Performance Overview</h2>

            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="Performance period"
            >
              <option value="3">Last 3 Months</option>
              <option value="6">Last 6 Months</option>
              <option value="12">Last 12 Months</option>
            </select>

          </div>

          {chartData.length > 0 ? (
            <div className="editor-performance-chart">

              {/* Y AXIS LABELS */}

              <div className="editor-chart-y-labels">
                {chartYLabels.map((value, index) => (
                  <span key={index}>
                    {value}
                  </span>
                ))}
              </div>

              {/* SVG CHART */}

              <svg
                viewBox="0 0 580 195"
                className="editor-performance-svg"
                role="img"
                aria-label="Monthly editor reviews performance chart"
              >

                {/* HORIZONTAL GRID */}

                {[35, 68, 102, 136, 170].map((y) => (
                  <line
                    key={y}
                    x1="45"
                    y1={y}
                    x2="555"
                    y2={y}
                    className="editor-chart-grid-line"
                  />
                ))}

                {/* VERTICAL GRID */}

                {chartData.map((item, index) => {
                  const x =
                    45 +
                    (index * 510) /
                      Math.max(chartData.length - 1, 1);

                  return (
                    <line
                      key={`vertical-${index}`}
                      x1={x}
                      y1="35"
                      x2={x}
                      y2="170"
                      className="editor-chart-grid-line"
                    />
                  );
                })}

                {/* PERFORMANCE LINE */}

                <polyline
                  points={chartPoints}
                  className="editor-chart-line"
                />

                {/* DATA POINTS */}

                {chartData.map((item, index) => {
                  const x =
                    45 +
                    (index * 510) /
                      Math.max(chartData.length - 1, 1);

                  const value = Number(item.submissions || 0);

                  const y =
                    170 - (value / chartMax) * 135;

                  return (
                    <g key={item.month_key || index}>
                      <circle
                        cx={x}
                        cy={y}
                        r="5.5"
                        className="editor-chart-point"
                      />

                      <title>
                        {item.month}: {value} reviews
                      </title>
                    </g>
                  );
                })}

              </svg>

              {/* MONTH LABELS */}

              <div className="editor-chart-months">
                {chartData.map((item, index) => (
                  <span key={item.month_key || index}>
                    {item.month || item.label || ""}
                  </span>
                ))}
              </div>

            </div>
          ) : (
            <div className="editor-chart-empty">
              <span>▥</span>

              <p>No performance data available yet.</p>
            </div>
          )}

          {/* PERFORMANCE TOTAL */}

          <div className="editor-performance-total">
            <span>Total Reviews</span>
            <strong>{summary.total_reviews}</strong>
          </div>

        </section>

      </div>
    </div>
  );
};

export default EditorProfile;
