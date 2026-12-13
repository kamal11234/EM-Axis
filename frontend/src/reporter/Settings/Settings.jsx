
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import "./settings.css";

const DEFAULT_SETTINGS = {
  language: "English",
  timezone: "Asia/Kolkata",
  theme: "Light",
  emailNotifications: true,
  newsUpdates: true,
  statusUpdates: true,
  announcements: false,
};

function Setting() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("reporterSettings")
      );

      if (saved) {
        setSettings({ ...DEFAULT_SETTINGS, ...saved });
      }
    } catch {
      setSettings(DEFAULT_SETTINGS);
    }
  }, []);

  const updateSetting = (key, value) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const saveSettings = () => {
    try {
      localStorage.setItem(
        "reporterSettings",
        JSON.stringify(settings)
      );
      toast.success("Settings saved successfully!");
    } catch (error) {
      console.error("Unable to save settings:", error);
      toast.error("Unable to save settings.");
    }
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.setItem(
      "reporterSettings",
      JSON.stringify(DEFAULT_SETTINGS)
    );
    toast.success("Settings restored to default!");
  };

  const Toggle = ({ checked, onChange }) => (
    <button
      type="button"
      className={`setting-toggle ${checked ? "active" : ""}`}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
    >
      <span />
    </button>
  );

  const SettingRow = ({
    icon,
    title,
    description,
    checked,
    onChange,
  }) => (
    <div className="setting-row">
      <div className="setting-row-left">
        <div className="setting-row-icon">{icon}</div>
        <div>
          <h4>{title}</h4>
          <p>{description}</p>
        </div>
      </div>

      <Toggle checked={checked} onChange={onChange} />
    </div>
  );

  return (
    <div className="reporter-settings">

      {/* PAGE HEADER */}
<div className="settings-header">
  <div className="settings-page-heading">

    <div className="settings-title-row">
      <div className="settings-heading-icon settings-page-icon">
        ⚙️
      </div>

      <h1>Settings</h1>
    </div>

    <p>
      Manage your account preferences and application settings.
    </p>

  </div>
</div>

      {/* SETTINGS CARDS */}
      <div className="settings-grid">

        {/* GENERAL SETTINGS */}
        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-heading-icon blue">
              <span>⚙</span>
            </div>

            <div>
              <h2>General Preferences</h2>
              <p>Customize your application experience.</p>
            </div>
          </div>

          <div className="settings-field">
            <label>Language</label>
            <select
              value={settings.language}
              onChange={(e) =>
                updateSetting("language", e.target.value)
              }
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Marathi">Marathi</option>
            </select>
          </div>

          <div className="settings-field">
            <label>Time Zone</label>
            <select
              value={settings.timezone}
              onChange={(e) =>
                updateSetting("timezone", e.target.value)
              }
            >
              <option value="Asia/Kolkata">
                India Standard Time (IST)
              </option>
              <option value="UTC">UTC</option>
              <option value="Asia/Dubai">Dubai Time</option>
            </select>
          </div>

          <div className="settings-field">
            <label>Appearance</label>
            <select
              value={settings.theme}
              onChange={(e) =>
                updateSetting("theme", e.target.value)
              }
            >
              <option value="Light">Light Mode</option>
              <option value="Dark">Dark Mode</option>
            </select>
          </div>
        </section>

        {/* NOTIFICATION SETTINGS */}
        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-heading-icon orange">
              <span>🔔</span>
            </div>

            <div>
              <h2>Notifications</h2>
              <p>Control the notifications you receive.</p>
            </div>
          </div>

          <SettingRow
            icon="✉"
            title="Email Notifications"
            description="Receive important updates through email."
            checked={settings.emailNotifications}
            onChange={(v) =>
              updateSetting("emailNotifications", v)
            }
          />

          <SettingRow
            icon="▤"
            title="News Updates"
            description="Get updates about your submitted news."
            checked={settings.newsUpdates}
            onChange={(v) =>
              updateSetting("newsUpdates", v)
            }
          />

          <SettingRow
            icon="✓"
            title="Status Updates"
            description="Know when your news status changes."
            checked={settings.statusUpdates}
            onChange={(v) =>
              updateSetting("statusUpdates", v)
            }
          />

          <SettingRow
            icon="♢"
            title="Announcements"
            description="Receive important platform announcements."
            checked={settings.announcements}
            onChange={(v) =>
              updateSetting("announcements", v)
            }
          />
        </section>

        {/* ACCOUNT INFORMATION */}
        <section className="settings-card account-card">
          <div className="settings-card-heading">
            <div className="settings-heading-icon purple">
              <span>♙</span>
            </div>

            <div>
              <h2>Account Information</h2>
              <p>Manage your reporter account.</p>
            </div>
          </div>

          <div className="account-info-box">
            <div className="account-info-symbol">✓</div>

            <div>
              <h4>Reporter Account</h4>
              <p>Your account is managed by Channel Head.</p>
            </div>
          </div>

          <div className="account-note">
            <span>ⓘ</span>
            <p>
              For account details and access-related changes,
              contact your administrator.
            </p>
          </div>
        </section>

      </div>

      {/* FOOTER ACTIONS */}
      <div className="settings-footer">
        <button
          type="button"
          className="reset-settings-btn"
          onClick={resetSettings}
        >
          Reset to Default
        </button>

        <button
          type="button"
          className="save-settings-btn"
          onClick={saveSettings}
        >
          <span>✓</span> Save Changes
        </button>
      </div>

    </div>
  );
}

export default Setting;
