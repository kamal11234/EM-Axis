
import React, { useEffect, useState } from "react";
import "./HeadSetting.css";

const defaultSettings = {
  accountStatus: "Active",
  email: "neha.patil@emaxis.com",
  twoFactor: true,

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

function HeadSetting() {
  const [settings, setSettings] = useState(defaultSettings);
  const [savedMessage, setSavedMessage] = useState("");
  const [modal, setModal] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("emAxisHeadSettings");
      if (stored) {
        const parsed = JSON.parse(stored);

        setSettings({
          ...defaultSettings,
          ...parsed,
          notifications: {
            ...defaultSettings.notifications,
            ...(parsed.notifications || {}),
          },
        });
      }
    } catch (error) {
      console.error("Unable to load settings:", error);
    }
  }, []);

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

  const saveSettings = () => {
    try {
      localStorage.setItem("emAxisHeadSettings", JSON.stringify(settings));

      // Apply appearance preference to the document.
      document.documentElement.setAttribute(
        "data-theme",
        settings.theme === "Dark Mode" ? "dark" : "light"
      );

      setSavedMessage("Settings saved successfully!");
      setTimeout(() => setSavedMessage(""), 3500);
    } catch (error) {
      setSavedMessage("Unable to save settings. Please try again.");
    }
  };

  const resetSettings = () => {
    const confirmed = window.confirm(
      "Are you sure you want to reset all settings to default?"
    );

    if (!confirmed) return;

    setSettings(defaultSettings);
    localStorage.removeItem("emAxisHeadSettings");

    document.documentElement.setAttribute("data-theme", "light");
    setSavedMessage("Settings restored to default.");
    setTimeout(() => setSavedMessage(""), 3500);
  };

  const changeEmail = () => {
    if (!newEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      alert("Please enter a valid email address.");
      return;
    }

    updateSetting("email", newEmail.trim());
    setNewEmail("");
    setModal("");
    setSavedMessage("Email updated. Click Save Changes to save it.");
  };

  const changePassword = () => {
    if (password.length < 8) {
      alert("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    setPassword("");
    setConfirmPassword("");
    setModal("");
    alert(
      "Demo interface: Password change requires backend authentication. No password has been changed."
    );
  };

  const downloadAccountData = () => {
    const data = {
      account: "Channel Head",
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

      {/* SUCCESS MESSAGE */}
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
              <p className="hs-email-value">{settings.email}</p>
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
                ? "Your account security preference is enabled."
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
                    checked={settings.notifications[item.key]}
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

            <button className="hs-primary-btn" onClick={saveSettings}>
              ▣ Save Preferences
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
              onClick={() =>
                alert(
                  "Please use the existing Logout option in the sidebar to securely sign out."
                )
              }
            >
              → Logout
            </button>
          </div>

          <div className="hs-management-row">
            <span className="hs-row-icon red">▤</span>

            <div className="hs-row-info">
              <h3>Delete Account</h3>
              <p>Permanently delete your account.</p>
            </div>

            <button
              className="hs-danger-btn"
              onClick={() => setModal("delete")}
            >
              ▤ Delete Account
            </button>
          </div>
        </section>
      </div>

      {/* BOTTOM ACTIONS */}
      <div className="hs-bottom-actions">
        <button className="hs-primary-btn hs-save-btn" onClick={saveSettings}>
          ▣ Save Changes
        </button>

        <button className="hs-reset-btn" onClick={resetSettings}>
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
                <input type="email" value={settings.email} disabled />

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
                <p className="hs-demo-note">
                  Password updates require backend authentication.
                </p>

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
                  Continue
                </button>
              </div>
            )}

            {modal === "delete" && (
              <div className="hs-modal-body">
                <p className="hs-delete-warning">
                  Account deletion is a permanent action. This demo interface
                  cannot delete your actual account.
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
