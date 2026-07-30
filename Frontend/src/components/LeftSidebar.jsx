import {
  Folder,
  Plus,
  Trash2,
  Edit2,
  Copy,
  Check,
  X,
  LogOut,
  Users,
  FileCode,
  FileText,
  MessageSquare,
  Clock
} from "lucide-react"
import { getLanguageFromExtension } from "../utils/languageUtils"

import { useAppContext } from "../context/AppContext"

function LeftSidebar() {
  const {
    roomCode,
    copiedRoom,
    handleCopyRoomCode,
    users,
    userName,
    localUserColor,
    files,
    activeFileId,
    setActiveFileId,
    openFileIds,
    setOpenFileIds,
    handleLeave,
    isAddingFile,
    setIsAddingFile,
    newFileName,
    setNewFileName,
    newFileError,
    setNewFileError,
    handleAddFile,
    editingFileId,
    setEditingFileId,
    editingFileName,
    setEditingFileName,
    startRename,
    handleRename,
    handleDeleteFile,
    sidebarOpen,
    setSidebarOpen,
    maxRoomSize,
    connectionStatus,
    lineComments,
    resolveComment,
    deleteComment
  } = useAppContext()

  return (
    <>
      {/* Mobile Sidebar Backdrop Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] md:hidden cursor-pointer"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`h-full bg-bg-secondary border-r border-border-primary flex flex-col justify-between shrink-0 transition-all duration-300 ease-in-out z-40 md:z-10
        ${sidebarOpen 
          ? "fixed md:relative translate-x-0 w-80" 
          : "fixed md:relative -translate-x-full md:w-0 md:overflow-hidden md:border-r-0"
        }`}>
      
      {/* Top Section */}
      <div className="flex flex-col overflow-y-auto flex-1">
        {/* Logo & Leave Button */}
        <div className="p-4 border-b border-border-primary flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-indigo-600 rounded-lg shadow-md shadow-indigo-600/10 flex items-center justify-center">
              <FileCode size={18} className="text-white" />
            </span>
            <span className="font-bold text-lg tracking-tight gradient-text">SyncIDE</span>
          </div>
          <button
            onClick={handleLeave}
            className="p-1.5 rounded-lg border border-border-primary hover:border-rose-450 text-text-secondary hover:text-rose-500 transition-colors cursor-pointer"
            title="Leave Room"
          >
            <LogOut size={16} />
          </button>
        </div>

        {/* Room Details Panel */}
        <div className="p-4 border-b border-border-primary bg-bg-primary/20 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Room Code</span>
            <button
              onClick={handleCopyRoomCode}
              className="text-xs font-mono text-indigo-500 dark:text-indigo-400 hover:text-indigo-300 font-bold bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-0.5 rounded flex items-center gap-1 transition-all cursor-pointer"
            >
              {roomCode}
              {copiedRoom ? <Check size={12} /> : <Copy size={11} />}
            </button>
          </div>
          
          {/* Active Users presence list */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1">
                <Users size={12} />
                Active Users
              </span>
              <div className="flex items-center gap-1.5">
                <span 
                  className={`w-2 h-2 rounded-full ${
                    connectionStatus === "connected" 
                      ? "bg-emerald-500 shadow-sm shadow-emerald-500/50" 
                      : connectionStatus === "connecting"
                      ? "bg-amber-500 animate-pulse"
                      : "bg-rose-500"
                  }`}
                  title={`Server Connection: ${connectionStatus}`}
                />
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-bg-primary border border-border-primary text-text-secondary">
                  {users.length}/{maxRoomSize}
                </span>
              </div>
            </div>
            
            <ul className="flex flex-col gap-1.5 mt-1.5">
              {users.map((u) => (
                <li
                  key={`${u.userName}_${u.color}`}
                  className="flex items-center gap-2 p-2 bg-bg-primary border border-border-primary rounded-lg text-xs font-medium"
                >

                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse"
                    style={{ backgroundColor: u.color }}
                  />
                  <span className="truncate text-text-primary">
                    {u.userName} {u.userName === userName ? "(You)" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* File Explorer Panel */}
        <div className="p-4 flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1">
              <Folder size={12} />
              Workspace Files
            </span>
            <button
              onClick={() => setIsAddingFile(true)}
              className="p-1 hover:bg-sidebar-hover rounded text-text-secondary hover:text-indigo-500 transition-colors cursor-pointer"
              title="Add New File"
            >
              <Plus size={16} />
            </button>
          </div>

          {/* Create File Form */}
          {isAddingFile && (
            <form onSubmit={handleAddFile} className="mb-4 p-3 bg-bg-primary/45 border border-indigo-500/20 rounded-xl shrink-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <input
                  type="text"
                  placeholder="filename.js"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  autoFocus
                  className="flex-1 text-xs p-1.5 bg-input-bg border border-border-primary text-text-primary rounded focus:outline-none focus:border-indigo-500 font-mono"
                />
                <button
                  type="submit"
                  className="p-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded transition-colors cursor-pointer"
                >
                  <Check size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingFile(false)
                    setNewFileName("")
                    setNewFileError("")
                  }}
                  className="p-1.5 bg-bg-tertiary hover:bg-sidebar-hover text-text-secondary hover:text-rose-500 rounded transition-colors cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
              {newFileError && (
                <p className="text-[10px] text-rose-600 dark:text-white mt-1">{newFileError}</p>
              )}
            </form>
          )}

          {/* File List */}
          <div className="flex-1 overflow-y-auto space-y-1">
            {files.map((file) => {
              const isSelected = activeFileId === file.id
              const isEditing = editingFileId === file.id
              
              // Check if other collaborator is viewing this file
              const otherUser = users.find(
                (u) => u.userName !== userName && u.activeFileId === file.id
              )

              return (
                <div
                  key={file.id}
                  onClick={() => {
                    if (!isEditing) {
                      if (!openFileIds.includes(file.id)) {
                        setOpenFileIds((prev) => [...prev, file.id])
                      }
                      setActiveFileId(file.id)
                    }
                  }}
                  className={`group flex items-center justify-between p-2 rounded-lg text-xs font-medium cursor-pointer transition-all border ${
                    isSelected
                      ? "bg-indigo-600/10 border-indigo-500/20 text-indigo-500 dark:text-indigo-200"
                      : "hover:bg-sidebar-hover border-transparent text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingFileName}
                      onChange={(e) => setEditingFileName(e.target.value)}
                      autoFocus
                      onBlur={() => handleRename(file.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(file.id)
                        if (e.key === "Escape") setEditingFileId(null)
                      }}
                      className="w-full text-xs p-1 bg-input-bg border border-border-primary text-text-primary rounded font-mono focus:outline-none"
                    />
                  ) : (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        {getLanguageFromExtension(file.name) !== "plaintext" ? (
                          <FileCode size={14} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
                        ) : (
                          <FileText size={14} className="text-text-muted shrink-0" />
                        )}
                        <span className="truncate font-mono">{file.name}</span>
                        
                        {/* Collaborator dot badge */}
                        {otherUser && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-bg-secondary flex items-center justify-center shrink-0 cursor-help"
                            style={{ backgroundColor: otherUser.color }}
                            title={`${otherUser.userName} is editing this file`}
                          />
                        )}
                      </div>

                      {/* File Action Controls */}
                      <div className="flex gap-1 items-center md:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => startRename(file, e)}
                          className="p-1 hover:bg-bg-primary rounded text-text-muted hover:text-indigo-500 transition-colors cursor-pointer"
                          title="Rename"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={(e) => handleDeleteFile(file.id, e)}
                          className="p-1 hover:bg-bg-primary rounded text-text-muted hover:text-rose-500 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Comments Panel */}
        <div className="p-4 border-t border-border-primary flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1">
              <MessageSquare size={12} />
              Comments
            </span>
            <span className="text-[10px] text-text-muted">
              {lineComments.filter((c) => c.fileId === activeFileId).length} total
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 max-h-48">
            {lineComments.filter((c) => c.fileId === activeFileId).length === 0 ? (
              <p className="text-[10px] text-text-muted italic text-center py-2">No comments on this file. Right-click a line to add one.</p>
            ) : (
              lineComments
                .filter((c) => c.fileId === activeFileId)
                .sort((a, b) => a.lineNumber - b.lineNumber)
                .map((comment) => (
                  <div
                    key={comment.id}
                    className={`p-2.5 rounded-lg border text-xs transition-all ${
                      comment.resolved
                        ? "bg-bg-primary/30 border-border-primary opacity-60"
                        : "bg-bg-primary border-indigo-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: comment.authorColor }}
                        />
                        <span className="font-semibold text-text-primary truncate max-w-[80px]">
                          {comment.author}
                        </span>
                        <span className="text-[10px] text-text-muted">L{comment.lineNumber}</span>
                      </div>
                      <span className="text-[10px] text-text-muted flex items-center gap-0.5">
                        <Clock size={9} />
                        {comment.timestamp
                          ? (() => {
                              const sec = Math.floor((Date.now() - comment.timestamp) / 1000)
                              if (sec < 60) return "now"
                              const min = Math.floor(sec / 60)
                              if (min < 60) return `${min}m`
                              const hr = Math.floor(min / 60)
                              if (hr < 24) return `${hr}h`
                              return new Date(comment.timestamp).toLocaleDateString()
                            })()
                          : ""}
                      </span>
                    </div>
                    <p className={`text-text-secondary break-words leading-relaxed mb-1.5 ${comment.resolved ? "line-through" : ""}`}>
                      {comment.text}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {!comment.resolved ? (
                        <button
                          onClick={() => resolveComment(comment.id)}
                          className="flex items-center gap-1 px-2 py-0.5 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-500 hover:text-white rounded text-[10px] font-semibold transition-all cursor-pointer"
                        >
                          <Check size={10} /> Resolve
                        </button>
                      ) : (
                        <span className="text-emerald-500 text-[10px] font-semibold italic flex items-center gap-0.5">
                          <Check size={10} /> Resolved
                        </span>
                      )}
                      {comment.author === userName && (
                        <button
                          onClick={() => deleteComment(comment.id)}
                          className="flex items-center gap-1 px-2 py-0.5 bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white rounded text-[10px] font-semibold transition-all cursor-pointer ml-auto"
                        >
                          <Trash2 size={10} /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Footer presence card */}
      <div className="p-4 border-t border-border-primary bg-bg-primary/20 flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm text-slate-950 shrink-0 shadow"
          style={{ backgroundColor: localUserColor }}
        >
          {userName.substring(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-text-primary truncate">{userName}</p>
          <p className="text-[10px] text-text-muted truncate">Workspace Host</p>
        </div>
      </div>
    </aside>
    </>
  )
}

export default LeftSidebar

