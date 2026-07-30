import React from "react"
import { AlertOctagon, RotateCcw } from "lucide-react"

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="h-screen w-full bg-slate-950 flex flex-col justify-center items-center p-4 text-white font-sans selection:bg-rose-500/30">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(244,63,94,0.15),rgba(255,255,255,0))]" />
          <div className="w-full max-w-md z-10 text-center animate-fade-in">
            <div className="flex justify-center mb-6">
              <span className="p-3 bg-rose-600/20 border border-rose-500/30 rounded-2xl shadow-lg shadow-rose-600/10 flex items-center justify-center text-rose-400 animate-pulse">
                <AlertOctagon size={36} />
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white mb-2">Something went wrong</h1>
            <p className="text-slate-400 text-sm mb-6">
              An unexpected error occurred in the workspace application.
            </p>
            <div className="glass-card-dark rounded-2xl p-5 mb-6 text-left max-h-40 overflow-y-auto border border-rose-500/10">
              <p className="text-xs font-mono text-rose-400 break-all">
                {this.state.error?.toString() || "Unknown Error"}
              </p>
            </div>
            <button
              onClick={this.handleReset}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white rounded-xl font-semibold shadow-lg shadow-rose-600/20 hover:shadow-rose-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer mx-auto"
            >
              <RotateCcw size={16} />
              Reload Workspace
            </button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
