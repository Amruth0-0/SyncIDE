import { Editor } from "@monaco-editor/react"
import { Folder } from "lucide-react"

function EditorContainer({
  activeFileId,
  setIsAddingFile,
  handleEditorMount
}) {
  return (
    <div className="flex-1 w-full bg-slate-950 relative min-h-0">
      {activeFileId ? (
        <Editor
          height="100%"
          theme="vs-dark"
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
        <div className="h-full w-full flex flex-col items-center justify-center text-slate-500 gap-3">
          <Folder size={48} className="text-slate-800 stroke-[1.5]" />
          <p className="text-sm font-medium">No files open in the workspace.</p>
          <button
            onClick={() => setIsAddingFile(true)}
            className="px-3.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100 rounded-lg text-xs font-medium transition-all cursor-pointer"
          >
            Create File
          </button>
        </div>
      )}
    </div>
  )
}

export default EditorContainer
