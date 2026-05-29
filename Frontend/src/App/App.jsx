import "./App.css"
import { Editor } from "@monaco-editor/react"
import { MonacoBinding } from "y-monaco"
import { useRef, useMemo, useState, useEffect } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"
import {
  Folder,
  Plus,
  Trash2,
  Edit2,
  Share2,
  Copy,
  Check,
  X,
  ChevronDown,
  LogOut,
  Users,
  FileCode,
  AlertTriangle,
  RefreshCw,
  PlusCircle,
  FileText
} from "lucide-react"

// Assign colors to collaborators
const USER_COLORS = [
  "#f43f5e", // Rose
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#eab308", // Yellow
  "#a855f7", // Purple
  "#ff7849", // Orange
]

const getLanguageFromExtension = (filename) => {
  const ext = filename.split(".").pop().toLowerCase()
  switch (ext) {
    case "js":
    case "jsx":
      return "javascript"
    case "ts":
    case "tsx":
      return "typescript"
    case "html":
    case "htm":
      return "html"
    case "css":
      return "css"
    case "json":
      return "json"
    case "py":
    case "pyw":
      return "python"
    case "cpp":
    case "cc":
    case "h":
    case "hpp":
      return "cpp"
    case "c":
      return "c"
    case "java":
      return "java"
    case "cs":
      return "csharp"
    case "rs":
      return "rust"
    case "go":
      return "go"
    case "md":
    case "markdown":
      return "markdown"
    case "sql":
      return "sql"
    case "yaml":
    case "yml":
      return "yaml"
    case "xml":
      return "xml"
    default:
      return "plaintext"
  }
}

// Generate a random 5 character room code
const generateRoomCode = () => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  let code = ""
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

