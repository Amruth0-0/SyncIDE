import {
  FileCode,
  AlertTriangle,
  RefreshCw,
  PlusCircle,
  ArrowLeft,
  Home
} from "lucide-react"

import { useAppContext } from "../context/AppContext"

function Lobby({ onNavigateHome }) {
  const {
    lobbyName,
    setLobbyName,
    lobbyRoom,
    setLobbyRoom,
    joinError,
    isCheckingRoom,
    handleJoin,
    generateRoomCode,
    theme,
    setTheme
  } = useAppContext()

  return (
    <main className={`min-h-screen w-full flex flex-col justify-between items-center p-4 selection:bg-indigo-500 selection:text-white relative ${theme === "light" ? "bg-slate-50 light" : "bg-slate-950 dark"}`}>
      {/* Background Gradients */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))]" />

      {/* Sticky Header Navbar */}
      <header className="sticky top-0 left-0 right-0 w-full max-w-6xl z-50 flex items-center justify-between px-4 py-3 my-2 rounded-2xl glass-card border border-border-primary bg-bg-secondary/70 backdrop-blur-xl">
        {/* Clickable Sticky Logo -> Home */}
        <button
          onClick={onNavigateHome}
          className="flex items-center gap-2.5 group cursor-pointer border-none bg-transparent text-left"
          title="Return to Home"
        >
          <span className="p-2 bg-indigo-600 rounded-xl shadow-md shadow-indigo-600/30 group-hover:scale-105 transition-transform flex items-center justify-center">
            <FileCode size={20} className="text-white" />
          </span>
          <div className="flex flex-col">
            <span className="font-bold text-lg leading-none gradient-text">SyncIDE</span>
            <span className="text-[10px] text-text-muted font-medium tracking-wide">COLLABORATIVE IDE</span>
          </div>
        </button>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {/* Redirect to Home Button */}
          <button
            type="button"
            onClick={onNavigateHome}
            className="px-3 py-2 bg-bg-primary hover:bg-indigo-500/10 border border-border-primary hover:border-indigo-500/40 rounded-xl text-text-secondary hover:text-indigo-400 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5"
            title="Return to Home Landing Page"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Back to Home</span>
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 bg-bg-primary border border-border-primary rounded-xl text-text-secondary hover:text-text-primary transition-all cursor-pointer flex items-center justify-center"
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? (
              <span className="text-xs flex items-center gap-1.5"><RefreshCw size={12} className="text-amber-500" /> Light</span>
            ) : (
              <span className="text-xs flex items-center gap-1.5"><RefreshCw size={12} className="text-indigo-500" /> Dark</span>
            )}
          </button>
        </div>
      </header>

      {/* Main Form Center Box */}
      <div className="w-full max-w-md my-auto z-10 animate-fade-in py-8">
        {/* Header Title (Clickable to return Home) */}
        <div className="text-center mb-8">
          <button
            onClick={onNavigateHome}
            className="inline-flex items-center justify-center gap-3 group cursor-pointer border-none bg-transparent mb-2"
            title="Return to Home"
          >
            <span className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/30 group-hover:scale-105 transition-transform flex items-center justify-center">
              <FileCode size={30} className="text-indigo-100" />
            </span>
            <span className="text-4xl font-extrabold tracking-tight gradient-text">SyncIDE</span>
          </button>
          <p className="text-text-secondary text-sm">Real-time collaborative pair programming environment</p>
        </div>

        {/* Lobby Card */}
        <div className="glass-card rounded-2xl p-8 bg-bg-secondary/80 border-border-primary">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-text-primary">Join a Room</h2>
            {/* Theme Toggle Button in Lobby */}
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 bg-bg-primary border border-border-primary rounded-xl text-text-secondary hover:text-text-primary transition-all cursor-pointer flex items-center justify-center"
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? (
                <span className="text-xs flex items-center gap-1.5"><RefreshCw size={12} className="text-amber-500" /> Light Mode</span>
              ) : (
                <span className="text-xs flex items-center gap-1.5"><RefreshCw size={12} className="text-indigo-500" /> Dark Mode</span>
              )}
            </button>
          </div>

          <form onSubmit={handleJoin} className="flex flex-col gap-5">
            <div>
              <label className="block text-text-secondary text-xs font-semibold uppercase tracking-wider mb-2">Your Name</label>
              <input
                type="text"
                placeholder="Enter username"
                value={lobbyName}
                onChange={(e) => setLobbyName(e.target.value.replace(/[^a-zA-Z0-9_\-]/g, ""))}
                className="w-full p-3 bg-bg-primary border border-border-primary rounded-xl text-text-primary glow-input transition-all placeholder:text-text-muted"
              />
            </div>

            <div>
              <label className="block text-text-secondary text-xs font-semibold uppercase tracking-wider mb-2">Room Code</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter 5-char code"
                  value={lobbyRoom}
                  onChange={(e) => setLobbyRoom(e.target.value.replace(/[^A-Z0-9]/gi, "").toUpperCase())}
                  maxLength={5}

                  className="flex-1 p-3 bg-bg-primary border border-border-primary rounded-xl text-text-primary glow-input uppercase font-mono tracking-widest placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-text-muted"
                />
                <button
                  type="button"
                  onClick={() => setLobbyRoom(generateRoomCode())}
                  className="px-3 bg-bg-primary border border-border-primary hover:border-indigo-500/50 text-text-secondary hover:text-text-primary rounded-xl transition-all flex items-center gap-1.5 text-xs font-medium"
                  title="Generate code"
                >
                  <PlusCircle size={15} />
                  New
                </button>
              </div>
            </div>

            {joinError && (
              <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl flex gap-2.5 items-start text-xs text-rose-600 dark:text-white animate-shake">
                <AlertTriangle size={18} className="shrink-0 text-rose-400" />
                <span>{joinError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isCheckingRoom}
              className="w-full p-3.5 mt-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 text-white rounded-xl font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isCheckingRoom ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  Checking Capacity...
                </>
              ) : (
                "Enter Sandbox"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}

export default Lobby
