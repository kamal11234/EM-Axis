
import {
  Routes,
  Route,
  Navigate,
  BrowserRouter,
} from "react-router-dom";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Login and Register
import Login from "./pages/Login";
import Register from "./pages/Register";

// Reporter pages
import Dashboard from "./reporter/Dashboard/Dashboard";
import CheckNewsStatus from "./reporter/CheckNewsStatus/CheckNewsStatus";
import TotalNews from "./reporter/TotalNews/TotalNews";
import Draft from "./reporter/draft/Draft";
import Notification from "./reporter/Notifications/Notifications";
import Profile from "./reporter/Profile/Profile";
import Settings from "./reporter/Settings/Settings";
import CreateNews from "./reporter/CreateNews/CreateNews";
import NewsWorkspace from "./reporter/NewsWorkspace/NewsWorkspace";
import MyNews from "./reporter/mynews/Mynews";
import MyBilling from "./reporter/MyBilling/MyBilling";

// Reporter layout
import DashboardLayout from "./layout/DashboardLayout/DashboardLayout";

// Editor layout
import EditorLayout from "./layout/EditorLayout/EditorLayout";

// Channel Head layout
import HeadLayout from "./layout/HeadLayout/HeadLayout";

// Editor pages
import EditorDashboard from "./editor/EditorDashboard/EditorDashboard.jsx";
import AllNews from "./editor/AllNews/AllNews.jsx";
import AllReporter from "./editor/AllReporter/AllReporter";
import ReporterProfile from "./editor/ReporterProfile/ReporterProfile";
import Notifications from "./editor/Notifications/Notifications.jsx";
import EditorProfile from "./editor/Profile/EditorProfile.jsx";
import NewsReview from "./editor/NewsReview/NewsReview.jsx";
import EditorSettings from "./editor/Settings/Settings.jsx";

// Channel Head pages
import HeadDashboard from "./channel-head/headdashboard/Headdashboard.jsx";
import Payment from "./channel-head/payment/Payment.jsx";
import ChannelHeadAllNews from "./channel-head/All news/AllNews.jsx";
import Reporters from "./channel-head/reporters/Reporters";
import Editors from "./channel-head/editors/Editors";
import HeadNotification from "./channel-head/HeadNotification/HeadNotification.jsx";
import HeadProfile from "./channel-head/head profile/HeadProfile.jsx";
import HeadSetting from "./channel-head/HeadSettings/HeadSetting.jsx";
import Billing from "./channel-head/billing/Billing.jsx";
import ReportsAnalytics from "./channel-head/reports analytics/ReportsAnalytics.jsx";
import ChannelHeadReporterProfile from "./channel-head/reporters/ReporterProfile";
import ChannelHeadEditorProfile from "./channel-head/editors/EditorProfile";

import "./theme.css";
import { ThemeProvider } from "./context/ThemeContext";

// NORMALIZE USER ROLE
function normalizeRole(role) {
  const value = String(role || "")
    .toLowerCase()
    .replace(/[\s_-]/g, "");

  if (value === "reporter") return "reporter";
  if (value === "editor") return "editor";
  if (value === "channelhead") return "channel_head";

  return "";
}

// GET ROLE DASHBOARD
function getRoleHome(role) {
  switch (role) {
    case "reporter":
      return "/dashboard";

    case "editor":
      return "/editor-dashboard";

    case "channel_head":
      return "/channel-head/dashboard";

    default:
      return "/";
  }
}

// ROLE PROTECTION
function RoleGuard({ allowedRole, children }) {
  let user = null;

  try {
    const storedUser = sessionStorage.getItem("emAxisUser");

    if (storedUser) {
      user = JSON.parse(storedUser);
    }
  } catch (error) {
    console.error("Unable to read logged-in user:", error);
  }

  const role = normalizeRole(
    user?.role ??
    user?.user?.role ??
    user?.data?.role
  );

  if (!user || !role) {
    return <Navigate to="/" replace />;
  }

  if (role !== allowedRole) {
    return <Navigate to={getRoleHome(role)} replace />;
  }

  return children;
}

// REPORTER ROUTE HELPER
function ReporterRoute({ children }) {
  return (
    <RoleGuard allowedRole="reporter">
      <DashboardLayout>
        {children}
      </DashboardLayout>
    </RoleGuard>
  );
}

// EDITOR ROUTE HELPER
function EditorRoute({ children }) {
  return (
    <RoleGuard allowedRole="editor">
      <EditorLayout>
        {children}
      </EditorLayout>
    </RoleGuard>
  );
}

