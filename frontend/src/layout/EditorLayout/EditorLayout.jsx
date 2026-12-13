
import EditorNavbar from "../../components/editorcomponent/EditorNav/EditorNavbar";
import EditorSidebar from "../../components/editorcomponent/EditorSidebar/EditorSidebar";
import "./EditorLayout.css";

function EditorLayout({ children }) {
  return (
    <div className="editor-layout">
      <EditorNavbar />
      <EditorSidebar />

      <main
        className="editor-main-content"
        style={{
          paddingTop: "76px",
          boxSizing: "border-box",
        }}
      >
        {children}
      </main>
    </div>
  );
}

export default EditorLayout;
