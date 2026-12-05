
import { useNavigate, useLocation } from "react-router-dom";
import Headnav from "../../components/headcomponent/headnav/Headnav";
import Headsidebar from "../../components/headcomponent/headsidebar/Headsidebar";
import "./HeadLayout.css";

function HeadLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const isDashboard = location.pathname === "/channel-head/dashboard";

  const handleBack = () => {
    if (window.history.length > 1 && location.key !== "default") {
      navigate(-1);
    } else {
      navigate("/channel-head/dashboard");
    }
  };

  return (
    <div className="head-layout">
      <Headnav />
      <Headsidebar />

      <main className="head-main">
        {!isDashboard && (
          <div className="page-back-arrow-wrapper">
            <button
              type="button"
              className="page-back-arrow"
              onClick={handleBack}
              aria-label="Go back"
              title="Go back"
            >
              ←
            </button>
          </div>
        )}

        {children}
      </main>
    </div>
  );
}

export default HeadLayout;
