import {
  X,
  ChevronDown,
  Share2,
  FileCode,
  FileText
} from "lucide-react"
import { getLanguageFromExtension } from "./LeftSidebar"

const SUPPORTED_LANGUAGES = [
  "javascript",
  "typescript",
  "html",
  "css",
  "json",
  "python",
  "cpp",
  "c",
  "java",
  "csharp",
  "rust",
  "go",
  "markdown",
  "sql",
  "yaml",
  "plaintext",
]

function TopToolbar({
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
  copiedLink
}) {
  return (
    <div className="h-12 bg-slate-900 border-b border-slate-800/80 flex items-center justify-between px-3 shrink-0">
      
      {/* Scrollable Tabs row */}
      <div className="flex items-center gap-1 overflow-x-auto flex-1 h-full pr-4 scrollbar-none">
        {openFileIds.map((id) => {
          const file = files.find((f) => f.id === id)
          if (!file) return null
          const isSelected = activeFileId === id

          return (
            <div
              key={id}
              onClick={() => setActiveFileId(id)}
              className={`h-full px-3.5 flex items-center gap-2 border-r border-slate-800 text-xs font-medium cursor-pointer transition-all border-b-2 relative ${
                isSelected
                  ? "bg-slate-950 border-b-indigo-500 text-indigo-200"
                  : "hover:bg-slate-850/40 border-b-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {getLanguageFromExtension(file.name) !== "plaintext" ? (
                <FileCode size={13} className="text-indigo-400" />
              ) : (
                <FileText size={13} className="text-slate-500" />
              )}
              <span className="font-mono">{file.name}</span>
              <button
                onClick={(e) => handleCloseTab(id, e)}
                className="p-0.5 hover:bg-slate-800 rounded text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                <X size={10} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Editor actions (Invite, Language dropdown) */}
      <div className="flex items-center gap-2 shrink-0">
        {activeFile && (
          <div className="relative">
            <button
              onClick={() => setShowLangDropdown(!showLangDropdown)}
              className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold text-slate-300 hover:text-slate-100 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span className="capitalize font-mono">{activeFile.language}</span>
              <ChevronDown size={12} />
            </button>

            {showLangDropdown && (
              <div className="absolute right-0 mt-1.5 w-44 bg-slate-900 border border-slate-850 rounded-xl shadow-xl z-50 py-1.5 overflow-hidden max-h-60 overflow-y-auto">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => handleLanguageChange(lang)}
                    className={`w-full text-left px-3.5 py-1.5 text-xs capitalize transition-colors hover:bg-indigo-600 hover:text-white cursor-pointer ${
                      activeFile.language === lang
                        ? "bg-indigo-600/10 text-indigo-400 font-semibold"
                        : "text-slate-400"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          onClick={handleCopyLink}
          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Share2 size={13} />
          {copiedLink ? "Copied!" : "Invite"}
        </button>
      </div>
    </div>
  )
}

export default TopToolbar
