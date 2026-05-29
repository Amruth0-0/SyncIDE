import {
  FileCode,
  AlertTriangle,
  RefreshCw,
  PlusCircle
} from "lucide-react"

function Lobby({
  lobbyName,
  setLobbyName,
  lobbyRoom,
  setLobbyRoom,
  joinError,
  isCheckingRoom,
  handleJoin,
  generateRoomCode
}) {
  return (
    <main className="h-screen w-full bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-indigo-500 selection:text-white relative">
      {/* Background Gradients */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))]" />
      
      <div className="w-full max-w-md z-10 animate-fade-in">
        {/* Header Title */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2 flex items-center justify-center gap-3">
            <span className="p-2 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center">
              <FileCode size={30} className="text-indigo-100" />
            </span>
            <span className="gradient-text">SyncIDE</span>
          </h1>
          <p className="text-slate-400 text-sm">Real-time collaborative pair programming environment</p>
        </div>

        {/* Lobby Card */}
        <div className="glass-card rounded-2xl p-8">
          <h2 className="text-xl font-semibold text-white mb-6">Join a Room</h2>
          
          <form onSubmit={handleJoin} className="flex flex-col gap-5">
            <div>
              <label className="block text-slate-300 text-xs font-semibold uppercase tracking-wider mb-2">Your Name</label>
              <input
                type="text"
                placeholder="Enter username"
                value={lobbyName}
                onChange={(e) => setLobbyName(e.target.value)}
                className="w-full p-3 bg-slate-900 border border-slate-800 rounded-xl text-white glow-input transition-all placeholder:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-slate-300 text-xs font-semibold uppercase tracking-wider mb-2">Room Code</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter 5-char code"
                  value={lobbyRoom}
                  onChange={(e) => setLobbyRoom(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="flex-1 p-3 bg-slate-900 border border-slate-800 rounded-xl text-white glow-input uppercase font-mono tracking-widest placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setLobbyRoom(generateRoomCode())}
                  className="px-3 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-xl transition-all flex items-center gap-1.5 text-xs font-medium"
                  title="Generate code"
                >
                  <PlusCircle size={15} />
                  New
                </button>
              </div>
            </div>

            {joinError && (
              <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl flex gap-2.5 items-start text-xs text-rose-300 animate-shake">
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
