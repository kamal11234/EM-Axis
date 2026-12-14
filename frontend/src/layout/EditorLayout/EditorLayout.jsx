
import { useLocation, useNavigate } from "react-router-dom";
import EditorNavbar from "../../components/editorcomponent/EditorNav/EditorNavbar";
import EditorSidebar from "../../components/editorcomponent/EditorSidebar/EditorSidebar";
import "./EditorLayout.css";

function EditorLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  // All possible Editor Dashboard routes
  const dashboardRoutes = [
    "/editor",
    "/editor/dashboard",
    "/editor-dashboard",
  ];

  const isDashboard = dashboardRoutes.includes(
    location.pathname.replace(/\/$/, "")
  );

  return (
    <div className="editor-layout">
      <EditorNavbar />
      <EditorSidebar />

      <main className="editor-main-content">
        {!isDashboard && (
          <button
            type="button"
            className="editor-back-button"
            onClick={() => navigate(-1)}
            title="Go Back"
            aria-label="Go Back"
          >
            &#8592;
          </button>
        )}

        {children}
      </main>
    </div>
  );
}

export default EditorLayout;
