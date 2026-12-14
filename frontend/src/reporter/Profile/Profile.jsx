
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./profile.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "null");
  } catch {
    return null;
  }
}

function getLoggedInUser() {
  const storedUser = getStoredUser();

  return storedUser?.user || storedUser;
}

function getAuthToken() {
  const storedUser = getStoredUser();

  return (
    storedUser?.token ||
    storedUser?.accessToken ||
    storedUser?.access_token ||
    storedUser?.jwt ||
    storedUser?.user?.token ||
    sessionStorage.getItem("token") ||
    sessionStorage.getItem("authToken") ||
    sessionStorage.getItem("accessToken") ||
    ""
  );
}

function Profile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [userDetails, setUserDetails] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);

  const [profileImage, setProfileImage] = useState(
    localStorage.getItem("reporterProfileImage") || ""
  );

  const [name, setName] = useState("");
  const [tempName, setTempName] = useState("");

  const [gender, setGender] = useState(
    localStorage.getItem("reporterGender") || "Male"
  );
  const [tempGender, setTempGender] = useState(gender);

  const [location, setLocation] = useState(
    localStorage.getItem("reporterLocation") || ""
  );
  const [tempLocation, setTempLocation] = useState(location);

  const [accountStatus, setAccountStatus] = useState(
    localStorage.getItem("reporterAccountStatus") || "Active"
  );
  const [tempAccountStatus, setTempAccountStatus] =
    useState(accountStatus);

  // LOAD PROFILE FROM DATABASE
  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const currentUser = getLoggedInUser();

        const userId =
          currentUser?.id ||
          currentUser?.userId ||
          currentUser?.user_id;

        const token = getAuthToken();

        if (!userId) {
          toast.error("Login details not found. Please log in again.");

          navigate("/");
          return;
        }

       const response = await fetch(
  `${API_BASE}/api/users/${userId}`,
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

        const data = await response.json().catch(() => ({}));

        if (response.status === 401 || response.status === 403) {
          throw new Error(
            "Authentication required. Please log in again."
          );
        }

        if (!response.ok || data.success === false) {
          throw new Error(
            data.message || "Unable to load profile details."
          );
        }

        const user =
          data.user ||
          data.data?.user ||
          data.data ||
          data;

        if (!user || !user.id) {
          throw new Error("User profile data was not found.");
        }

        if (!isMounted) return;

        const savedName =
          localStorage.getItem("reporterName") ||
          user.full_name ||
          "";

        setUserDetails(user);
        setName(savedName);
        setTempName(savedName);

        // Use database values as defaults.
        if (user.gender) {
          setGender(user.gender);
          setTempGender(user.gender);
        }

        if (user.location || user.reporting_area) {
          const savedLocation =
            localStorage.getItem("reporterLocation") ||
            user.location ||
            user.reporting_area;

          setLocation(savedLocation);
          setTempLocation(savedLocation);
        }

        if (user.account_status) {
          setAccountStatus(user.account_status);
          setTempAccountStatus(user.account_status);
        }
      } catch (error) {
        console.error("Profile loading error:", error);

        if (isMounted) {
          toast.error(error.message || "Unable to load profile.");
        }
      } finally {
        if (isMounted) {
          setProfileLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  // AUTOMATIC REPORTER ID
  const reporterId = userDetails?.id
    ? `REP${String(userDetails.id).padStart(3, "0")}`
    : "—";

  // DESIGNATION
  const roleLabels = {
    reporter: "Reporter",
    editor: "Editor",
    channel_head: "Channel Head",
  };

  const designation = roleLabels[userDetails?.role] || "—";

  const displayName = name || userDetails?.full_name || "—";

  // DATE FORMAT
  const formatJoiningDate = (date) => {
    if (!date) return "—";

    const parts = String(date).slice(0, 10).split("-");

    if (parts.length !== 3) return "—";

    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  };

  // EDIT PROFILE
  const handleEditProfile = () => {
    setTempName(displayName === "—" ? "" : displayName);
    setTempGender(gender);
    setTempLocation(location);
    setTempAccountStatus(accountStatus);

    setIsEditingProfile(true);
  };

  // CANCEL EDIT
  const handleCancelEdit = () => {
    setTempName(name || userDetails?.full_name || "");
    setTempGender(gender);
    setTempLocation(location);
    setTempAccountStatus(accountStatus);

    setIsEditingProfile(false);
  };

  // SAVE PROFILE
  const handleSaveChanges = () => {
    const trimmedName = tempName.trim();
    const trimmedLocation = tempLocation.trim();

    if (!trimmedName) {
      toast.warning("Please enter your name.");
      return;
    }

    if (!/^[A-Za-z ]+$/.test(trimmedName)) {
      toast.warning(
        "Name should contain only English letters and spaces."
      );
      return;
    }

    if (trimmedLocation.length > 150) {
      toast.warning("Location must be 150 characters or fewer.");
      return;
    }

    try {
      localStorage.setItem("reporterName", trimmedName);
      localStorage.setItem("reporterGender", tempGender);
      localStorage.setItem("reporterLocation", trimmedLocation);
      localStorage.setItem("reporterAccountStatus", tempAccountStatus);

      setName(trimmedName);
      setGender(tempGender);
      setLocation(trimmedLocation);
      setAccountStatus(tempAccountStatus);

      setIsEditingProfile(false);

      toast.success("Profile changes saved successfully.");
    } catch (error) {
      console.error("Profile save error:", error);
      toast.error("Unable to save profile changes.");
    }
  };

  // CHANGE PROFILE PHOTO
 const handleImageChange = async (event) => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    toast.warning("Please select a valid image file.");
    event.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    toast.warning("Please select an image smaller than 5 MB.");
    event.target.value = "";
    return;
  }

  try {
    const reader = new FileReader();

    reader.onload = async () => {
      try {
        const imageData = reader.result;

        if (typeof imageData !== "string") {
          toast.error("Unable to process this image.");
          return;
        }

        const currentUser = getLoggedInUser();
        const userId = userDetails?.id || currentUser?.id;
        const token = getAuthToken();

        if (!userId || !token) {
          toast.error("Login session expired. Please log in again.");
          return;
        }

        const response = await fetch(
          `${API_BASE}/api/reporters/${userId}/photo`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              profile_image: imageData,
            }),
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to update profile photo."
          );
        }

        setProfileImage(data.reporter.profile_image);
        setUserDetails((prev) => ({
          ...prev,
          profile_image: data.reporter.profile_image,
        }));

        localStorage.setItem(
          "reporterProfileImage",
          data.reporter.profile_image
        );

        setShowPhotoMenu(false);
        toast.success("Profile photo updated successfully.");
      } catch (error) {
        console.error("PROFILE PHOTO UPLOAD ERROR:", error);
        toast.error(error.message || "Unable to upload photo.");
      }
    };

    reader.onerror = () => {
      toast.error("Unable to read this image.");
    };

    reader.readAsDataURL(file);
  } catch (error) {
    console.error("PHOTO ERROR:", error);
    toast.error("Unable to process photo.");
  } finally {
    event.target.value = "";
  }
};

  // REMOVE PROFILE PHOTO
  const handleRemovePhoto = () => {
    try {
      localStorage.removeItem("reporterProfileImage");

      setProfileImage("");
      setShowPhotoMenu(false);

      toast.success("Profile photo removed successfully.");
    } catch (error) {
      console.error("Profile photo removal error:", error);
      toast.error("Unable to remove the profile photo.");
    }
  };

  // LOGOUT
  const handleLogout = () => {
    sessionStorage.removeItem("emAxisUser");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("authToken");
    sessionStorage.removeItem("accessToken");

    navigate("/");
  };

  if (profileLoading) {
    return (
      <div className="profile-page profile-loading">
        <div className="profile-loader"></div>
        <h2>Loading profile...</h2>
      </div>
    );
  }

  return (
    <div className="profile-page">
      {/* PAGE HEADER */}
      <div className="profile-page-header">
        <div className="profile-heading">
          <div className="profile-user-icon">
            <span>👨‍💼</span>
          </div>

          <div>
            <h1>Reporter Profile</h1>
            <p>View and manage your profile information</p>
          </div>
        </div>

        <div className="profile-header-actions">
          {!isEditingProfile ? (
            <button
              type="button"
              className="profile-edit-btn"
              onClick={handleEditProfile}
            >
              <span>✎</span> Edit Profile
            </button>
          ) : (
            <>
              <button
                type="button"
                className="profile-cancel-btn"
                onClick={handleCancelEdit}
              >
                Cancel
              </button>

              <button
                type="button"
                className="profile-save-btn"
                onClick={handleSaveChanges}
              >
                <span>✓</span> Save Changes
              </button>
            </>
          )}
        </div>
      </div>

      {/* PROFILE CONTENT */}
      <div className="profile-main">
        {/* LEFT PROFILE CARD */}
        <section className="profile-left-card">
          <div className="profile-image-wrapper">
            {profileImage ? (
              <img
                src={profileImage}
                alt="Reporter profile"
                className="profile-image"
              />
            ) : (
              <div className="profile-placeholder">
                <span>♙</span>
              </div>
            )}

            <button
              type="button"
              className="camera-btn"
              onClick={() => setShowPhotoMenu((prev) => !prev)}
              title="Profile photo options"
              aria-label="Profile photo options"
            >
              📷
            </button>

            {showPhotoMenu && (
              <div className="photo-menu">
                <button
                  type="button"
                  className="photo-menu-item"
                  onClick={() => {
                    setShowPhotoMenu(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <span>📷</span> Change Photo
                </button>

                {profileImage && (
                  <button
                    type="button"
                    className="photo-menu-item remove-photo"
                    onClick={handleRemovePhoto}
                  >
                    <span>🗑</span> Remove Photo
                  </button>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="profile-file-input"
            />
          </div>

          <div className="profile-name">{displayName}</div>

          <div className="profile-id">{reporterId}</div>

          <div
            className={`profile-active-badge ${
              (isEditingProfile ? tempAccountStatus : accountStatus) ===
              "Inactive"
                ? "inactive-badge"
                : ""
            }`}
          >
            <span></span>
            {isEditingProfile ? tempAccountStatus : accountStatus}
          </div>

          <div className="profile-role-chip">{designation}</div>
        </section>

        {/* RIGHT DETAILS CARD */}
        <section className="profile-details-card">
          <div className="profile-card-heading">
            <div>
              <h2>Personal Information</h2>
              <p>Your registered account details</p>
            </div>

            <span className="profile-card-heading-icon">▤</span>
          </div>

          {/* NAME */}
          <div className="profile-detail-row">
            <div className="detail-icon">♙</div>
            <div className="detail-label">Reporter Name</div>

            <div className="detail-value">
              {isEditingProfile ? (
                <input
                  className="profile-text-input"
                  type="text"
                  value={tempName}
                  onChange={(event) => setTempName(event.target.value)}
                  placeholder="Enter reporter name"
                  maxLength={100}
                />
              ) : (
                <>
                  <span>{displayName}</span>

                  <button
                    type="button"
                    className="edit-icon"
                    onClick={handleEditProfile}
                    title="Edit reporter name"
                    aria-label="Edit reporter name"
                  >
                    ✎
                  </button>
                </>
              )}
            </div>
          </div>

          {/* REPORTER ID */}
          <div className="profile-detail-row">
            <div className="detail-icon">▣</div>
            <div className="detail-label">Reporter ID</div>
            <div className="detail-value readonly-value">
              {reporterId}
            </div>
          </div>

          {/* EMAIL */}
          <div className="profile-detail-row">
            <div className="detail-icon">✉</div>
            <div className="detail-label">Email ID</div>
            <div className="detail-value readonly-value">
              {userDetails?.email || "—"}
            </div>
          </div>

          {/* MOBILE */}
          <div className="profile-detail-row">
            <div className="detail-icon">☎</div>
            <div className="detail-label">Mobile Number</div>
            <div className="detail-value readonly-value">
              {userDetails?.mobile || "—"}
            </div>
          </div>

          {/* GENDER */}
          <div className="profile-detail-row">
            <div className="detail-icon">⚥</div>
            <div className="detail-label">Gender</div>

            <div className="detail-value">
              <select
                className={`profile-select ${
                  !isEditingProfile ? "readonly-select" : ""
                }`}
                value={isEditingProfile ? tempGender : gender}
                onChange={(event) => setTempGender(event.target.value)}
                disabled={!isEditingProfile}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* DESIGNATION */}
          <div className="profile-detail-row">
            <div className="detail-icon">▣</div>
            <div className="detail-label">Designation</div>
            <div className="detail-value readonly-value">
              {designation}
            </div>
          </div>

          {/* LOCATION */}
          <div className="profile-detail-row">
            <div className="detail-icon">⌖</div>
            <div className="detail-label">Location</div>

            <div className="detail-value">
              {isEditingProfile ? (
                <input
                  className="profile-text-input"
                  type="text"
                  value={tempLocation}
                  onChange={(event) => setTempLocation(event.target.value)}
                  placeholder="Enter city or reporting area"
                  maxLength={150}
                />
              ) : (
                <span>{location || "Not added"}</span>
              )}
            </div>
          </div>

          {/* JOINING DATE */}
          <div className="profile-detail-row">
            <div className="detail-icon">▦</div>
            <div className="detail-label">Joining Date</div>
            <div className="detail-value readonly-value">
              {formatJoiningDate(userDetails?.joining_date)}
            </div>
          </div>

          {/* ACCOUNT STATUS */}
          <div className="profile-detail-row">
            <div className="detail-icon">◉</div>
            <div className="detail-label">Account Status</div>

            <div className="detail-value">
              <select
                className={`profile-select status-select ${
                  (isEditingProfile ? tempAccountStatus : accountStatus) ===
                  "Inactive"
                    ? "inactive-select"
                    : ""
                } ${!isEditingProfile ? "readonly-select" : ""}`}
                value={isEditingProfile ? tempAccountStatus : accountStatus}
                onChange={(event) =>
                  setTempAccountStatus(event.target.value)
                }
                disabled={!isEditingProfile}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* LOGOUT */}
          <div className="profile-action">
            <button
              type="button"
              className="logout-btn"
              onClick={handleLogout}
            >
              <span>⇥</span> LOG OUT
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Profile;
