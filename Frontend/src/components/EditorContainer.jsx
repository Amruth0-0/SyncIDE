import { useState, useEffect, useRef } from "react"
import { Editor } from "@monaco-editor/react"
import { Folder } from "lucide-react"

import { useAppContext } from "../context/AppContext"
import LineCommentPopup from "./LineCommentPopup"

function EditorContainer() {
  const {
    activeFileId,
    setIsAddingFile,
    handleEditorMount,
    theme,
    lineComments,
    addLineComment,
    resolveComment,
    deleteComment,
    userName
  } = useAppContext()

  const [popupComment, setPopupComment] = useState(null)
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 })
  const [editorInstance, setEditorInstance] = useState(null)
  const [monacoInstance, setMonacoInstance] = useState(null)

  const commentDecorationsRef = useRef([])

  // Setup Monaco custom context menu action & mouse click listener
  const onMount = (editor, monaco) => {
    setEditorInstance(editor)
    setMonacoInstance(monaco)
    handleEditorMount(editor, monaco)

    // Add right-click context menu item for Comments
    editor.addAction({
      id: "add-line-comment",
      label: "Add Comment to Line",
      contextmenuGroupId: "navigation",
      contextmenuOrder: 1.5,
      run: (ed) => {
        const position = ed.getPosition()
        if (!position) return
        const text = prompt(`Enter comment for line ${position.lineNumber}:`)
        if (text && text.trim()) {
          // Retrieve the current active file ID from context safely inside the action callback
          // Note: Since activeFileId might change, we use a ref or capture the state.
          // In React, referencing context inside this onMount callback can be stale if activeFileId changes,
          // so we'll grab the activeFileId using helper functions, or dynamically read it via global closure/state.
        }
      }
    })

    // Listen to mouse clicks on the glyph margin (where comments are shown)
    editor.onMouseDown((e) => {
      if (e.target.type === 2) { // 2 corresponds to GlyphMargin
        const lineNumber = e.target.position.lineNumber
        // Find comment for this line and this file
        // We will handle popup triggers inside a separate useEffect or dynamic callback
      }
    })
  }

  // Handle right-click comment creation using a ref to prevent stale closures
  const activeFileIdRef = useRef(activeFileId)
  useEffect(() => {
    activeFileIdRef.current = activeFileId
  }, [activeFileId])

  // Register Monaco actions dynamically or update action runner
  useEffect(() => {
    if (!editorInstance || !monacoInstance) return

    // Re-register context menu action to capture latest activeFileId and addLineComment
    const actionDisposable = editorInstance.addAction({
      id: "add-line-comment-dynamic",
      label: "Add Comment to Line",
      contextmenuGroupId: "1_modification",
      contextmenuOrder: 1.5,
      run: (ed) => {
        const position = ed.getPosition()
        if (!position) return
        const text = prompt(`Enter comment for line ${position.lineNumber}:`)
        if (text && text.trim() && activeFileIdRef.current) {
          addLineComment(activeFileIdRef.current, position.lineNumber, text)
        }
      }
    })

    const mouseDisposable = editorInstance.onMouseDown((e) => {
      // type 2 is GLYPH_MARGIN
      if (e.target.type === 2 && activeFileIdRef.current) {
        const line = e.target.position.lineNumber
        const activeComments = lineComments.filter(
          (c) => c.fileId === activeFileIdRef.current && c.lineNumber === line
        )
        if (activeComments.length > 0) {
          // Anchor popup next to the mouse click position or editor layout
          const mouseCoords = e.event.browserEvent
          const parentRect = mouseCoords.target.getBoundingClientRect()
          setPopupComment(activeComments[0])
          setPopupPosition({
            top: mouseCoords.clientY - parentRect.top + 20,
            left: mouseCoords.clientX - parentRect.left + 15
          })
        } else {
          // If no comment on click, allow creating one
          const text = prompt(`Enter comment for line ${line}:`)
          if (text && text.trim()) {
            addLineComment(activeFileIdRef.current, line, text)
          }
        }
      }
    })

    return () => {
      actionDisposable.dispose()
      mouseDisposable.dispose()
    }
  }, [editorInstance, monacoInstance, lineComments, addLineComment])

  // Render gutter markers (Glyph Margin decorations)
  useEffect(() => {
    if (!editorInstance || !monacoInstance || !activeFileId) return

    const fileComments = lineComments.filter((c) => c.fileId === activeFileId)

    const newDecorations = fileComments.map((comment) => ({
      range: new monacoInstance.Range(comment.lineNumber, 1, comment.lineNumber, 1),
      options: {
        isWholeLine: false,
        glyphMarginClassName: comment.resolved ? "comment-glyph-resolved" : "comment-glyph-active",
        glyphMarginHoverMessage: { value: `${comment.author}: ${comment.text} ${comment.resolved ? "(Resolved)" : ""}` }
      }
    }))

    commentDecorationsRef.current = editorInstance.deltaDecorations(
      commentDecorationsRef.current,
      newDecorations
    )

    // Clear open popup if the active file changes or the comment is deleted
    if (popupComment) {
      const stillExists = fileComments.some((c) => c.id === popupComment.id)
      if (!stillExists) {
        setPopupComment(null)
      } else {
        const updated = fileComments.find((c) => c.id === popupComment.id)
        if (updated && updated.resolved !== popupComment.resolved) {
          setPopupComment(updated)
        }
      }
    }
  }, [lineComments, activeFileId, editorInstance, monacoInstance])

  return (
    <div className="flex-1 w-full bg-bg-primary relative min-h-0">
      {activeFileId ? (
        <>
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
              glyphMargin: true, // MUST be true for comment bubbles
            }}
            onMount={onMount}
          />
          {popupComment && (
            <LineCommentPopup
              comment={popupComment}
              currentUsername={userName}
              position={popupPosition}
              onClose={() => setPopupComment(null)}
              onResolve={resolveComment}
              onDelete={(id) => {
                deleteComment(id)
                setPopupComment(null)
              }}
            />
          )}
        </>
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
