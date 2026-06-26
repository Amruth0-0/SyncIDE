import {
  X,
  ChevronDown,
  Share2,
  FileCode,
  FileText,
  Sun,
  Moon,
  PanelLeft,
  Play,
  Loader2,
  MessageSquare
} from "lucide-react"
import { getLanguageFromExtension, SUPPORTED_LANGUAGES } from "../utils/languageUtils"

import { useAppContext } from "../context/AppContext"

function TopToolbar() {
  const {
    openFileIds,
    activeFileId,
    setActiveFileId,
    files,
    activeFile,
    handleCloseTab,
    showLangDropdown,
    setShowLangDropdown,
    handleLanguageChange,
    handleCopyLink,
    copiedLink,
    theme,
    setTheme,
    sidebarOpen,
    setSidebarOpen,
    isExecuting,
    executeCode,
    chatOpen,
    setChatOpen,
    unreadCount
  } = useAppContext()

  return (
    <div className="h-12 bg-bg-secondary border-b border-border-primary flex items-center justify-between px-3 shrink-0">
      
      {/* Scrollable Tabs row */}
      <div className="flex items-center gap-1 overflow-x-auto flex-1 h-full pr-4 scrollbar-none">
        {/* Toggle Sidebar Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1.5 mr-1 hover:bg-tab-hover rounded-lg text-text-secondary hover:text-text-primary transition-all cursor-pointer flex items-center justify-center"
          title={sidebarOpen ? "Hide Sidebar" : "Show Sidebar"}
        >
          <PanelLeft size={16} className={`transition-transform duration-200 ${sidebarOpen ? "" : "rotate-180"}`} />
        </button>
        {openFileIds.map((id) => {
          const file = files.find((f) => f.id === id)
          if (!file) return null
          const isSelected = activeFileId === id

          return (
            <div
              key={id}
              onClick={() => setActiveFileId(id)}
              className={`h-full px-3.5 flex items-center gap-2 border-r border-border-primary text-xs font-medium cursor-pointer transition-all border-b-2 relative ${
                isSelected
                  ? "bg-tab-selected border-b-indigo-500 text-indigo-500 font-semibold"
                  : "hover:bg-tab-hover border-b-transparent text-text-secondary hover:text-text-primary"
              }`}
            >
              {getLanguageFromExtension(file.name) !== "plaintext" ? (
                <FileCode size={13} className="text-indigo-500 dark:text-indigo-400" />
              ) : (
                <FileText size={13} className="text-text-muted" />
              )}
              <span className="font-mono">{file.name}</span>
              <button
                onClick={(e) => handleCloseTab(id, e)}
                className="p-0.5 hover:bg-bg-tertiary rounded text-text-muted hover:text-text-primary transition-colors cursor-pointer"
              >
                <X size={10} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Editor actions (Invite, Language dropdown, Theme Toggle) */}
      <div className="flex items-center gap-2 shrink-0">
        {activeFile && (
          <div className="relative">
            <button
              onClick={() => setShowLangDropdown(!showLangDropdown)}
              className="px-3 py-1.5 bg-bg-primary border border-border-primary rounded-lg text-xs font-semibold text-text-secondary hover:text-text-primary flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span className="capitalize font-mono">{activeFile.language}</span>
              <ChevronDown size={12} />
            </button>

            {showLangDropdown && (
              <div className="absolute right-0 mt-1.5 w-44 bg-bg-secondary border border-border-primary rounded-xl shadow-xl z-50 py-1.5 overflow-hidden max-h-60 overflow-y-auto">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => handleLanguageChange(lang)}
                    className={`w-full text-left px-3.5 py-1.5 text-xs capitalize transition-colors hover:bg-indigo-600 hover:text-white cursor-pointer ${
                      activeFile.language === lang
                        ? "bg-indigo-600/10 text-indigo-500 font-semibold"
                        : "text-text-secondary"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeFile && (activeFile.language === "javascript" || activeFile.language === "typescript") && (
          <button
            onClick={executeCode}
            disabled={isExecuting}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-md ${
              isExecuting
                ? "bg-tab-hover text-text-muted border border-border-primary cursor-not-allowed"
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/10 hover:shadow-emerald-600/20"
            }`}
          >
            {isExecuting ? (
              <Loader2 size={13} className="animate-spin text-text-muted" />
            ) : (
              <Play size={13} className="fill-current" />
            )}
            {isExecuting ? "Running..." : "Run"}
          </button>
        )}

        <button
          onClick={handleCopyLink}
          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Share2 size={13} />
          {copiedLink ? "Copied!" : "Invite"}
        </button>

        {/* Chat Toggle Button */}
        <button
          onClick={() => setChatOpen(!chatOpen)}
          className={`p-1.5 bg-bg-primary border rounded-lg text-text-secondary hover:text-text-primary transition-all cursor-pointer flex items-center justify-center relative ${
            chatOpen ? "border-indigo-500 text-indigo-500 bg-indigo-500/5" : "border-border-primary"
          }`}
          title="Toggle Room Chat"
        >
          <MessageSquare size={13} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500 text-[8px] font-bold text-white items-center justify-center">
                {unreadCount}
              </span>
            </span>
          )}
        </button>

        {/* Theme Toggle Button */}
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="p-1.5 bg-bg-primary border border-border-primary rounded-lg text-text-secondary hover:text-text-primary transition-all cursor-pointer flex items-center justify-center"
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
        </button>
      </div>
    </div>
  )
}

export default TopToolbar
