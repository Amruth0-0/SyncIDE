import { useState, useEffect } from "react"
import "./App.css"
import { useAppContext } from "../context/AppContext"

// Component imports
import LandingPage from "../components/LandingPage"
import Lobby from "../components/Lobby"
import LeftSidebar from "../components/LeftSidebar"
import TopToolbar from "../components/TopToolbar"
import EditorContainer from "../components/EditorContainer"
import CustomModals from "../components/CustomModals"
import OutputConsole from "../components/OutputConsole"
import ChatPanel from "../components/ChatPanel"

function App() {
  const {
    userName,
    roomCode,
    isSynced,
    theme
  } = useAppContext()

  // Routing State: "home" (LandingPage) or "join" (Lobby)
  const [route, setRoute] = useState(() => {
    const path = window.location.pathname
    const params = new URLSearchParams(window.location.search)
    if (path === "/join" || params.has("room")) {
      return "join"
    }
    return "home"
  })

  // Synchronize browser history (popstate back/forward navigation)
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname
      const params = new URLSearchParams(window.location.search)
      if (path === "/join" || params.has("room")) {
        setRoute("join")
      } else {
        setRoute("home")
      }
    }
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  const navigateToHome = () => {
    setRoute("home")
    if (window.location.pathname !== "/") {
      window.history.pushState({}, "", "/")
    }
  }

  const navigateToJoin = () => {
    setRoute("join")
    if (window.location.pathname !== "/join") {
      window.history.pushState({}, "", "/join")
    }
  }

  // Dynamic Loading screen during sync
  if (userName?.trim() && roomCode?.trim() && !isSynced) {
    return (
      <main className={`h-screen w-full flex flex-col justify-center items-center p-4 selection:bg-indigo-500 selection:text-white relative ${theme === "light" ? "bg-slate-50 light" : "bg-slate-950 dark"}`}>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))]" />
        <div className="w-full max-w-md z-10 text-center animate-fade-in flex flex-col items-center gap-4">
          <div className="p-3 bg-indigo-650/10 border border-indigo-500/20 rounded-2xl shadow-lg shadow-indigo-600/10 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
            <svg className="animate-spin h-8 w-8 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-text-primary">Syncing Workspace</h2>
          <p className="text-text-secondary text-sm">Please wait while we sync with the room collaborators...</p>
        </div>
      </main>
    )
  }

  // Routing logic when not active in a room session
  if (!userName?.trim() || !roomCode?.trim()) {
    if (route === "home") {
      return <LandingPage onGetStarted={navigateToJoin} />
    }
    return <Lobby onNavigateHome={navigateToHome} />
  }

  // Collaborative IDE View
  return (
    <main className={`h-screen w-full bg-bg-primary flex text-text-primary overflow-hidden font-sans selection:bg-indigo-500/40 ${theme}`}>
      {/* 1. LEFT NAVBAR */}
      <LeftSidebar />

      {/* 2. MAIN WORKSPACE AREA */}
      <section className="flex-1 h-full flex flex-col overflow-hidden bg-bg-primary">
        {/* A. EDITOR HEADER & TABS BAR */}
        <TopToolbar />

        {/* B. MONACO EDITOR CONTAINER */}
        <EditorContainer />

        {/* C. STREAMING OUTPUT CONSOLE */}
        <OutputConsole />
      </section>

      {/* 3. RIGHT COLLAPSIBLE CHAT PANEL */}
      <ChatPanel />

      {/* MODALS */}
      <CustomModals />
    </main>
  )
}

export default App

