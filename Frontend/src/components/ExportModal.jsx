import { useEffect, useRef } from "react"
import {
  X,
  Download,
  FileCode,
  FileText,
  CheckSquare,
  Square,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Package,
  FileJson,
  BookOpen,
  ChevronDown,
  ChevronUp
} from "lucide-react"
import { useState } from "react"
import { getLanguageFromExtension } from "../utils/languageUtils"
import { getFileStringContent } from "../utils/exportWorkspace"

/**
 * ExportModal
 * Receives state + handlers from the useWorkspaceExport hook (via TopToolbar).
 */
function ExportModal({
  isOpen,
  closeModal,
  files,
  selectedIds,
  toggleFile,
  selectAll,
  selectNone,
  includeMetadata,
  setIncludeMetadata,
  includeReadme,
  setIncludeReadme,
  progress,
  isExporting,
  exportDone,
  handleExport,
  workspaceSizeMB,
  isLargeWorkspace,
  roomCode
}) {
  const overlayRef = useRef(null)
  const [filesExpanded, setFilesExpanded] = useState(true)

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === "Escape" && !isExporting) closeModal()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, isExporting, closeModal])

  // Close on backdrop click
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current && !isExporting) closeModal()
  }

  if (!isOpen) return null

  const allSelected = files.length > 0 && selectedIds.size === files.length
  const someSelected = selectedIds.size > 0 && !allSelected

  const selectedCount = selectedIds.size
  const totalFiles = files.length

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(2, 6, 23, 0.75)", backdropFilter: "blur(4px)" }}
    >
      <div
        className="relative w-full max-w-md rounded-2xl flex flex-col overflow-hidden animate-fade-in"
        style={{
          background: "var(--bg-secondary)",
          border: "1px solid rgba(99, 102, 241, 0.2)",
          boxShadow: "0 25px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.1), inset 0 1px 0 rgba(255,255,255,0.05)"
        }}
      >
        {/* Gradient accent bar */}
        <div
          className="h-[3px] w-full shrink-0"
          style={{ background: "linear-gradient(90deg, #6366f1 0%, #a855f7 50%, #6366f1 100%)" }}
        />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--border-primary)" }}>
          <div className="flex items-center gap-3">
            <div
              className="p-2 rounded-xl"
              style={{ background: "rgba(99, 102, 241, 0.12)", border: "1px solid rgba(99,102,241,0.2)" }}
            >
              <Package size={16} className="text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Export Workspace</h2>
              <p className="text-xs text-text-muted mt-0.5 font-mono">
                syncide-workspace-{roomCode}.zip
              </p>
            </div>
          </div>
          <button
            onClick={closeModal}
            disabled={isExporting}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: "var(--bg-tertiary)" }}
          >
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-4 p-5 overflow-y-auto" style={{ maxHeight: "calc(90vh - 200px)" }}>

          {/* Size warning */}
          {isLargeWorkspace && (
            <div
              className="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-xs"
              style={{ background: "rgba(234, 179, 8, 0.08)", border: "1px solid rgba(234, 179, 8, 0.2)" }}
            >
              <AlertTriangle size={14} className="text-yellow-400 shrink-0 mt-0.5" />
              <p className="text-yellow-300/80 leading-relaxed">
                Workspace is <strong>{workspaceSizeMB} MB</strong> — exceeds 50 MB. Generation may take longer for large workspaces.
              </p>
            </div>
          )}

          {/* Files Section */}
          <div
            className="rounded-xl overflow-hidden"
            style={{ border: "1px solid var(--border-primary)" }}
          >
            {/* Section header */}
            <button
              onClick={() => setFilesExpanded((p) => !p)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 transition-colors cursor-pointer"
              style={{ background: "var(--bg-tertiary)" }}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Source Files
                </span>
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: selectedCount > 0 ? "rgba(99,102,241,0.15)" : "var(--bg-primary)",
                    color: selectedCount > 0 ? "#818cf8" : "var(--text-muted)"
                  }}
                >
                  {selectedCount}/{totalFiles}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {/* Select All / None mini controls */}
                <button
                  onClick={(e) => { e.stopPropagation(); allSelected ? selectNone() : selectAll() }}
                  className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold transition-colors cursor-pointer px-1.5 py-0.5 rounded"
                  style={{ background: "rgba(99,102,241,0.1)" }}
                >
                  {allSelected ? "None" : "All"}
                </button>
                {filesExpanded ? <ChevronUp size={12} className="text-text-muted" /> : <ChevronDown size={12} className="text-text-muted" />}
              </div>
            </button>

            {/* File list */}
            {filesExpanded && (
              <div className="flex flex-col max-h-48 overflow-y-auto" style={{ background: "var(--bg-primary)" }}>
                {files.map((file, idx) => {
                  const isChecked = selectedIds.has(file.id)
                  const isCode = getLanguageFromExtension(file.name) !== "plaintext"
                  const sizeKB = (new Blob([getFileStringContent(file.content)]).size / 1024).toFixed(1)

                  return (
                    <button
                      key={file.id}
                      onClick={() => toggleFile(file.id)}
                      disabled={isExporting}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{
                        background: isChecked ? "rgba(99,102,241,0.05)" : "transparent",
                        borderTop: idx > 0 ? "1px solid var(--border-primary)" : "none"
                      }}
                    >
                      {/* Checkbox */}
                      <span className={`shrink-0 transition-colors ${isChecked ? "text-indigo-400" : "text-text-muted"}`}>
                        {isChecked ? <CheckSquare size={14} /> : <Square size={14} />}
                      </span>

                      {/* File icon */}
                      {isCode
                        ? <FileCode size={13} className="text-indigo-400 shrink-0" />
                        : <FileText size={13} className="text-text-muted shrink-0" />
                      }

                      {/* Name */}
                      <span className={`text-xs font-mono flex-1 truncate ${isChecked ? "text-text-primary" : "text-text-muted"}`}>
                        {file.name}
                      </span>

                      {/* Size */}
                      <span className="text-[10px] text-text-muted shrink-0 font-mono">
                        {sizeKB} KB
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Optional files */}
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider px-0.5">
              Optional Files
            </p>

            {/* workspace.json */}
            <button
              onClick={() => setIncludeMetadata((p) => !p)}
              disabled={isExporting}
              className="flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background: includeMetadata ? "rgba(99,102,241,0.08)" : "var(--bg-tertiary)",
                border: `1px solid ${includeMetadata ? "rgba(99,102,241,0.25)" : "var(--border-primary)"}`
              }}
            >
              <span className={`shrink-0 transition-colors ${includeMetadata ? "text-indigo-400" : "text-text-muted"}`}>
                {includeMetadata ? <CheckSquare size={14} /> : <Square size={14} />}
              </span>
              <FileJson size={14} className={includeMetadata ? "text-indigo-400 shrink-0" : "text-text-muted shrink-0"} />
              <div className="flex flex-col items-start gap-0.5 flex-1">
                <span className={`text-xs font-semibold font-mono ${includeMetadata ? "text-text-primary" : "text-text-muted"}`}>
                  workspace.json
                </span>
                <span className="text-[10px] text-text-muted leading-tight">
                  Room code, timestamp, collaborators, file index
                </span>
              </div>
            </button>

            {/* README.md */}
            <button
              onClick={() => setIncludeReadme((p) => !p)}
              disabled={isExporting}
              className="flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background: includeReadme ? "rgba(99,102,241,0.08)" : "var(--bg-tertiary)",
                border: `1px solid ${includeReadme ? "rgba(99,102,241,0.25)" : "var(--border-primary)"}`
              }}
            >
              <span className={`shrink-0 transition-colors ${includeReadme ? "text-indigo-400" : "text-text-muted"}`}>
                {includeReadme ? <CheckSquare size={14} /> : <Square size={14} />}
              </span>
              <BookOpen size={14} className={includeReadme ? "text-indigo-400 shrink-0" : "text-text-muted shrink-0"} />
              <div className="flex flex-col items-start gap-0.5 flex-1">
                <span className={`text-xs font-semibold font-mono ${includeReadme ? "text-text-primary" : "text-text-muted"}`}>
                  README.md
                </span>
                <span className="text-[10px] text-text-muted leading-tight">
                  Auto-generated with workspace info and file list
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Progress bar (only when exporting) */}
        {isExporting && (
          <div className="px-5 pb-2">
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ background: "var(--bg-tertiary)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progress}%`,
                  background: exportDone
                    ? "linear-gradient(90deg, #10b981, #34d399)"
                    : "linear-gradient(90deg, #6366f1, #a855f7)"
                }}
              />
            </div>
            <p className="text-[10px] text-text-muted mt-1 text-center">
              {exportDone ? "Complete!" : `Generating… ${progress}%`}
            </p>
          </div>
        )}

        {/* Footer actions */}
        <div
          className="flex items-center gap-3 px-5 py-4 border-t shrink-0"
          style={{ borderColor: "var(--border-primary)", background: "var(--bg-secondary)" }}
        >
          <button
            onClick={closeModal}
            disabled={isExporting}
            className="flex-1 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border-primary)",
              color: "var(--text-secondary)"
            }}
          >
            Cancel
          </button>

          <button
            onClick={handleExport}
            disabled={isExporting || (selectedIds.size === 0 && !includeMetadata && !includeReadme)}
            id="export-zip-btn"
            className="flex-[2] py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
            style={{
              background: exportDone
                ? "linear-gradient(135deg, #059669, #10b981)"
                : isExporting
                ? "rgba(99,102,241,0.4)"
                : "linear-gradient(135deg, #4f46e5, #7c3aed)",
              color: "white",
              boxShadow: exportDone
                ? "0 4px 14px rgba(16,185,129,0.3)"
                : isExporting
                ? "none"
                : "0 4px 14px rgba(99,102,241,0.35)",
              opacity: (isExporting || (selectedIds.size === 0 && !includeMetadata && !includeReadme)) ? 0.7 : 1
            }}
          >
            {exportDone ? (
              <>
                <CheckCircle2 size={13} />
                Downloaded!
              </>
            ) : isExporting ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Download size={13} />
                Download ZIP
                {selectedIds.size > 0 && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: "rgba(255,255,255,0.15)" }}
                  >
                    {selectedIds.size}
                  </span>
                )}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ExportModal
