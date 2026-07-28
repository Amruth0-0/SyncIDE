/**
 * useWorkspaceExport.js
 * React hook encapsulating export modal state and ZIP generation logic.
 */

import { useState, useMemo, useCallback } from "react"
import { exportWorkspaceZip, calcWorkspaceSize } from "./exportWorkspace"
import { useAppContext } from "../context/AppContext"

const MB = 1024 * 1024
const SIZE_WARNING_THRESHOLD_MB = 50

export function useWorkspaceExport() {
  const { files, roomCode, userName, users } = useAppContext()

  // Modal open/close
  const [isOpen, setIsOpen] = useState(false)

  // Per-file selection: Set of file IDs to include
  const [selectedIds, setSelectedIds] = useState(() => new Set())

  // Optional toggles
  const [includeMetadata, setIncludeMetadata] = useState(true)
  const [includeReadme, setIncludeReadme] = useState(true)

  // Progress + state
  const [progress, setProgress] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [exportDone, setExportDone] = useState(false)

  // Toast for edge cases
  const [toast, setToast] = useState(null) // { type: 'error'|'warning'|'success', message }

  const showToast = useCallback((type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 4000)
  }, [])

  // Derived
  const workspaceSizeBytes = useMemo(() => calcWorkspaceSize(files), [files])
  const workspaceSizeMB = (workspaceSizeBytes / MB).toFixed(2)
  const isLargeWorkspace = workspaceSizeBytes > SIZE_WARNING_THRESHOLD_MB * MB

  const openModal = useCallback(() => {
    if (files.length === 0) {
      showToast("error", "No files to download — workspace is empty.")
      return
    }
    // Reset state each time the modal opens
    setSelectedIds(new Set(files.map((f) => f.id)))
    setIncludeMetadata(true)
    setIncludeReadme(true)
    setProgress(0)
    setIsExporting(false)
    setExportDone(false)
    setIsOpen(true)
  }, [files, showToast])

  const closeModal = useCallback(() => {
    if (isExporting) return // prevent close while generating
    setIsOpen(false)
  }, [isExporting])

  const toggleFile = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(files.map((f) => f.id)))
  }, [files])

  const selectNone = useCallback(() => {
    setSelectedIds(new Set())
  }, [])

  const handleExport = useCallback(async () => {
    if (selectedIds.size === 0 && !includeMetadata && !includeReadme) {
      showToast("error", "Select at least one file to export.")
      return
    }

    setIsExporting(true)
    setProgress(0)
    setExportDone(false)

    try {
      await exportWorkspaceZip({
        files,
        selectedIds,
        roomCode,
        userName,
        users,
        includeMetadata,
        includeReadme,
        onProgress: setProgress
      })
      setExportDone(true)
      showToast("success", `syncide-workspace-${roomCode}.zip downloaded!`)
      // Auto close after brief success state
      setTimeout(() => {
        setIsOpen(false)
        setIsExporting(false)
        setExportDone(false)
        setProgress(0)
      }, 1500)
    } catch (err) {
      console.error("[exportWorkspace] Error:", err)
      showToast("error", "Export failed. Please try again.")
      setIsExporting(false)
    }
  }, [files, selectedIds, roomCode, userName, users, includeMetadata, includeReadme, showToast])

  return {
    // Modal visibility
    isOpen,
    openModal,
    closeModal,

    // File selection
    files,
    selectedIds,
    toggleFile,
    selectAll,
    selectNone,

    // Options
    includeMetadata,
    setIncludeMetadata,
    includeReadme,
    setIncludeReadme,

    // Progress
    progress,
    isExporting,
    exportDone,
    handleExport,

    // Workspace info
    workspaceSizeMB,
    isLargeWorkspace,

    // Toast
    toast,
  }
}
