
import React, { useState, useRef, useEffect } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./HeadProfile.css";

const API_BASE_URL = "http://localhost:5000";

// PASSWORD FIELD COMPONENT
const PasswordField = ({
  label,
  name,
  placeholder,
  value,
  visible,
  onChange,
  onToggle
}) => (
  <div className="hp-password-field">
    <label>
      {label} <span>*</span>
    </label>

    <div className="hp-password-input">
      <span className="hp-lock-icon">♙</span>

      <input
        type={visible ? "text" : "password"}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete="new-password"
      />

      <button
        type="button"
        className="hp-eye-btn"
        onClick={onToggle}
        aria-label={`Toggle ${label}`}
      >
        {visible ? "◉" : "◎"}
      </button>
    </div>
  </div>
);

function HeadProfile() {
  const fileInputRef = useRef(null);

  const [userId, setUserId] = useState(null);
  const [token, setToken] = useState("");

  const [profile, setProfile] = useState({
    fullName: "",
    email: "",
    contact: "",
    employeeId: "Not Available",
    dob: "",
    gender: "",
    address: "",
    role: "Channel Head",
    accountStatus: "",
    createdAt: "",
    lastLogin: "Not Available"
  });

  const [formData, setFormData] = useState({ ...profile });
  const [isEditing, setIsEditing] = useState(false);
  const [profileImage, setProfileImage] = useState(null);

  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false
  });

  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: ""
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  // GET USER ID AND TOKEN FROM SESSION STORAGE
  useEffect(() => {
    try {
      const user = JSON.parse(
        sessionStorage.getItem("emAxisUser") || "{}"
      );

      const storedToken =
        sessionStorage.getItem("token") ||
        sessionStorage.getItem("authToken") ||
        user.token ||
        "";

      const id = user.id || user.user_id || user.userId;

      if (id) {
        setUserId(id);
        setToken(storedToken);
      } else {
        setMessage("User ID not found. Please login again.");
        setLoading(false);
      }
    } catch (error) {
      console.error("Session Error:", error);
      setMessage("Unable to read login details.");
      setLoading(false);
    }
  }, []);

  // COMMON AUTH HEADERS
  const getHeaders = () => ({
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  });

  // FETCH PROFILE FROM DATABASE
  useEffect(() => {
    if (!userId) return;

    const fetchProfile = async () => {
      try {
        setLoading(true);

        const response = await fetch(
          `${API_BASE_URL}/api/channel-head/profile/${userId}`,
          {
            headers: getHeaders()
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to fetch profile.");
        }

        const user = data.profile;

        const formattedProfile = {
          fullName: user.full_name || "",
          email: user.email || "",
          contact: user.mobile || "",
          employeeId: "Not Available",
          dob: user.date_of_birth
            ? String(user.date_of_birth).slice(0, 10)
            : "",
          gender: user.gender || "",
          address: user.address || "",
          role: user.role || "Channel Head",
          accountStatus: user.account_status || "Not Available",
          createdAt: user.created_at || "",
          lastLogin: "Not Available"
        };

        setProfile(formattedProfile);
        setFormData(formattedProfile);

        // SYNC DATABASE PHOTO WITH NAVBAR
        const savedPhoto = user.profile_image || null;

        setProfileImage(savedPhoto);

        if (savedPhoto) {
          localStorage.setItem("headProfileImage", savedPhoto);
        } else {
          localStorage.removeItem("headProfileImage");
        }

        window.dispatchEvent(
          new Event("headProfileImageUpdated")
        );

      } catch (error) {
        console.error("Profile Fetch Error:", error);
        setMessage(error.message || "Unable to load profile.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [userId, token]);

  // HANDLE INPUT CHANGES
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  // SAVE PROFILE TO DATABASE
  const handleSave = async () => {
    if (!userId) {
      setMessage("User ID not found. Please login again.");
      return;
    }

    if (!formData.gender) {
      setMessage("Please select your gender.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/profile/${userId}`,
        {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({
            date_of_birth: formData.dob || null,
            address: formData.address || "",
            gender: formData.gender
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update profile.");
      }

      const user = data.profile;

      const updatedProfile = {
        ...profile,
        dob: user.date_of_birth
          ? String(user.date_of_birth).slice(0, 10)
          : "",
        address: user.address || "",
        gender: user.gender || ""
      };

      setProfile(updatedProfile);
      setFormData(updatedProfile);
      setIsEditing(false);
      setMessage("Profile details saved successfully.");

      toast.success("Profile details saved successfully!");

    } catch (error) {
      console.error("Profile Update Error:", error);
      setMessage(error.message || "Unable to update profile.");
      toast.error(error.message || "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  // CANCEL EDITING
  const handleCancel = () => {
    setFormData({ ...profile });
    setIsEditing(false);
    setMessage("");
  };

  // UPLOAD / CHANGE PROFILE PHOTO
  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!userId) {
      toast.error("User ID not found. Please login again.");
      e.target.value = "";
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/jpg",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      toast.error("Please select JPG, PNG or WEBP image.");
      e.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      toast.error("Image size must be less than 3 MB.");
      e.target.value = "";
      return;
    }

    try {
      setMessage("Uploading profile photo...");

      const reader = new FileReader();

      reader.onload = async () => {
        try {
          const response = await fetch(
            `${API_BASE_URL}/api/channel-head/profile/${userId}/photo`,
            {
              method: "PUT",
              headers: getHeaders(),
              body: JSON.stringify({
                profile_image: reader.result
              })
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Photo upload failed.");
          }

          // GET SAVED IMAGE FROM API RESPONSE
          const uploadedImageUrl =
            data.profile_image || reader.result;

          // UPDATE PROFILE PAGE
          setProfileImage(uploadedImageUrl);

          // SAVE PHOTO FOR NAVBAR
          localStorage.setItem(
            "headProfileImage",
            uploadedImageUrl
          );

          // NOTIFY NAVBAR TO UPDATE PHOTO
          window.dispatchEvent(
            new Event("headProfileImageUpdated")
          );

          setMessage("Profile photo saved successfully.");
          toast.success("Profile photo updated successfully!");

        } catch (error) {
          console.error("Photo Upload Error:", error);
          setMessage(error.message || "Unable to upload photo.");
          toast.error(error.message || "Unable to upload photo.");
        } finally {
          e.target.value = "";
        }
      };

      reader.onerror = () => {
        setMessage("Unable to read image file.");
        toast.error("Unable to read image file.");
        e.target.value = "";
      };

      reader.readAsDataURL(file);

    } catch (error) {
      console.error(error);
      setMessage("Something went wrong.");
      toast.error("Something went wrong.");
      e.target.value = "";
    }
  };

  // DELETE PROFILE PHOTO
  const handleDeletePhoto = async () => {
    if (!userId || !profileImage) return;

    try {
      setMessage("Deleting profile photo...");

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/profile/${userId}/photo`,
        {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({
            profile_image: null
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Photo deletion failed.");
      }

      // REMOVE PHOTO FROM PROFILE
      setProfileImage(null);

      // REMOVE PHOTO FROM NAVBAR STORAGE
      localStorage.removeItem("headProfileImage");

      // NOTIFY NAVBAR
      window.dispatchEvent(
        new Event("headProfileImageUpdated")
      );

      setMessage("Profile photo deleted successfully.");
      toast.success("Profile photo deleted successfully!");

    } catch (error) {
      console.error("Photo Delete Error:", error);
      setMessage(error.message || "Unable to delete photo.");
      toast.error(error.message || "Unable to delete photo.");
    }
  };

  // PASSWORD TOGGLE
  const togglePassword = (field) => {
    setShowPassword((prev) => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  // PASSWORD INPUT CHANGE
  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswords((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  // CHANGE PASSWORD API
  const handleChangePassword = async () => {
    if (!userId) {
      toast.error("User ID not found. Please login again.");
      return;
    }

    if (!token) {
      toast.error("Login token not found. Please login again.");
      return;
    }

    if (
      !passwords.current ||
      !passwords.new ||
      !passwords.confirm
    ) {
      toast.error("Please fill all password fields.");
      return;
    }

    if (passwords.new.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }

    if (passwords.new !== passwords.confirm) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    if (passwords.current === passwords.new) {
      toast.error("New password must be different from current password.");
      return;
    }

    try {
      setPasswordSaving(true);

      const response = await fetch(
        `${API_BASE_URL}/api/channel-head/profile/${userId}/password`,
        {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({
            currentPassword: passwords.current,
            newPassword: passwords.new
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Password change failed.");
      }

      setPasswords({
        current: "",
        new: "",
        confirm: ""
      });

      setShowPassword({
        current: false,
        new: false,
        confirm: false
      });

      toast.success("Password changed successfully!");

    } catch (error) {
      console.error("Password Change Error:", error);
      toast.error(error.message || "Unable to change password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  // FORMAT CREATED DATE
  const formatDate = (dateValue) => {
    if (!dateValue) return "Not Available";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Not Available";
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  return (
    <div className="head-profile-page">

      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="colored"
      />

      {/* PAGE HEADING */}
      <div className="hp-page-heading">
        <h1>My Profile</h1>
        <p>View and manage your personal account information.</p>
      </div>

      {loading ? (
        <div className="hp-message">
          Loading profile...
        </div>
      ) : (
        <>

          {/* PROFILE HEADER */}
          <section className="hp-profile-header">

            <div className="hp-profile-left">
              <div className="hp-profile-photo">
                {profileImage ? (
                  <img
                    src={profileImage}
                    alt="Profile"
                    className="hp-profile-image"
                  />
                ) : (
                  <div className="hp-default-avatar">👩🏻</div>
                )}
              </div>

              <div className="hp-profile-details">
                <h2>{profile.fullName || "Channel Head"}</h2>

                <span className="hp-role-badge">
                  <span>♟</span> {profile.role}
                </span>

                <div className="hp-profile-meta">
                  <span>✉</span>
                  {profile.email}
                  <i></i>
                  <span>▣</span>
                  {profile.employeeId}
                </div>

                <div className="hp-account-status">
                  <span className="hp-status-check">✓</span>
                  <strong>Account Status:</strong>

                  <span className="hp-active-badge">
                    {profile.accountStatus}
                  </span>
                </div>
              </div>
            </div>

            <div className="hp-profile-actions">
              <button
                className="hp-edit-top-btn"
                onClick={() => {
                  setIsEditing(true);
                  setMessage("");
                }}
              >
                ✎ &nbsp; Edit Profile
              </button>

              <button
                className="hp-change-photo-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                📷 &nbsp; Change Profile Photo
              </button>

              {profileImage && (
                <button
                  type="button"
                  className="hp-delete-photo-btn"
                  onClick={handleDeletePhoto}
                >
                  🗑 &nbsp; Delete Photo
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={handlePhotoChange}
              />
            </div>
          </section>

          {/* MAIN CONTENT */}
          <div className="hp-main-grid">

            {/* PERSONAL INFORMATION */}
            <section className="hp-panel hp-personal-panel">

              <h3 className="hp-panel-title">
                <span className="hp-title-icon">♟</span>
                Personal Information
              </h3>

              <div className="hp-form-grid">

                <div className="hp-form-group">
                  <label>Full Name <span>*</span></label>

                  <div className="hp-input-wrapper">
                    <span>♙</span>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      disabled
                    />
                  </div>
                </div>

                <div className="hp-form-group">
                  <label>Email Address <span>*</span></label>

                  <div className="hp-input-wrapper">
                    <span>✉</span>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      disabled
                    />
                  </div>
                </div>

                <div className="hp-form-group">
                  <label>Contact Number <span>*</span></label>

                  <div className="hp-input-wrapper">
                    <span>☎</span>
                    <input
                      type="tel"
                      name="contact"
                      value={formData.contact}
                      disabled
                    />
                  </div>
                </div>

                <div className="hp-form-group">
                  <label>Employee ID</label>

                  <div className="hp-input-wrapper">
                    <span>▣</span>
                    <input
                      type="text"
                      name="employeeId"
                      value={formData.employeeId}
                      disabled
                    />
                  </div>
                </div>

                <div className="hp-form-group">
                  <label>Date of Birth</label>

                  <div className="hp-input-wrapper">
                    <span>▦</span>
                    <input
                      type="date"
                      name="dob"
                      value={formData.dob}
                      onChange={handleChange}
                      disabled={!isEditing}
                    />
                  </div>
                </div>

                <div className="hp-form-group">
                  <label>Gender</label>

                  <div className="hp-input-wrapper">
                    <span>⚥</span>

                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      disabled={!isEditing}
                    >
                      <option value="">Select Gender</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="hp-form-group hp-address-group">
                  <label>Address</label>

                  <div className="hp-input-wrapper hp-address-wrapper">
                    <span>♧</span>

                    <textarea
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      disabled={!isEditing}
                      rows="2"
                    />
                  </div>
                </div>

              </div>

              <div className="hp-form-actions">

                <button
                  className="hp-edit-btn"
                  onClick={() => {
                    setIsEditing(true);
                    setMessage("");
                  }}
                >
                  ✎ &nbsp; Edit Profile
                </button>

                <button
                  className="hp-save-btn"
                  onClick={handleSave}
                  disabled={!isEditing || saving}
                >
                  {saving ? "Saving..." : "▣  Save Changes"}
                </button>

                <button
                  className="hp-cancel-btn"
                  onClick={handleCancel}
                  disabled={!isEditing || saving}
                >
                  Cancel
                </button>

              </div>
            </section>

            {/* CHANGE PASSWORD */}
            <section className="hp-panel hp-password-panel">

              <h3 className="hp-panel-title">
                <span className="hp-title-icon">🔒</span>
                Change Password
              </h3>

              <div className="hp-password-form">

                <PasswordField
                  label="Current Password"
                  name="current"
                  placeholder="Enter current password"
                  value={passwords.current}
                  visible={showPassword.current}
                  onChange={handlePasswordChange}
                  onToggle={() => togglePassword("current")}
                />

                <PasswordField
                  label="New Password"
                  name="new"
                  placeholder="Enter new password"
                  value={passwords.new}
                  visible={showPassword.new}
                  onChange={handlePasswordChange}
                  onToggle={() => togglePassword("new")}
                />

                <PasswordField
                  label="Confirm New Password"
                  name="confirm"
                  placeholder="Confirm new password"
                  value={passwords.confirm}
                  visible={showPassword.confirm}
                  onChange={handlePasswordChange}
                  onToggle={() => togglePassword("confirm")}
                />

              </div>

              <button
                className="hp-change-password-btn"
                onClick={handleChangePassword}
                disabled={passwordSaving}
              >
                {passwordSaving
                  ? "Changing Password..."
                  : "🔒  Change Password"}
              </button>

            </section>

          </div>

          {/* MESSAGE */}
          {message && (
            <div className="hp-message" role="status">
              {message}
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}

          {/* ACCOUNT INFORMATION */}
          <section className="hp-account-panel">

            <h3 className="hp-panel-title">
              <span className="hp-title-icon">ⓘ</span>
              Account Information
            </h3>

            <div className="hp-account-info-grid">

              <div className="hp-info-item">
                <label>User Role</label>
                <strong>{profile.role}</strong>
              </div>

              <div className="hp-info-item">
                <label>Account Status</label>

                <strong className="hp-info-active">
                  <span>✓</span> {profile.accountStatus}
                </strong>
              </div>

              <div className="hp-info-item">
                <label>Account Created Date</label>
                <strong>
                  ▦ &nbsp; {formatDate(profile.createdAt)}
                </strong>
              </div>

              <div className="hp-info-item">
                <label>Last Login</label>
                <strong>
                  ◷ &nbsp; {profile.lastLogin}
                </strong>
              </div>

              <div className="hp-info-item">
                <label>Registered Email</label>
                <strong>
                  ✉ &nbsp; {profile.email}
                </strong>
              </div>

            </div>
          </section>

        </>
      )}

    </div>
  );
}

export default HeadProfile;
