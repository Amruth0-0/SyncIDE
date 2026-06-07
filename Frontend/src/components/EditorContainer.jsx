import { Editor } from "@monaco-editor/react"
import { Folder } from "lucide-react"

import { useAppContext } from "../context/AppContext"

function EditorContainer() {
  const {
    activeFileId,
    setIsAddingFile,
    handleEditorMount,
    theme
  } = useAppContext()

  return (
    <div className="flex-1 w-full bg-bg-primary relative min-h-0">
      {activeFileId ? (
        <Editor
          height="100%"
          theme={theme === "dark" ? "vs-dark" : "light"}
          options={{
            fontSize: 14,
            fontFamily: "'Fira Code', 'Courier New', Courier, monospace",
            minimap: { enabled: true },
            automaticLayout: true,
            padding: { top: 12, bottom: 12 },
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            renderLineHighlight: "all",
            tabSize: 2,
            scrollBeyondLastLine: false,
          }}
          onMount={handleEditorMount}
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center text-text-muted gap-3">
          <Folder size={48} className="text-text-muted/40 stroke-[1.5]" />
          <p className="text-sm font-medium">No files open in the workspace.</p>
          <button
            onClick={() => setIsAddingFile(true)}
            className="px-3.5 py-1.5 bg-bg-secondary border border-border-primary hover:border-indigo-500 text-text-secondary hover:text-text-primary rounded-lg text-xs font-medium transition-all cursor-pointer"
          >
            Create File
          </button>
        </div>
      )}
    </div>
  )
}

export default EditorContainer
