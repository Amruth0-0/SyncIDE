import { useEffect, useRef } from "react"
import { Editor } from "@monaco-editor/react"
import { Folder } from "lucide-react"
import * as Y from "yjs"

import { useAppContext } from "../context/AppContext"

function EditorContainer() {
  const {
    activeFileId,
    setIsAddingFile,
    handleEditorMount,
    theme,
    lineComments,
    addLineComment,
    ydoc
  } = useAppContext()

  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const commentDecorationsRef = useRef([])
  const activeFileIdRef = useRef(activeFileId)

  // Keep activeFileId ref in sync for use inside Monaco callbacks
  useEffect(() => {
    activeFileIdRef.current = activeFileId
  }, [activeFileId])

  const onMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    handleEditorMount(editor, monaco)

    // Right-click context menu: "Add Comment to Line"
    editor.addAction({
      id: "add-line-comment",
      label: "💬 Add Comment to Line",
      contextmenuGroupId: "1_modification",
      contextmenuOrder: 1.5,
      run: (ed) => {
        const position = ed.getPosition()
        if (!position || !activeFileIdRef.current) return
        const text = prompt(`Add comment for line ${position.lineNumber}:`)
        if (text && text.trim()) {
          addLineComment(activeFileIdRef.current, position.lineNumber, text)
        }
      }
    })
  }

  // Render gutter decorations for comments on the active file
  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco || !activeFileId) return

    const model = editor.getModel()
    if (!model) return

    const updateDecorations = () => {
      const fileComments = lineComments.filter((c) => c.fileId === activeFileId)

      const newDecorations = []
      for (const comment of fileComments) {
        let resolvedLine = null
        if (comment.relativePos) {
          try {
            const relPos = Y.createRelativePositionFromJSON(JSON.parse(comment.relativePos))
            const absPos = Y.createAbsolutePositionFromRelativePosition(relPos, ydoc)
            if (absPos) {
              const pos = model.getPositionAt(absPos.index)
              resolvedLine = pos.lineNumber
            }
          } catch (err) {
            console.error("Error resolving comment relative position:", err)
          }
        } else {
          resolvedLine = comment.lineNumber
        }

        if (resolvedLine !== null) {
          newDecorations.push({
            range: new monaco.Range(resolvedLine, 1, resolvedLine, 1),
            options: {
              isWholeLine: false,
              glyphMarginClassName: comment.resolved ? "comment-glyph-resolved" : "comment-glyph-active",
              glyphMarginHoverMessage: {
                value: `**${comment.author}** — ${comment.text}${comment.resolved ? " *(Resolved)*" : ""}`
              }
            }
          })
        }
      }

      commentDecorationsRef.current = editor.deltaDecorations(
        commentDecorationsRef.current,
        newDecorations
      )
    }

    updateDecorations()

    // Redraw decorations whenever model content changes
    const contentChangeListener = model.onDidChangeContent(updateDecorations)

    return () => {
      contentChangeListener.dispose()
    }
  }, [lineComments, activeFileId, ydoc])

  // Notify AppContext when Editor unmounts to clear disposed references
  useEffect(() => {
    return () => {
      handleEditorMount(null, null)
      editorRef.current = null
      monacoRef.current = null
    }
  }, [handleEditorMount])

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
            glyphMargin: true,
          }}
          onMount={onMount}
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
