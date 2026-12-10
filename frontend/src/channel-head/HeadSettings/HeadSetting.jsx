
import React, { useCallback, useEffect, useState } from "react";
import "./HeadSetting.css";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const defaultSettings = {
  twoFactor: false,
  notifications: {
    newNews: true,
    approval: true,
    rejection: true,
    published: true,
    reporterRegistration: true,
    billing: true,
    payment: true,
    system: true,
  },
  theme: "Light Mode",
  sidebar: "Expanded",
  language: "English",
};

const getUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
  } catch {
    return {};
  }
};

const getToken = () => {
  const user = getUser();
  return user.token || user.accessToken || user.data?.token || "";
};

function StatusBadge({ status }) {
  return (
    <span className={`hs-account-status ${String(status || "Active").toLowerCase()}`}>
      {status || "Active"}
    </span>
  );
}

function HeadSetting() {
  const [settings, setSettings] = useState(defaultSettings);
  const [profile, setProfile] = useState(getUser());
  const [savedMessage, setSavedMessage] = useState("");
  const [modal, setModal] = useState("");

  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Channel Head registration code states
  const [registrationCode, setRegistrationCode] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);
  const [codeMessage, setCodeMessage] = useState("");
  const [codeError, setCodeError] = useState("");

  const email = profile.email || profile.user?.email || "";
  const accountStatus =
    profile.account_status || profile.status || "Active";

  const request = useCallback(async (endpoint, options = {}) => {
    const token = getToken();

    if (!token) {
      throw new Error("Login session expired. Please login again.");
    }

    const response = await fetch(`${API}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || data.error || "Something went wrong."
      );
    }

    return data;
  }, []);

  // Load actual profile and saved settings
  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const user = getUser();
      setProfile(user);

      // Existing Channel Head profile endpoint
      const profileResponse = await request(
        `/channel-head/profile/${user.id}`
      );

      const actualProfile =
        profileResponse.profile ||
        profileResponse.user ||
        profileResponse.data ||
        profileResponse;

      setProfile((previous) => ({
        ...previous,
        ...actualProfile,
      }));

      // Settings endpoint
      const settingsResponse = await request(
        `/channel-head/settings`
      );

      const actualSettings =
        settingsResponse.settings ||
        settingsResponse.data ||
        settingsResponse;

      setSettings((previous) => ({
        ...previous,
        ...actualSettings,
        notifications: {
          ...previous.notifications,
          ...(actualSettings.notifications || {}),
        },
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSetting = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));
    setSavedMessage("");
  };

  const updateNotification = (key) => {
    setSettings((previous) => ({
      ...previous,
      notifications: {
        ...previous.notifications,
        [key]: !previous.notifications[key],
      },
    }));
    setSavedMessage("");
  };

  // Save preferences to backend
  const saveSettings = async () => {
    setSaving(true);
    setSavedMessage("");
    setError("");

    try {
      await request("/channel-head/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });

      document.documentElement.setAttribute(
        "data-theme",
        settings.theme === "Dark Mode" ? "dark" : "light"
      );

      setSavedMessage("Settings saved successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const resetSettings = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to reset all settings to default?"
    );

    if (!confirmed) return;

    setSettings(defaultSettings);

    setSaving(true);
    setError("");

    try {
      await request("/channel-head/settings", {
        method: "PUT",
        body: JSON.stringify(defaultSettings),
      });

      document.documentElement.setAttribute("data-theme", "light");
      setSavedMessage("Settings restored to default.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Generate new Channel Head registration code
  const generateRegistrationCode = async () => {
    const confirmed = window.confirm(
      "Generate a new Channel Head registration code? Any previous unused code will become invalid."
    );

    if (!confirmed) return;

    setGeneratingCode(true);
    setRegistrationCode("");
    setCodeMessage("");
    setCodeError("");

    try {
      const response = await request(
        "/channel-head/generate-registration-code",
        {
          method: "POST",
        }
      );

      if (!response.registration_code) {
        throw new Error("Registration code was not received.");
      }

      setRegistrationCode(response.registration_code);
      setCodeMessage(
        "Registration code generated successfully. It is valid for 15 minutes."
      );
    } catch (err) {
      setCodeError(err.message);
    } finally {
      setGeneratingCode(false);
    }
  };

  // Copy registration code
  const copyRegistrationCode = async () => {
    try {
      await navigator.clipboard.writeText(registrationCode);
      setCodeMessage("Registration code copied successfully!");
      setCodeError("");
    } catch {
      setCodeError(
        "Unable to copy code. Please copy it manually."
      );
    }
  };

  // Change email through backend
  const changeEmail = async () => {
    if (
      !newEmail.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)
    ) {
      alert("Please enter a valid email address.");
      return;
    }

    try {
      await request("/channel-head/profile/email", {
        method: "PUT",
        body: JSON.stringify({
          email: newEmail.trim(),
        }),
      });

      setProfile((previous) => ({
        ...previous,
        email: newEmail.trim(),
      }));

      const user = getUser();
      const updatedUser = {
        ...user,
        email: newEmail.trim(),
      };

      sessionStorage.setItem(
        "emAxisUser",
        JSON.stringify(updatedUser)
      );

      setNewEmail("");
      setModal("");
      setSavedMessage("Email updated successfully.");
    } catch (err) {
      alert(err.message);
    }
  };

  // Change password through backend
  const changePassword = async () => {
    if (password.length < 8) {
      alert("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    try {
      await request("/channel-head/profile/change-password", {
        method: "PUT",
        body: JSON.stringify({
          newPassword: password,
          confirmPassword,
        }),
      });

      setPassword("");
      setConfirmPassword("");
      setModal("");
      setSavedMessage("Password changed successfully.");
    } catch (err) {
      alert(err.message);
    }
  };

  const downloadAccountData = () => {
    const data = {
      account: profile,
      settings,
      downloadedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "EM-AXIS-Account-Settings.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const notificationItems = [
    {
      key: "newNews",
      icon: "▤",
      title: "New News Submission Notifications",
      description: "Get notified whenever reporters submit new news.",
      color: "blue",
    },
    {
      key: "approval",
      icon: "✓",
      title: "News Approval Notifications",
      description: "Receive updates when news gets approved.",
      color: "green",
    },
    {
      key: "rejection",
      icon: "×",
      title: "News Rejection Notifications",
      description: "Receive updates about rejected news.",
      color: "red",
    },
    {
      key: "published",
      icon: "⚑",
      title: "News Published Notifications",
      description: "Get notified when news is published.",
      color: "mint",
    },
    {
      key: "reporterRegistration",
      icon: "♟",
      title: "Reporter Registration Notifications",
      description: "Get updates about new reporter registrations.",
      color: "blue",
    },
    {
      key: "billing",
      icon: "▣",
      title: "Billing Notifications",
      description: "Receive monthly billing and invoice updates.",
      color: "purple",
    },
    {
      key: "payment",
      icon: "₹",
      title: "Payment Notifications",
      description: "Get payment completed, pending and due alerts.",
      color: "green",
    },
    {
      key: "system",
      icon: "⚙",
      title: "System Notifications",
      description: "Receive important application and security updates.",
      color: "blue",
    },
  ];

  const closeModal = () => {
    setModal("");
    setNewEmail("");
    setPassword("");
    setConfirmPassword("");
  };

  return (
    <div className="head-setting-page">
      {/* PAGE HEADER */}
      <div className="hs-page-heading">
        <div className="hs-heading-icon">⚙</div>

        <div className="hs-heading-content">
          <h1>Settings</h1>
          <p>Manage your account preferences and application settings.</p>
        </div>
      </div>

      {loading && (
        <div className="hs-message">
          Loading account settings...
        </div>
      )}

      {error && (
        <div className="hs-message">
          <span>!</span>
          {error}
          <button type="button" onClick={fetchSettings}>
            Retry
          </button>
        </div>
      )}

      {savedMessage && (
        <div className="hs-message">
          <span>✓</span>
          {savedMessage}
        </div>
      )}

      {/* TOP SETTINGS GRID */}
      <div className="hs-top-grid">
        {/* ACCOUNT SETTINGS */}
        <section className="hs-card hs-account-card">
          <div className="hs-card-heading">
            <span className="hs-section-icon blue">⬟</span>
            <div>
              <h2>Account Settings</h2>
              <p>Manage your account information and security.</p>
            </div>
          </div>

          <div className="hs-setting-row hs-email-row">
            <span className="hs-row-icon blue">✉</span>

            <div className="hs-row-info">
              <h3>Account Email</h3>
              <p className="hs-email-value">
                {email || "Email not available"}
              </p>
            </div>

            <button
              className="hs-outline-btn"
              onClick={() => setModal("email")}
            >
              ✎ Change Email
            </button>
          </div>

          <div className="hs-setting-row">
            <span className="hs-row-icon blue">♙</span>

            <div className="hs-row-info">
              <h3>Account Status</h3>
              <p>
                Current account status:{" "}
                <StatusBadge status={accountStatus} />
              </p>
            </div>
          </div>

          {/* CHANNEL HEAD REPLACEMENT */}
          <div className="hs-setting-row hs-channel-replacement-row">
            <span className="hs-row-icon blue">🔑</span>

            <div className="hs-row-info">
              <h3>Channel Head Replacement</h3>
              <p>
                Generate a one-time registration code for the next
                Channel Head.
              </p>
            </div>

            <button
              type="button"
              className="hs-outline-btn"
              onClick={generateRegistrationCode}
              disabled={generatingCode}
            >
              {generatingCode ? "Generating..." : "Generate New Code"}
            </button>
          </div>

          {codeError && (
            <div className="hs-message">
              <span>!</span>
              {codeError}
            </div>
          )}

          {registrationCode && (
            <div
              style={{
                background: "#f0f5ff",
                border: "1px solid #c6d8ff",
                borderRadius: "10px",
                padding: "16px",
                margin: "12px 0",
              }}
            >
              <h3
                style={{
                  marginBottom: "10px",
                  color: "#1b50b0",
                }}
              >
                New Channel Head Registration Code
              </h3>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <code
                  style={{
                    background: "#fff",
                    padding: "10px",
                    borderRadius: "6px",
                    overflowWrap: "anywhere",
                    flex: "1",
                    color: "#222",
                  }}
                >
                  {registrationCode}
                </code>

                <button
                  type="button"
                  className="hs-primary-btn"
                  onClick={copyRegistrationCode}
                >
                  Copy Code
                </button>
              </div>

              <p style={{ marginTop: "10px", color: "#555" }}>
                This code expires in 15 minutes and can only be used once.
              </p>
            </div>
          )}

          {codeMessage && (
            <div className="hs-message">
              <span>✓</span>
              {codeMessage}
            </div>
          )}

          <div className="hs-setting-row">
            <span className="hs-row-icon blue">♙</span>

            <div className="hs-row-info">
              <h3>Change Password</h3>
              <p>Update your password regularly for security.</p>
            </div>

            <button
              className="hs-outline-btn"
              onClick={() => setModal("password")}
            >
              ♙ Change Password
            </button>
          </div>

          <div className="hs-setting-row">
            <span className="hs-row-icon green">⬟</span>

            <div className="hs-row-info">
              <h3>Two-Factor Authentication</h3>
              <p>Add an extra layer of security to your account.</p>
            </div>

            <label className="hs-switch">
              <input
                type="checkbox"
                checked={settings.twoFactor}
                onChange={() =>
                  updateSetting("twoFactor", !settings.twoFactor)
                }
              />
              <span className="hs-switch-slider" />
            </label>
          </div>

          <div className="hs-security-note">
            <span>ⓘ</span>
            <p>
              {settings.twoFactor
                ? "Your two-factor authentication preference is enabled."
                : "Two-factor authentication preference is currently disabled."}
            </p>
          </div>
        </section>

        {/* NOTIFICATION PREFERENCES */}
        <section className="hs-card hs-notification-card">
          <div className="hs-card-heading">
            <span className="hs-section-icon blue">♟</span>
            <div>
              <h2>Notification Preferences</h2>
              <p>Choose which updates you want to receive.</p>
            </div>
          </div>

          <div className="hs-notification-list">
            {notificationItems.map((item) => (
              <div className="hs-notification-row" key={item.key}>
                <span className={`hs-row-icon ${item.color}`}>
                  {item.icon}
                </span>

                <div className="hs-row-info">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>

                <label className="hs-switch">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.notifications[item.key])}
                    onChange={() => updateNotification(item.key)}
                  />
                  <span className="hs-switch-slider" />
                </label>
              </div>
            ))}
          </div>

          <div className="hs-notification-footer">
            <span>
              {Object.values(settings.notifications).filter(Boolean).length} of{" "}
              {notificationItems.length} notifications enabled
            </span>

            <button
              className="hs-primary-btn"
              onClick={saveSettings}
              disabled={saving}
            >
              {saving ? "Saving..." : "▣ Save Preferences"}
            </button>
          </div>
        </section>
      </div>

      {/* BOTTOM SETTINGS GRID */}
      <div className="hs-bottom-grid">
        {/* APPEARANCE */}
        <section className="hs-card hs-appearance-card">
          <div className="hs-card-heading">
            <span className="hs-section-icon yellow">☼</span>
            <div>
              <h2>Appearance Settings</h2>
              <p>Personalize how your dashboard looks.</p>
            </div>
          </div>

          <div className="hs-appearance-row">
            <span className="hs-row-icon yellow">☼</span>

            <div className="hs-row-info">
              <h3>Theme</h3>
              <p>Choose your preferred dashboard appearance.</p>
            </div>

            <select
              value={settings.theme}
              onChange={(e) => updateSetting("theme", e.target.value)}
            >
              <option>Light Mode</option>
              <option>Dark Mode</option>
            </select>
          </div>

          <div className="hs-appearance-row">
            <span className="hs-row-icon blue">◧</span>

            <div className="hs-row-info">
              <h3>Sidebar Preference</h3>
              <p>Choose your sidebar display preference.</p>
            </div>

            <select
              value={settings.sidebar}
              onChange={(e) => updateSetting("sidebar", e.target.value)}
            >
              <option>Expanded</option>
              <option>Collapsed</option>
            </select>
          </div>

          <div className="hs-appearance-row">
            <span className="hs-row-icon blue">◎</span>

            <div className="hs-row-info">
              <h3>Interface Language</h3>
              <p>Select your preferred interface language.</p>
            </div>

            <select
              value={settings.language}
              onChange={(e) => updateSetting("language", e.target.value)}
            >
              <option>English</option>
              <option>Hindi</option>
              <option>Marathi</option>
            </select>
          </div>
        </section>

        {/* ACCOUNT MANAGEMENT */}
        <section className="hs-card hs-management-card">
          <div className="hs-card-heading">
            <span className="hs-section-icon blue">⚙</span>
            <div>
              <h2>Account Management</h2>
              <p>Manage your account data and access.</p>
            </div>
          </div>

          <div className="hs-management-row">
            <span className="hs-row-icon blue">⇩</span>

            <div className="hs-row-info">
              <h3>Download Account Data</h3>
              <p>Get a copy of your account preferences.</p>
            </div>

            <button
              className="hs-outline-btn"
              onClick={downloadAccountData}
            >
              ⇩ Download
            </button>
          </div>

          <div className="hs-management-row">
            <span className="hs-row-icon blue">⇥</span>

            <div className="hs-row-info">
              <h3>Logout from Account</h3>
              <p>Sign out from your account.</p>
            </div>

            <button
              className="hs-outline-btn"
              onClick={() => {
                window.location.href = "/login";
              }}
            >
              → Logout
            </button>
          </div>

          <div className="hs-management-row">
            <span className="hs-row-icon red">▤</span>

            <div className="hs-row-info">
              <h3>Delete Account</h3>
              <p>Contact your administrator to manage account access.</p>
            </div>

            <button
              className="hs-danger-btn"
              onClick={() =>
                alert("Please contact your administrator for account deletion.")
              }
            >
              ▤ Delete Account
            </button>
          </div>
        </section>
      </div>

      {/* BOTTOM ACTIONS */}
      <div className="hs-bottom-actions">
        <button
          className="hs-primary-btn hs-save-btn"
          onClick={saveSettings}
          disabled={saving}
        >
          {saving ? "Saving..." : "▣ Save Changes"}
        </button>

        <button
          className="hs-reset-btn"
          onClick={resetSettings}
          disabled={saving}
        >
          ↻ Reset to Default
        </button>
      </div>

      {/* MODALS */}
      {modal && (
        <div className="hs-modal-overlay" onClick={closeModal}>
          <div
            className="hs-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hs-modal-header">
              <h2>
                {modal === "email" && "Change Email Address"}
                {modal === "password" && "Change Password"}
                {modal === "delete" && "Delete Account"}
              </h2>

              <button onClick={closeModal}>×</button>
            </div>

            {modal === "email" && (
              <div className="hs-modal-body">
                <label>Current Email</label>
                <input type="email" value={email} disabled />

                <label>New Email Address</label>
                <input
                  type="email"
                  placeholder="Enter new email address"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />

                <button className="hs-primary-btn" onClick={changeEmail}>
                  Update Email
                </button>
              </div>
            )}

            {modal === "password" && (
              <div className="hs-modal-body">
                <label>New Password</label>
                <input
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

                <label>Confirm Password</label>
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />

                <button className="hs-primary-btn" onClick={changePassword}>
                  Update Password
                </button>
              </div>
            )}

            {modal === "delete" && (
              <div className="hs-modal-body">
                <p className="hs-delete-warning">
                  Account deletion must be handled by an authorized administrator.
                </p>

                <button className="hs-danger-btn" onClick={closeModal}>
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default HeadSetting;