// CHANNEL HEAD ROUTE HELPER
function ChannelHeadRoute({ children }) {
  return (
    <RoleGuard allowedRole="channel_head">
      <HeadLayout>
        {children}
      </HeadLayout>
    </RoleGuard>
  );
}

// MAIN APP
function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ToastContainer
          position="top-right"
          autoClose={3000}
          theme="light"
          newestOnTop
          pauseOnHover
        />

        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* REPORTER MODULE */}
          <Route
            path="/dashboard"
            element={
              <ReporterRoute>
                <Dashboard />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/my-news"
            element={
              <ReporterRoute>
                <MyNews />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/create-news"
            element={
              <ReporterRoute>
                <CreateNews />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/check-news-status"
            element={
              <ReporterRoute>
                <CheckNewsStatus />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/total-news"
            element={
              <ReporterRoute>
                <TotalNews />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/draft"
            element={
              <ReporterRoute>
                <Draft />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/notifications"
            element={
              <ReporterRoute>
                <Notification />
              </ReporterRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ReporterRoute>
                <Profile />
              </ReporterRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ReporterRoute>
                <Settings />
              </ReporterRoute>
            }
          />

          <Route
            path="/reporter/news-workspace"
            element={
              <ReporterRoute>
                <NewsWorkspace />
              </ReporterRoute>
            }
          />

          <Route
  path="/reporter/my-billing"
  element={
    <ReporterRoute>
      <MyBilling />
    </ReporterRoute>
  }
/>

          {/* EDITOR MODULE */}
          <Route
            path="/editor-dashboard"
            element={
              <EditorRoute>
                <EditorDashboard />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/all-news"
            element={
              <EditorRoute>
                <AllNews />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/reporters"
            element={
              <EditorRoute>
                <AllReporter />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/notifications"
            element={
              <EditorRoute>
                <Notifications />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/reporter-profile"
            element={
              <EditorRoute>
                <ReporterProfile />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/profile"
            element={
              <EditorRoute>
                <EditorProfile />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/settings"
            element={
              <EditorRoute>
                <EditorSettings />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/news-review"
            element={
              <EditorRoute>
                <NewsReview />
              </EditorRoute>
            }
          />

          <Route
            path="/editor/my-billing"
            element={
              <EditorRoute>
                <MyBilling />
              </EditorRoute>
            }
          />

          {/* CHANNEL HEAD MODULE */}

          <Route
            path="/channel-head/dashboard"
            element={
              <ChannelHeadRoute>
                <HeadDashboard />
              </ChannelHeadRoute>
            }
          />

          <Route
            path="/channel-head/all-news"
            element={
              <ChannelHeadRoute>
                <ChannelHeadAllNews />
              </ChannelHeadRoute>
            }
          />

          <Route
            path="/channel-head/billing"
            element={
              <ChannelHeadRoute>
                <Billing />
              </ChannelHeadRoute>
            }
          />


         <Route
        path="/channel-head/reporters"
        element={
          <ChannelHeadRoute>
            <Reporters />
          </ChannelHeadRoute>
        }
      />

        <Route
        path="/channel-head/reporters/:id"
        element={
          <ChannelHeadRoute>
            <ChannelHeadReporterProfile />
          </ChannelHeadRoute>
        }
      />


        <Route
            path="/channel-head/editors"
            element={
              <ChannelHeadRoute>
                <Editors />
              </ChannelHeadRoute>
            }
          />
          <Route
          path="/channel-head/editors/:id"
          element={
            <ChannelHeadRoute>
              <ChannelHeadEditorProfile />
            </ChannelHeadRoute>
          }
         />

          <Route
              path="/channel-head/notifications"
              element={
                <ChannelHeadRoute>
                  <HeadNotification />
                </ChannelHeadRoute>
              }
              />

              <Route
                path="/channel-head/profile"
                element={
                  <ChannelHeadRoute>
                    <HeadProfile />
                  </ChannelHeadRoute>
                }
              />

              <Route
          path="/channel-head/settings"
          element={
            <ChannelHeadRoute>
              <HeadSetting />
            </ChannelHeadRoute>
          }
        />

        <Route
          path="/channel-head/payment"
          element={
            <ChannelHeadRoute>
              <Payment/>
            </ChannelHeadRoute>
          }
        />

        <Route
          path="/channel-head/reports-analytics"
          element={
            <ChannelHeadRoute>
              <ReportsAnalytics />
            </ChannelHeadRoute>
          }
        />



          {/* UNKNOWN ROUTES */}
          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
