import "./App.css"
import { MonacoBinding } from "y-monaco"
import { useRef, useMemo, useState, useEffect } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"

// Component imports
import Lobby from "../components/Lobby"
import LeftSidebar from "../components/LeftSidebar"
import { getLanguageFromExtension } from "../components/LeftSidebar"
import TopToolbar from "../components/TopToolbar"
import EditorContainer from "../components/EditorContainer"
import CustomModals from "../components/CustomModals"

// Assign colors to collaborators
const USER_COLORS = [
  "#f43f5e", // Rose
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#eab308", // Yellow
  "#a855f7", // Purple
  "#ff7849", // Orange
]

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

  // Theme state
  const [theme, setTheme] = useState(() => localStorage.getItem("syncide_theme") || "dark")

  useEffect(() => {
    localStorage.setItem("syncide_theme", theme)
  }, [theme])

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

  // Editor mount callback
  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
  }

  // Active File Info
  const activeFile = files.find((f) => f.id === activeFileId)

  // ----------------------------------------------------
  // Lobby Screen View
  // ----------------------------------------------------
  if (!userName || !roomCode) {
    return (
      <Lobby
        lobbyName={lobbyName}
        setLobbyName={setLobbyName}
        lobbyRoom={lobbyRoom}
        setLobbyRoom={setLobbyRoom}
        joinError={joinError}
        isCheckingRoom={isCheckingRoom}
        handleJoin={handleJoin}
        generateRoomCode={generateRoomCode}
        theme={theme}
        setTheme={setTheme}
      />
    )
  }

  // ----------------------------------------------------
  // Collaborative IDE View
  // ----------------------------------------------------
  return (
    <main className={`h-screen w-full bg-bg-primary flex text-text-primary overflow-hidden font-sans selection:bg-indigo-500/40 ${theme}`}>
      
      {/* 1. LEFT NAVBAR */}
      <LeftSidebar
        roomCode={roomCode}
        copiedRoom={copiedRoom}
        handleCopyRoomCode={handleCopyRoomCode}
        users={users}
        userName={userName}
        localUserColor={localUserColor}
        files={files}
        activeFileId={activeFileId}
        setActiveFileId={setActiveFileId}
        openFileIds={openFileIds}
        setOpenFileIds={setOpenFileIds}
        handleLeave={handleLeave}
        isAddingFile={isAddingFile}
        setIsAddingFile={setIsAddingFile}
        newFileName={newFileName}
        setNewFileName={setNewFileName}
        newFileError={newFileError}
        setNewFileError={setNewFileError}
        handleAddFile={handleAddFile}
        editingFileId={editingFileId}
        setEditingFileId={setEditingFileId}
        editingFileName={editingFileName}
        setEditingFileName={setEditingFileName}
        startRename={startRename}
        handleRename={handleRename}
        handleDeleteFile={handleDeleteFile}
        theme={theme}
      />

      {/* 2. MAIN WORKSPACE AREA */}
      <section className="flex-1 h-full flex flex-col overflow-hidden bg-bg-primary">
        
        {/* A. EDITOR HEADER & TABS BAR */}
        <TopToolbar
          openFileIds={openFileIds}
          activeFileId={activeFileId}
          setActiveFileId={setActiveFileId}
          files={files}
          activeFile={activeFile}
          handleCloseTab={handleCloseTab}
          showLangDropdown={showLangDropdown}
          setShowLangDropdown={setShowLangDropdown}
          handleLanguageChange={handleLanguageChange}
          handleCopyLink={handleCopyLink}
          copiedLink={copiedLink}
          theme={theme}
          setTheme={setTheme}
        />

        {/* B. MONACO EDITOR CONTAINER */}
        <EditorContainer
          activeFileId={activeFileId}
          setIsAddingFile={setIsAddingFile}
          handleEditorMount={handleEditorMount}
          theme={theme}
        />
      </section>

      {/* MODALS */}
      <CustomModals
        alertModalState={alertModalState}
        setAlertModalState={setAlertModalState}
        deleteConfirmState={deleteConfirmState}
        setDeleteConfirmState={setDeleteConfirmState}
        confirmDeleteFile={confirmDeleteFile}
      />

    </main>
  )
}

export default App
