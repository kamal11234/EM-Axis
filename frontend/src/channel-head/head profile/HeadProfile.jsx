
import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./HeadProfile.css";

function HeadProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState({
    fullName: "Neha Patil",
    email: "neha.patil@emaxis.com",
    contact: "+91 98765 43210",
    employeeId: "EMP-001",
    dob: "1995-04-26",
    gender: "Female",
    address: "123 Media Park, Mumbai, Maharashtra - 400001"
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = () => {
    if (
      !formData.fullName.trim() ||
      !formData.email.trim() ||
      !formData.contact.trim() ||
      !formData.employeeId.trim() ||
      !formData.dob ||
      !formData.gender
    ) {
      setMessage("Please fill all required fields.");
      return;
    }

    setProfile({ ...formData });
    setIsEditing(false);
    setMessage("Profile details saved successfully.");
  };

  const handleCancel = () => {
    setFormData({ ...profile });
    setIsEditing(false);
    setMessage("");
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select a valid image file.");
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    setProfileImage(imageUrl);
    setMessage("Profile photo updated.");
  };

  const togglePassword = (field) => {
    setShowPassword((prev) => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswords((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleChangePassword = () => {
    if (
      !passwords.current ||
      !passwords.new ||
      !passwords.confirm
    ) {
      setMessage("Please fill all password fields.");
      return;
    }

    if (passwords.new.length < 8) {
      setMessage("New password must be at least 8 characters.");
      return;
    }

    if (passwords.new !== passwords.confirm) {
      setMessage("New password and confirm password do not match.");
      return;
    }

    setPasswords({
      current: "",
      new: "",
      confirm: ""
    });

    setMessage("Password form submitted successfully.");
  };

  const PasswordField = ({ label, name, placeholder }) => (
    <div className="hp-password-field">
      <label>
        {label} <span>*</span>
      </label>

      <div className="hp-password-input">
        <span className="hp-lock-icon">♙</span>

        <input
          type={showPassword[name] ? "text" : "password"}
          name={name}
          value={passwords[name]}
          onChange={handlePasswordChange}
          placeholder={placeholder}
        />

        <button
          type="button"
          className="hp-eye-btn"
          onClick={() => togglePassword(name)}
          aria-label={`Toggle ${label}`}
        >
          {showPassword[name] ? "◉" : "◎"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="head-profile-page">


      {/* Page Heading */}
      <div className="hp-page-heading">
        <h1>My Profile</h1>
        <p>View and manage your personal account information.</p>
      </div>

      {/* Profile Header */}
      <section className="hp-profile-header">

        <div className="hp-profile-left">
          <div className="hp-profile-photo">
            {profileImage ? (
              <img src={profileImage} alt="Profile" />
            ) : (
              <div className="hp-default-avatar">👩🏻</div>
            )}
          </div>

          <div className="hp-profile-details">
            <h2>{profile.fullName}</h2>

            <span className="hp-role-badge">
              <span>♟</span> Channel Head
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
              <span className="hp-active-badge">Active</span>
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

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handlePhotoChange}
          />
        </div>
      </section>

      {/* Main Content */}
      <div className="hp-main-grid">

        {/* Personal Information */}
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
                  onChange={handleChange}
                  disabled={!isEditing}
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
                  onChange={handleChange}
                  disabled={!isEditing}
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
                  onChange={handleChange}
                  disabled={!isEditing}
                />
              </div>
            </div>

            <div className="hp-form-group">
              <label>Employee ID <span>*</span></label>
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
              <label>Date of Birth <span>*</span></label>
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
              <label>Gender <span>*</span></label>
              <div className="hp-input-wrapper">
                <span>⚥</span>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  disabled={!isEditing}
                >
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
              disabled={!isEditing}
            >
              ▣ &nbsp; Save Changes
            </button>

            <button
              className="hp-cancel-btn"
              onClick={handleCancel}
              disabled={!isEditing}
            >
              Cancel
            </button>
          </div>
        </section>

        {/* Change Password */}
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
            />

            <PasswordField
              label="New Password"
              name="new"
              placeholder="Enter new password"
            />

            <PasswordField
              label="Confirm New Password"
              name="confirm"
              placeholder="Confirm new password"
            />
          </div>

          <button
            className="hp-change-password-btn"
            onClick={handleChangePassword}
          >
            🔒 &nbsp; Change Password
          </button>
        </section>

      </div>

      {message && (
        <div className="hp-message">
          {message}
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      {/* Account Information */}
      <section className="hp-account-panel">
        <h3 className="hp-panel-title">
          <span className="hp-title-icon">ⓘ</span>
          Account Information
        </h3>

        <div className="hp-account-info-grid">

          <div className="hp-info-item">
            <label>User Role</label>
            <strong>Channel Head</strong>
          </div>

          <div className="hp-info-item">
            <label>Account Status</label>
            <strong className="hp-info-active">
              <span>✓</span> Active
            </strong>
          </div>

          <div className="hp-info-item">
            <label>Account Created Date</label>
            <strong>▦ &nbsp; 10 Jan 2025</strong>
          </div>

          <div className="hp-info-item">
            <label>Last Login</label>
            <strong>◷ &nbsp; 24 Apr 2026, 11:45 AM</strong>
          </div>

          <div className="hp-info-item">
            <label>Registered Email</label>
            <strong>✉ &nbsp; {profile.email}</strong>
          </div>

        </div>
      </section>

    </div>
  );
}

export default HeadProfile;