function App() {
  // Authentication & Lobby states
  const [userName, setUserName] = useState(() => localStorage.getItem("syncide_username") || "")
  const [roomCode, setRoomCode] = useState(() => {
    return new URLSearchParams(window.location.search).get("room") || ""
  })
  const [lobbyName, setLobbyName] = useState(userName)
  const [lobbyRoom, setLobbyRoom] = useState(roomCode)
  const [joinError, setJoinError] = useState("")
  const [isCheckingRoom, setIsCheckingRoom] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedRoom, setCopiedRoom] = useState(false)

  // Monaco Editor & Yjs refs/states
  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const bindingRef = useRef(null)
  const remoteDecorationsRef = useRef([])
  const [provider, setProvider] = useState(null)
  const [users, setUsers] = useState([])
  const [files, setFiles] = useState([]) // local copy of synchronized file state
  const [openFileIds, setOpenFileIds] = useState([]) // currently open tabs
  const [activeFileId, setActiveFileId] = useState(null) // selected tab

  // Sidebar / UI States
  const [isAddingFile, setIsAddingFile] = useState(false)
  const [newFileName, setNewFileName] = useState("")
  const [newFileError, setNewFileError] = useState("")
  const [editingFileId, setEditingFileId] = useState(null)
  const [editingFileName, setEditingFileName] = useState("")
  const [showLangDropdown, setShowLangDropdown] = useState(false)

  // Custom modal states to replace browser alert/confirm
  const [deleteConfirmState, setDeleteConfirmState] = useState({
    isOpen: false,
    fileId: null,
    fileName: ""
  })
  const [alertModalState, setAlertModalState] = useState({
    isOpen: false,
    message: ""
  })

  // Singleton shared Yjs Doc
  const ydoc = useMemo(() => new Y.Doc(), [])
  const yfilesMap = useMemo(() => ydoc.getMap("files"), [ydoc])

  // Get user details
  const localUserColor = useMemo(() => {
    const hash = userName.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return USER_COLORS[hash % USER_COLORS.length]
  }, [userName])

  // Check URL changes for room code
  useEffect(() => {
    const searchRoom = new URLSearchParams(window.location.search).get("room")
    if (searchRoom && searchRoom !== roomCode) {
      setRoomCode(searchRoom)
      setLobbyRoom(searchRoom)
    }
  }, [])

  // Listen to shared files update in Y.Doc
  useEffect(() => {
    if (!userName || !roomCode) return

    const updateFilesList = () => {
      const currentFiles = []
      yfilesMap.forEach((val, key) => {
        currentFiles.push({
          id: key,
          name: val.get("name"),
          language: val.get("language"),
          content: val.get("content")
        })
      })
      setFiles(currentFiles)
    }

    yfilesMap.observeDeep(updateFilesList)
    updateFilesList()

    return () => {
      yfilesMap.unobserveDeep(updateFilesList)
    }
  }, [yfilesMap, userName, roomCode])

  // Handle Provider & Socket initialization
  useEffect(() => {
    if (userName && roomCode) {
      const ioProvider = new SocketIOProvider(
        "http://localhost:3000",
        roomCode,
        ydoc,
        {
          autoConnect: true,
          auth: { roomCode, userName }
        }
      )

      ioProvider.awareness.setLocalStateField("user", {
        userName,
        color: localUserColor,
        activeFileId: null
      })

      // Sync active presence list
      const syncPresence = () => {
        const states = Array.from(ioProvider.awareness.getStates().values())
        setUsers(states.filter((state) => state.user && state.user.userName).map((state) => state.user))
      }

      ioProvider.awareness.on("change", syncPresence)
      syncPresence()

      // Handle socket connection errors (e.g. room full rejection)
      ioProvider.socket.on("connect_error", (error) => {
        console.error("Socket connection error:", error)
        setJoinError("Connection rejected: Room is full (maximum 2 participants).")
        setUserName("")
        localStorage.removeItem("syncide_username")
        ioProvider.disconnect()
      })

      setProvider(ioProvider)

      // Auto-create initial file if room is empty and we are first
      setTimeout(() => {
        if (yfilesMap.size === 0) {
          const fileId = "initial_file_" + Date.now()
          const newFile = new Y.Map()
          newFile.set("id", fileId)
          newFile.set("name", "main.js")
          newFile.set("language", "javascript")
          newFile.set("content", new Y.Text("// Welcome to SyncIDE!\n// Type your collaborative code here.\n\nconsole.log('Hello Pair Programmers!');\n"))
          yfilesMap.set(fileId, newFile)
        }
      }, 500)

      return () => {
        ioProvider.disconnect()
        ioProvider.destroy()
        setProvider(null)
      }
    }
  }, [userName, roomCode, ydoc, yfilesMap, localUserColor])

  // Automatically select the first file when files load and none is selected
  useEffect(() => {
    if (files.length > 0 && !activeFileId) {
      const firstId = files[0].id
      setOpenFileIds([firstId])
      setActiveFileId(firstId)
    }
  }, [files])

  // Share activeFileId via presence awareness
  useEffect(() => {
    if (provider && activeFileId) {
      provider.awareness.setLocalStateField("user", {
        userName,
        color: localUserColor,
        activeFileId
      })
    }
  }, [provider, activeFileId, userName, localUserColor])

  // Handle collaborative cursor line highlights and selection tracking
  useEffect(() => {
    if (!provider || !activeFileId) return

    const handleAwarenessChange = () => {
      const editor = editorRef.current
      const monaco = monacoRef.current
      if (!editor || !monaco) return

      const model = editor.getModel()
      if (!model) return

      const states = provider.awareness.getStates()
      const newDecorations = []
      let css = ""

      states.forEach((state, clientID) => {
        // Only track remote users currently looking at the same file
        if (
          clientID !== ydoc.clientID &&
          state.user &&
          state.user.activeFileId === activeFileId
        ) {
          const color = state.user.color || "#3b82f6"
          const name = state.user.userName || "Collaborator"

          // Check if remote selection head exists
          if (state.selection && state.selection.head) {
            const headAbs = Y.createAbsolutePositionFromRelativePosition(state.selection.head, ydoc)
            
            // Ensure the cursor position belongs to the active file Y.Text
            const activeFileMap = yfilesMap.get(activeFileId)
            const activeYText = activeFileMap?.get("content")

            if (headAbs && headAbs.type === activeYText) {
              const pos = model.getPositionAt(headAbs.index)

              css += `
                .collaborator-line-${clientID} {
                  background-color: ${color}09 !important;
                }
                .collaborator-gutter-${clientID} {
                  border-left: 3px solid ${color} !important;
                  margin-left: 4px;
                }
              `

              newDecorations.push({
                range: new monaco.Range(pos.lineNumber, 1, pos.lineNumber, 1),
                options: {
                  isWholeLine: true,
                  className: `collaborator-line-${clientID}`,
                  lineDecorationsClassName: `collaborator-gutter-${clientID}`,
                  hoverMessage: { value: `${name} is typing on this line` }
                }
              })
            }
          }
        }
      })

      // Inject dynamic CSS rules for line styling
      let styleEl = document.getElementById("y-monaco-dynamic-styles")
      if (!styleEl) {
        styleEl = document.createElement("style")
        styleEl.id = "y-monaco-dynamic-styles"
        document.head.appendChild(styleEl)
      }
      styleEl.innerHTML = css

      // Apply row highlights
      remoteDecorationsRef.current = editor.deltaDecorations(
        remoteDecorationsRef.current,
        newDecorations
      )
    }

    provider.awareness.on("change", handleAwarenessChange)
    handleAwarenessChange() // run initial check

    return () => {
      provider.awareness.off("change", handleAwarenessChange)
      const styleEl = document.getElementById("y-monaco-dynamic-styles")
      if (styleEl) styleEl.remove()
      
      // Clear line highlights on cleanup
      if (editorRef.current && remoteDecorationsRef.current.length > 0) {
        editorRef.current.deltaDecorations(remoteDecorationsRef.current, [])
        remoteDecorationsRef.current = []
      }
    }
  }, [provider, activeFileId, yfilesMap, ydoc])

  // Monaco binding management on active tab switch
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current || !activeFileId || !provider) return

    // Clean up previous binding
    if (bindingRef.current) {
      bindingRef.current.destroy()
      bindingRef.current = null
    }

    const fileMapVal = yfilesMap.get(activeFileId)
    if (!fileMapVal) return

    const ytext = fileMapVal.get("content")
    const fileName = fileMapVal.get("name")
    const fileLang = fileMapVal.get("language")

    const monaco = monacoRef.current
    const editor = editorRef.current

    // Generate a unique URI to prevent caching issues across different rooms or tabs
    const modelUri = monaco.Uri.file(`${roomCode}_${activeFileId}_${fileName}`)
    let model = monaco.editor.getModel(modelUri)

    if (!model) {
      model = monaco.editor.createModel(ytext.toString(), fileLang, modelUri)
    } else {
      // update language just in case
      monaco.editor.setModelLanguage(model, fileLang)
    }

    // Set model into editor
    editor.setModel(model)

    // Bind Monaco editor & model to Yjs text buffer (pass null to awareness to disable default selections)
    const binding = new MonacoBinding(
      ytext,
      model,
      new Set([editor]),
      null
    )
    bindingRef.current = binding

    // Handle manual cursor position broadcasting to awareness
    const cursorListener = editor.onDidChangeCursorSelection(() => {
      const sel = editor.getSelection()
      if (sel) {
        let anchor = model.getOffsetAt(sel.getStartPosition())
        let head = model.getOffsetAt(sel.getEndPosition())
        
        provider.awareness.setLocalStateField("selection", {
          anchor: Y.createRelativePositionFromTypeIndex(ytext, anchor),
          head: Y.createRelativePositionFromTypeIndex(ytext, head)
        })
      }
    })

    return () => {
      if (bindingRef.current) {
        bindingRef.current.destroy()
        bindingRef.current = null
      }
      cursorListener.dispose()
      
      // Clean up decorations on switch
      if (editorRef.current && remoteDecorationsRef.current.length > 0) {
        editorRef.current.deltaDecorations(remoteDecorationsRef.current, [])
        remoteDecorationsRef.current = []
      }
    }
  }, [activeFileId, provider, files])

  // Handle joining room
  const handleJoin = async (e) => {
    e.preventDefault()
    setJoinError("")

    if (!lobbyName.trim()) {
      setJoinError("Username is required.")
      return
    }

    let targetRoom = lobbyRoom.trim().toUpperCase()
    if (!targetRoom) {
      setJoinError("Room code is required.")
      return
    }

    setIsCheckingRoom(true)
    try {
      const response = await fetch(`http://localhost:3000/api/room-status/${targetRoom}`)
      const data = await response.json()

      if (data.isFull) {
        setJoinError("This room is full (maximum 2 participants allowed).")
      } else {
        localStorage.setItem("syncide_username", lobbyName.trim())
        setUserName(lobbyName.trim())
        setRoomCode(targetRoom)
        window.history.pushState({}, "", `?room=${targetRoom}`)
      }
    } catch (err) {
      console.error(err)
      setJoinError("Could not connect to server. Ensure backend is running.")
    } finally {
      setIsCheckingRoom(false)
    }
  }

  // Handle room log out
  const handleLeave = () => {
    if (bindingRef.current) {
      bindingRef.current.destroy()
      bindingRef.current = null
    }
    setUserName("")
    setRoomCode("")
    setLobbyRoom("")
    setOpenFileIds([])
    setActiveFileId(null)
    setFiles([])
    window.history.pushState({}, "", window.location.pathname)
  }

  // Create new file
  const handleAddFile = (e) => {
    e.preventDefault()
    setNewFileError("")
    const name = newFileName.trim()

    if (!name) {
      setNewFileError("File name is required.")
      return
    }
    if (files.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      setNewFileError("A file with this name already exists.")
      return
    }

    const fileId = "file_" + Date.now()
    const detectedLang = getLanguageFromExtension(name)

    const newFile = new Y.Map()
    newFile.set("id", fileId)
    newFile.set("name", name)
    newFile.set("language", detectedLang)
    newFile.set("content", new Y.Text(`// File: ${name}\n// Happy coding!\n`))

    yfilesMap.set(fileId, newFile)

    // Open file in tab
    setOpenFileIds((prev) => [...prev, fileId])
    setActiveFileId(fileId)

    // Reset fields
    setNewFileName("")
    setIsAddingFile(false)
  }

  // Delete file trigger (opens custom dialog)
  const handleDeleteFile = (fileId, e) => {
    e.stopPropagation()
    if (files.length <= 1) {
      setAlertModalState({
        isOpen: true,
        message: "At least one file must remain in the room."
      })
      return
    }

    const file = files.find((f) => f.id === fileId)
    if (file) {
      setDeleteConfirmState({
        isOpen: true,
        fileId: fileId,
        fileName: file.name
      })
    }
  }

  // Execute custom file deletion
  const confirmDeleteFile = () => {
    const fileId = deleteConfirmState.fileId
    if (fileId) {
      yfilesMap.delete(fileId)

      // Remove from tabs
      const nextTabs = openFileIds.filter((id) => id !== fileId)
      setOpenFileIds(nextTabs)

      if (activeFileId === fileId) {
        setActiveFileId(nextTabs[0] || files.find((f) => f.id !== fileId)?.id || null)
      }
    }
    setDeleteConfirmState({ isOpen: false, fileId: null, fileName: "" })
  }

  // Trigger file renaming mode
  const startRename = (file, e) => {
    e.stopPropagation()
    setEditingFileId(file.id)
    setEditingFileName(file.name)
  }

  // Submit file rename
  const handleRename = (fileId) => {
    const trimmed = editingFileName.trim()
    if (!trimmed) {
      setEditingFileId(null)
      return
    }

    if (files.some((f) => f.id !== fileId && f.name.toLowerCase() === trimmed.toLowerCase())) {
      setAlertModalState({
        isOpen: true,
        message: "A file with this name already exists."
      })
      return
    }

    const fileMapVal = yfilesMap.get(fileId)
    if (fileMapVal) {
      fileMapVal.set("name", trimmed)
      const newLang = getLanguageFromExtension(trimmed)
      fileMapVal.set("language", newLang)
    }

    setEditingFileId(null)
  }

  // Change language manual dropdown select
  const handleLanguageChange = (lang) => {
    if (!activeFileId) return
    const fileMapVal = yfilesMap.get(activeFileId)
    if (fileMapVal) {
      fileMapVal.set("language", lang)
    }
    setShowLangDropdown(false)
  }

  // Close a file tab
  const handleCloseTab = (fileId, e) => {
    e.stopPropagation()
    const nextTabs = openFileIds.filter((id) => id !== fileId)
    setOpenFileIds(nextTabs)

    if (activeFileId === fileId) {
      setActiveFileId(nextTabs[nextTabs.length - 1] || nextTabs[0] || null)
    }
  }

  // Copy direct invite link to clipboard
  const handleCopyLink = () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    navigator.clipboard.writeText(inviteUrl)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  // Copy Room Code to clipboard
  const handleCopyRoomCode = () => {
    navigator.clipboard.writeText(roomCode)
    setCopiedRoom(true)
    setTimeout(() => setCopiedRoom(false), 2000)
  }

  // Active File Info
  const activeFile = files.find((f) => f.id === activeFileId)

  // ----------------------------------------------------
  // Lobby Screen View
  // ----------------------------------------------------
  if (!userName || !roomCode) {
    return (
      <main className="h-screen w-full bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-indigo-500 selection:text-white">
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

  // ----------------------------------------------------
  // Collaborative IDE View
  // ----------------------------------------------------
  return (
    <main className="h-screen w-full bg-slate-950 flex text-slate-100 overflow-hidden font-sans selection:bg-indigo-500/40">
      
      {/* 1. LEFT NAVBAR (File tree & metadata explorer) */}
      <aside className="w-80 h-full bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0">
        
        {/* Top Section */}
        <div className="flex flex-col overflow-y-auto flex-1">
          {/* Logo & Leave Button */}
          <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 bg-indigo-600 rounded-lg shadow-md shadow-indigo-600/10 flex items-center justify-center">
                <FileCode size={18} className="text-white" />
              </span>
              <span className="font-bold text-lg tracking-tight gradient-text">SyncIDE</span>
            </div>
            <button
              onClick={handleLeave}
              className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              title="Leave Room"
            >
              <LogOut size={16} />
            </button>
          </div>

          {/* Room Details Panel */}
          <div className="p-4 border-b border-slate-800/50 bg-slate-950/20 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Room Code</span>
              <button
                onClick={handleCopyRoomCode}
                className="text-xs font-mono text-indigo-400 hover:text-indigo-300 font-bold bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-0.5 rounded flex items-center gap-1 transition-all cursor-pointer"
              >
                {roomCode}
                {copiedRoom ? <Check size={12} /> : <Copy size={11} />}
              </button>
            </div>
            
            {/* Active Users presence list */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Users size={12} />
                  Active Users
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                  {users.length}/2
                </span>
              </div>
              
              <ul className="flex flex-col gap-1.5 mt-1.5">
                {users.map((u, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-2 p-2 bg-slate-900/60 border border-slate-850 rounded-lg text-xs font-medium"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse"
                      style={{ backgroundColor: u.color }}
                    />
                    <span className="truncate text-slate-200">
                      {u.userName} {u.userName === userName ? "(You)" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* File Explorer Explorer Panel */}
          <div className="p-4 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Folder size={12} />
                Workspace Files
              </span>
              <button
                onClick={() => setIsAddingFile(true)}
                className="p-1 hover:bg-slate-850 rounded text-slate-400 hover:text-indigo-400 transition-colors cursor-pointer"
                title="Add New File"
              >
                <Plus size={16} />
              </button>
            </div>

            {/* Create File Form */}
            {isAddingFile && (
              <form onSubmit={handleAddFile} className="mb-4 p-3 bg-slate-950/40 border border-indigo-500/20 rounded-xl shrink-0">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <input
                    type="text"
                    placeholder="filename.js"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    autoFocus
                    className="flex-1 text-xs p-1.5 bg-slate-900 border border-slate-850 text-white rounded focus:outline-none focus:border-indigo-500 font-mono"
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
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>
                {newFileError && (
                  <p className="text-[10px] text-rose-400 mt-1">{newFileError}</p>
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
                        ? "bg-indigo-600/10 border-indigo-500/20 text-indigo-200"
                        : "hover:bg-slate-850/60 border-transparent text-slate-400 hover:text-slate-200"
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
                        className="w-full text-xs p-1 bg-slate-900 border border-slate-700 text-white rounded font-mono focus:outline-none"
                      />
                    ) : (
                      <>
                        <div className="flex items-center gap-2 min-w-0">
                          {getLanguageFromExtension(file.name) !== "plaintext" ? (
                            <FileCode size={14} className="text-indigo-400 shrink-0" />
                          ) : (
                            <FileText size={14} className="text-slate-500 shrink-0" />
                          )}
                          <span className="truncate font-mono">{file.name}</span>
                          
                          {/* Collaborator dot badge */}
                          {otherUser && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-slate-950 flex items-center justify-center shrink-0 cursor-help"
                              style={{ backgroundColor: otherUser.color }}
                              title={`${otherUser.userName} is editing this file`}
                            />
                          )}
                        </div>

                        {/* File Action Controls */}
                        <div className="flex gap-1 items-center md:opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => startRename(file, e)}
                            className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-indigo-400 transition-colors cursor-pointer"
                            title="Rename"
                          >
                            <Edit2 size={12} />
                          </button>
                          <button
                            onClick={(e) => handleDeleteFile(file.id, e)}
                            className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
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
        </div>

        {/* Footer presence card */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/20 flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm text-slate-950 shrink-0 shadow"
            style={{ backgroundColor: localUserColor }}
          >
            {userName.substring(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-200 truncate">{userName}</p>
            <p className="text-[10px] text-slate-500 truncate">Workspace Host</p>
          </div>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE AREA */}
      <section className="flex-1 h-full flex flex-col overflow-hidden bg-slate-950">
        
        {/* A. EDITOR HEADER & TABS BAR */}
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
                    {[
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
                    ].map((lang) => (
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

        {/* B. MONACO EDITOR CONTAINER */}
        <div className="flex-1 w-full bg-slate-950 relative min-h-0">
          {activeFileId ? (
            <Editor
              height="100%"
              theme="vs-dark"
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
              }}
              onMount={(editor, monaco) => {
                editorRef.current = editor
                monacoRef.current = monaco
              }}
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center text-slate-500 gap-3">
              <Folder size={48} className="text-slate-800 stroke-[1.5]" />
              <p className="text-sm font-medium">No files open in the workspace.</p>
              <button
                onClick={() => setIsAddingFile(true)}
                className="px-3.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100 rounded-lg text-xs font-medium transition-all cursor-pointer"
              >
                Create File
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Custom Alert/Notification Modal */}
      {alertModalState.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full animate-fade-in flex flex-col gap-4">
            <div className="flex items-center gap-3 text-amber-500">
              <AlertTriangle size={24} className="text-amber-400" />
              <h3 className="text-lg font-semibold text-white">Alert</h3>
            </div>
            <p className="text-sm text-slate-300">{alertModalState.message}</p>
            <button
              onClick={() => setAlertModalState({ isOpen: false, message: "" })}
              className="mt-2 w-full p-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-semibold text-white transition-all cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {deleteConfirmState.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full animate-fade-in flex flex-col gap-4">
            <div className="flex items-center gap-3 text-rose-500">
              <Trash2 size={24} className="text-rose-400" />
              <h3 className="text-lg font-semibold text-white">Delete File?</h3>
            </div>
            <p className="text-sm text-slate-300">
              Are you sure you want to delete <span className="font-mono text-indigo-400">{deleteConfirmState.fileName}</span>? This action cannot be undone.
            </p>
            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setDeleteConfirmState({ isOpen: false, fileId: null, fileName: "" })}
                className="flex-1 p-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl font-semibold text-slate-300 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteFile}
                className="flex-1 p-2.5 bg-rose-600 hover:bg-rose-500 rounded-xl font-semibold text-white transition-all cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  )
}

export default App
