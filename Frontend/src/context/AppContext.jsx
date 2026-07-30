import { useRef, useMemo, useState, useEffect, useCallback, createContext, useContext } from "react"

export const AppContext = createContext()

export function useAppContext() {
  return useContext(AppContext)
}
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"
import { MonacoBinding } from "y-monaco"
import { getLanguageFromExtension } from "../utils/languageUtils"

// Retrieve or generate a unique Session UUID for username hijacking protection
let sessionUuid = localStorage.getItem("syncide_session_uuid")
if (!sessionUuid) {
  sessionUuid = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  localStorage.setItem("syncide_session_uuid", sessionUuid)
}



const API_URL = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ? "http://localhost:3000" : window.location.origin)

const USER_COLORS = [
  "#f43f5e", // Rose
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#eab308", // Yellow
  "#a855f7", // Purple
  "#ff7849", // Orange
]

const generateRoomCode = () => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  let code = ""
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

export function AppProvider({ children }) {
  // Authentication & Lobby states
  const [userName, setUserName] = useState(() => (localStorage.getItem("syncide_username") || "").trim())
  const [roomCode, setRoomCode] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get("room") || ""
    return raw.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 5)
  })
  const [lobbyName, setLobbyName] = useState(userName)
  const [lobbyRoom, setLobbyRoom] = useState(roomCode)
  const [joinError, setJoinError] = useState("")
  const [isCheckingRoom, setIsCheckingRoom] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedRoom, setCopiedRoom] = useState(false)
  const [maxRoomSize, setMaxRoomSize] = useState(2)
  const [connectionStatus, setConnectionStatus] = useState("disconnected")



  // Monaco Editor & Yjs states
  const [editor, setEditor] = useState(null)
  const [monaco, setMonaco] = useState(null)
  const bindingRef = useRef(null)
  const remoteDecorationsRef = useRef([])
  const [provider, setProvider] = useState(null)
  const [users, setUsers] = useState([])
  const [files, setFiles] = useState([])
  const [openFileIds, setOpenFileIds] = useState([])
  const [activeFileId, setActiveFileId] = useState(null)
  const [isSynced, setIsSynced] = useState(false)

  // Sidebar / UI States
  const [isAddingFile, setIsAddingFile] = useState(false)
  const [newFileName, setNewFileName] = useState("")
  const [newFileError, setNewFileError] = useState("")
  const [editingFileId, setEditingFileId] = useState(null)
  const [editingFileName, setEditingFileName] = useState("")
  const [showLangDropdown, setShowLangDropdown] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 768
    }
    return true
  })

  // Chat and line comments states
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState([])
  const [lineComments, setLineComments] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  // Code Execution states
  const [executionOutput, setExecutionOutput] = useState([])
  const [isExecuting, setIsExecuting] = useState(false)

  // Theme state
  const [theme, setTheme] = useState(() => localStorage.getItem("syncide_theme") || "dark")

  useEffect(() => {
    localStorage.setItem("syncide_theme", theme)
    const root = document.documentElement
    root.classList.remove("light", "dark")
    root.classList.add(theme)
  }, [theme])

  // Custom modal states
  const [deleteConfirmState, setDeleteConfirmState] = useState({
    isOpen: false,
    fileId: null,
    fileName: ""
  })
  const [alertModalState, setAlertModalState] = useState({
    isOpen: false,
    message: ""
  })

  // Track room session to recreate clean Y.Doc instances upon leaving
  const [sessionKey, setSessionKey] = useState(0)

  // Singleton shared Yjs Doc (recreated per session)
  const ydoc = useMemo(() => new Y.Doc(), [sessionKey])
  const yfilesMap = useMemo(() => ydoc.getMap("files"), [ydoc])
  const ychatArray = useMemo(() => ydoc.getArray("chatMessages"), [ydoc])
  const ycommentsMap = useMemo(() => ydoc.getMap("lineComments"), [ydoc])

  // Get user details
  const localUserColor = useMemo(() => {
    const hash = userName.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return USER_COLORS[hash % USER_COLORS.length]
  }, [userName])

  // Check URL changes for room code
  useEffect(() => {
    const searchRoom = new URLSearchParams(window.location.search).get("room") || ""
    const cleaned = searchRoom.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 5)
    if (cleaned !== roomCode) {
      setRoomCode(cleaned)
      setLobbyRoom(cleaned)
    }
  }, [roomCode])

  // Fetch room status details on mount/refresh
  useEffect(() => {
    if (roomCode) {
      fetch(`${API_URL}/api/room-status/${roomCode}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setMaxRoomSize(data.maxRoomSize || 2)
          }
        })
        .catch((err) => console.error("Failed to fetch room status on mount:", err))
    }
  }, [roomCode])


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

  // Listen to shared chat messages in Y.Doc
  useEffect(() => {
    if (!userName || !roomCode) return

    const updateChatList = () => {
      const messages = ychatArray.toArray().map((map) => ({
        id: map.get("id"),
        sender: map.get("sender"),
        senderColor: map.get("senderColor"),
        text: map.get("text"),
        timestamp: map.get("timestamp")
      }))
      setChatMessages(messages)
    };

    ychatArray.observeDeep(updateChatList)
    updateChatList()

    return () => {
      ychatArray.unobserveDeep(updateChatList)
    }
  }, [ychatArray, userName, roomCode])

  // Track unread messages count when chat panel is closed
  useEffect(() => {
    if (chatOpen) {
      setUnreadCount(0)
    } else if (chatMessages.length > 0) {
      setUnreadCount((prev) => prev + 1)
    }
  }, [chatMessages, chatOpen])

  // Listen to shared line comments in Y.Doc
  useEffect(() => {
    if (!userName || !roomCode) return

    const updateComments = () => {
      const commentsList = []
      ycommentsMap.forEach((val, key) => {
        commentsList.push({
          id: key,
          fileId: val.get("fileId"),
          relativePos: val.get("relativePos"),
          text: val.get("text"),
          author: val.get("author"),
          authorColor: val.get("authorColor"),
          timestamp: val.get("timestamp"),
          resolved: val.get("resolved")
        })
      })
      setLineComments(commentsList)
    }

    ycommentsMap.observeDeep(updateComments)
    updateComments()

    return () => {
      ycommentsMap.unobserveDeep(updateComments)
    }
  }, [ycommentsMap, userName, roomCode])

  // Handle Provider & Socket initialization
  useEffect(() => {
    if (userName && roomCode) {
      const ioProvider = new SocketIOProvider(
        API_URL,
        roomCode,
        ydoc,
        {
          autoConnect: true,
          auth: { roomCode, userName, sessionUuid }
        }
      )

      const syncPresence = () => {
        const states = Array.from(ioProvider.awareness.getStates().values())
        const userMap = new Map()
        for (const state of states) {
          if (state.user && state.user.userName) {
            userMap.set(state.user.userName, state.user)
          }
        }
        setUsers(Array.from(userMap.values()))
      }

      ioProvider.awareness.on("change", syncPresence)
      syncPresence()

      ioProvider.socket.on("connect_error", (error) => {
        console.error("Socket connection error:", error)
        if (error.message === "ROOM_FULL" || error.message === "Unauthorized") {
          setJoinError("Connection rejected: Room is full.")
          setUserName("")
          localStorage.removeItem("syncide_username")
          ioProvider.disconnect()
        } else if (error.message === "INVALID_ROOM") {
          setJoinError("Connection rejected: Invalid room code.")
          setUserName("")
          localStorage.removeItem("syncide_username")
          ioProvider.disconnect()
        } else if (error.message === "USERNAME_TAKEN") {
          setJoinError("Connection rejected: Username is already taken by another active session.")
          setUserName("")
          localStorage.removeItem("syncide_username")
          ioProvider.disconnect()
        } else if (error.message === "INVALID_USERNAME") {
          setJoinError("Connection rejected: Valid username is required (at least 2 characters).")
          setUserName("")
          localStorage.removeItem("syncide_username")
          ioProvider.disconnect()
        } else {
          setJoinError("Connection lost. Trying to reconnect to server...")
        }
      })

      ioProvider.on("sync", (synced) => {
        setIsSynced(synced)
        if (synced) {
          // Delay checking for empty room to allow server updates to load first
          setTimeout(() => {
            if (yfilesMap.size === 0) {
              ydoc.transact(() => {
                if (yfilesMap.size === 0) {
                  const fileId = "initial_file_" + Date.now()
                  const newFile = new Y.Map()
                  newFile.set("id", fileId)
                  newFile.set("name", "main.js")
                  newFile.set("language", "javascript")
                  newFile.set("content", new Y.Text("// Welcome to SyncIDE!\n// Type your collaborative code here.\n\nconsole.log('Hello Pair Programmers!');\n"))
                  yfilesMap.set(fileId, newFile)
                }
              })
            }
          }, 200)
        }
      })

      // Set initial connection status
      setConnectionStatus(ioProvider.socket.connected ? "connected" : "connecting")

      const onConnect = () => setConnectionStatus("connected")
      const onDisconnect = () => setConnectionStatus("disconnected")
      const onConnectError = () => setConnectionStatus("disconnected")

      const handleExecutionStarted = () => {
        setIsExecuting(true)
      }
      const handleExecutionOutput = (output) => {
        setExecutionOutput((prev) => [...prev, output])
      }
      const handleExecutionFinished = () => {
        setIsExecuting(false)
      }

      ioProvider.socket.on("connect", onConnect)
      ioProvider.socket.on("disconnect", onDisconnect)
      ioProvider.socket.on("connect_error", onConnectError)
      ioProvider.socket.on("execution-started", handleExecutionStarted)
      ioProvider.socket.on("execution-output", handleExecutionOutput)
      ioProvider.socket.on("execution-finished", handleExecutionFinished)

      setProvider(ioProvider)

      return () => {
        ioProvider.socket.off("connect", onConnect)
        ioProvider.socket.off("disconnect", onDisconnect)
        ioProvider.socket.off("connect_error", onConnectError)
        ioProvider.socket.off("execution-started", handleExecutionStarted)
        ioProvider.socket.off("execution-output", handleExecutionOutput)
        ioProvider.socket.off("execution-finished", handleExecutionFinished)
        ioProvider.disconnect()
        ioProvider.destroy()
        setProvider(null)
        setIsSynced(false)
        setConnectionStatus("disconnected")
      }
    }
  }, [userName, roomCode, ydoc, yfilesMap])

  // Automatically select the first file when files load and none is selected
  useEffect(() => {
    if (files.length > 0 && !activeFileId) {
      const firstId = files[0].id
      setOpenFileIds([firstId])
      setActiveFileId(firstId)
    }
  }, [files, activeFileId])

  // Share user details and activeFileId via presence awareness
  useEffect(() => {
    if (provider) {
      provider.awareness.setLocalStateField("user", {
        userName,
        color: localUserColor,
        activeFileId: activeFileId || null
      })
    }
  }, [provider, userName, localUserColor, activeFileId])

  // Handle collaborative cursor line highlights and selection tracking
  useEffect(() => {
    if (!provider || !activeFileId || !editor || !monaco) return

    const handleAwarenessChange = () => {
      const model = editor.getModel()
      if (!model) return

      const states = provider.awareness.getStates()
      const newDecorations = []
      let css = ""

      states.forEach((state, clientID) => {
        if (
          clientID !== ydoc.clientID &&
          state.user &&
          state.user.activeFileId === activeFileId
        ) {
          const color = state.user.color || "#3b82f6"
          const name = state.user.userName || "Collaborator"

          if (state.selection && state.selection.head) {
            const headAbs = Y.createAbsolutePositionFromRelativePosition(state.selection.head, ydoc)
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

      let styleEl = document.getElementById("y-monaco-dynamic-styles")
      if (!styleEl) {
        styleEl = document.createElement("style")
        styleEl.id = "y-monaco-dynamic-styles"
        document.head.appendChild(styleEl)
      }
      styleEl.innerHTML = css

      remoteDecorationsRef.current = editor.deltaDecorations(
        remoteDecorationsRef.current,
        newDecorations
      )
    }

    provider.awareness.on("change", handleAwarenessChange)
    handleAwarenessChange()

    return () => {
      provider.awareness.off("change", handleAwarenessChange)
      const styleEl = document.getElementById("y-monaco-dynamic-styles")
      if (styleEl) styleEl.remove()

      if (editor && remoteDecorationsRef.current.length > 0) {
        editor.deltaDecorations(remoteDecorationsRef.current, [])
        remoteDecorationsRef.current = []
      }
    }
  }, [provider, activeFileId, yfilesMap, ydoc, editor, monaco])

  // Monaco binding management on active tab switch
  useEffect(() => {
    if (bindingRef.current) {
      try {
        bindingRef.current.destroy()
      } catch (err) {}
      bindingRef.current = null
    }

    if (!editor || !monaco || !activeFileId || !provider) return

    const fileMapVal = yfilesMap.get(activeFileId)
    if (!fileMapVal) return

    const ytext = fileMapVal.get("content")
    const fileName = fileMapVal.get("name")
    const fileLang = fileMapVal.get("language")

    const modelUri = monaco.Uri.file(`${roomCode}_${activeFileId}_${fileName}`)
    let model = monaco.editor.getModel(modelUri)

    if (!model || model.isDisposed()) {
      model = monaco.editor.createModel(ytext.toString(), fileLang, modelUri)
    } else {
      monaco.editor.setModelLanguage(model, fileLang)
    }

    try {
      editor.setModel(model)

      const binding = new MonacoBinding(
        ytext,
        model,
        new Set([editor]),
        null
      )
      bindingRef.current = binding

      const cursorListener = editor.onDidChangeCursorSelection(() => {
        try {
          if (!model || model.isDisposed()) return
          const sel = editor.getSelection()
          if (sel) {
            let anchor = model.getOffsetAt(sel.getStartPosition())
            let head = model.getOffsetAt(sel.getEndPosition())

            provider.awareness.setLocalStateField("selection", {
              anchor: Y.createRelativePositionFromTypeIndex(ytext, anchor),
              head: Y.createRelativePositionFromTypeIndex(ytext, head)
            })
          }
        } catch (err) {}
      })

      return () => {
        if (bindingRef.current) {
          try {
            bindingRef.current.destroy()
          } catch (err) {}
          bindingRef.current = null
        }
        cursorListener.dispose()

        if (editor && remoteDecorationsRef.current.length > 0) {
          try {
            editor.deltaDecorations(remoteDecorationsRef.current, [])
          } catch (err) {}
          remoteDecorationsRef.current = []
        }
      }
    } catch (err) {
      console.warn("Monaco binding initialization error:", err)
    }
  }, [activeFileId, provider, editor, monaco, roomCode, yfilesMap])

  // Handle joining room
  const handleJoin = async (e) => {
    e.preventDefault()
    setJoinError("")

    const trimmedName = lobbyName.trim()
    if (!trimmedName) {
      setJoinError("Username is required.")
      return
    }
    if (trimmedName.length < 2) {
      setJoinError("Username must be at least 2 characters long.")
      return
    }

    let targetRoom = lobbyRoom.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 5)
    if (!targetRoom || targetRoom.length !== 5) {
      setJoinError("Invalid room code format. Must be exactly 5 alphanumeric characters.")
      return
    }

    setIsCheckingRoom(true)
    try {
      const response = await fetch(`${API_URL}/api/room-status/${targetRoom}`)
      const data = await response.json()

      if (data.success) {
        setMaxRoomSize(data.maxRoomSize || 2)
        if (data.isFull) {
          setJoinError(`This room is full (maximum ${data.maxRoomSize || 2} participants allowed).`)
        } else {
          localStorage.setItem("syncide_username", trimmedName)
          setUserName(trimmedName)
          setRoomCode(targetRoom)
          window.history.pushState({}, "", `?room=${targetRoom}`)
        }
      } else {
        setJoinError(data.error || "Failed to check room status.")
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
    if (monaco) {
      monaco.editor.getModels().forEach((model) => {
        model.dispose()
      })
    }
    ydoc.destroy()
    setSessionKey((prev) => prev + 1)
    localStorage.removeItem("syncide_username")
    setUserName("")
    setRoomCode("")
    setLobbyRoom("")
    setOpenFileIds([])
    setActiveFileId(null)
    setFiles([])
    setChatMessages([])
    setLineComments([])
    setChatOpen(false)
    setUnreadCount(0)
    window.history.pushState({}, "", "/")
  }

  // Automatic safeguard for remote file deletion & open tabs cleanup
  useEffect(() => {
    if (files.length === 0) return

    const existingIds = new Set(files.map((f) => f.id))

    // Clean up closed/deleted file tabs
    setOpenFileIds((prev) => {
      const valid = prev.filter((id) => existingIds.has(id))
      return valid.length === prev.length ? prev : valid
    })

    // If currently active file was deleted remotely by a collaborator, safely switch active tab
    if (activeFileId && !existingIds.has(activeFileId)) {
      const remainingOpen = openFileIds.filter((id) => existingIds.has(id))
      const fallback = remainingOpen[remainingOpen.length - 1] || files[0]?.id || null
      setActiveFileId(fallback)
    }
  }, [files, activeFileId, openFileIds])

  // Create new file
  const handleAddFile = (e) => {
    e.preventDefault()
    setNewFileError("")
    const name = newFileName.trim().replace(/\\/g, "/")

    if (!name) {
      setNewFileError("File name is required.")
      return
    }
    const nameRegex = /^[a-zA-Z0-9_\-\.\/]+$/
    if (!nameRegex.test(name) || name.startsWith("/") || name.endsWith("/") || name.includes("//")) {
      setNewFileError("Invalid file path format. Use valid names like utils/math.js.")
      return
    }
    if (files.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      setNewFileError("A file with this path already exists.")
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

    setOpenFileIds((prev) => [...prev, fileId])
    setActiveFileId(fileId)

    setNewFileName("")
    setIsAddingFile(false)
  }

  // Delete file trigger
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
      if (monaco) {
        const modelUri = monaco.Uri.file(`${roomCode}_${fileId}_${deleteConfirmState.fileName}`)
        const existingModel = monaco.editor.getModel(modelUri)
        if (existingModel) {
          existingModel.dispose()
        }
      }
      yfilesMap.delete(fileId)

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
    const trimmed = editingFileName.trim().replace(/\\/g, "/")
    if (!trimmed) {
      setEditingFileId(null)
      return
    }
    const nameRegex = /^[a-zA-Z0-9_\-\.\/]+$/
    if (!nameRegex.test(trimmed) || trimmed.startsWith("/") || trimmed.endsWith("/") || trimmed.includes("//")) {
      setAlertModalState({
        isOpen: true,
        message: "Invalid file path format. Use valid names like utils/math.js."
      })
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
      const oldName = fileMapVal.get("name")
      if (oldName !== trimmed) {
        if (monaco) {
          const oldModelUri = monaco.Uri.file(`${roomCode}_${fileId}_${oldName}`)
          const oldModel = monaco.editor.getModel(oldModelUri)
          if (oldModel) {
            oldModel.dispose()
          }
        }
        fileMapVal.set("name", trimmed)
        const newLang = getLanguageFromExtension(trimmed)
        fileMapVal.set("language", newLang)
      }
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

    // 1. Destroy Monaco binding immediately if closing the currently active tab
    if (activeFileId === fileId && bindingRef.current) {
      try {
        bindingRef.current.destroy()
      } catch (err) {}
      bindingRef.current = null
    }

    const nextTabs = openFileIds.filter((id) => id !== fileId)
    setOpenFileIds(nextTabs)

    const nextActiveId = activeFileId === fileId ? (nextTabs[nextTabs.length - 1] || nextTabs[0] || null) : activeFileId
    if (activeFileId === fileId) {
      setActiveFileId(nextActiveId)
    }

    // Dispose of the closed file's Monaco model to prevent memory leaks
    if (monaco) {
      const file = files.find((f) => f.id === fileId)
      if (file) {
        const modelUri = monaco.Uri.file(`${roomCode}_${fileId}_${file.name}`)
        const existingModel = monaco.editor.getModel(modelUri)
        if (existingModel && !existingModel.isDisposed()) {
          // If no active file remains, clear model on editor before disposing
          if (editor && !nextActiveId) {
            try {
              const emptyModel = monaco.editor.createModel("", "plaintext")
              editor.setModel(emptyModel)
            } catch (_) {}
          }
          try {
            existingModel.dispose()
          } catch (_) {}
        }
      }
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
  const handleEditorMount = useCallback((editorInstance, monacoInstance) => {
    setEditor(editorInstance)
    setMonaco(monacoInstance)
  }, [])

  // Trigger code execution on the server
  const executeCode = () => {
    console.log("[executeCode] Triggered", { hasProvider: !!provider, activeFile })
    if (!provider || !activeFile) {
      console.warn("[executeCode] Cannot execute: missing provider or activeFile")
      return
    }
    const fileMapVal = yfilesMap.get(activeFileId)
    if (!fileMapVal) {
      console.warn("[executeCode] Cannot execute: file map value not found for activeFileId", activeFileId)
      return
    }
    const ytext = fileMapVal.get("content")
    const code = ytext.toString()
    const language = activeFile.language

    console.log("[executeCode] Emitting 'execute' with payload:", { codeLength: code.length, language })
    // Clear previous output before execution starts
    setExecutionOutput([])
    provider.socket.emit("execute", { code, language })
  }

  // Clear execution output
  const clearOutput = () => {
    setExecutionOutput([])
  }

  // Send a chat message via Yjs
  const sendChatMessage = (text) => {
    if (!text.trim()) return
    const msgMap = new Y.Map()
    msgMap.set("id", `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`)
    msgMap.set("sender", userName)
    msgMap.set("senderColor", localUserColor)
    msgMap.set("text", text)
    msgMap.set("timestamp", Date.now())
    ychatArray.push([msgMap])
  }

  // Add line comment
  const addLineComment = (fileId, lineNumber, text) => {
    const fileMapVal = yfilesMap.get(fileId)
    if (!fileMapVal) return
    const ytext = fileMapVal.get("content")

    const file = files.find((f) => f.id === fileId)
    if (!file || !monaco) return
    const modelUri = monaco.Uri.file(`${roomCode}_${fileId}_${file.name}`)
    const model = monaco.editor.getModel(modelUri)
    if (!model) return

    const offset = model.getOffsetAt({ lineNumber, column: 1 })
    const relativePos = Y.createRelativePositionFromTypeIndex(ytext, offset)
    const relativePosJson = JSON.stringify(Y.relativePositionToJSON(relativePos))

    const commentId = `comment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const commentMap = new Y.Map()
    commentMap.set("id", commentId)
    commentMap.set("fileId", fileId)
    commentMap.set("relativePos", relativePosJson)
    commentMap.set("text", text)
    commentMap.set("author", userName)
    commentMap.set("authorColor", localUserColor)
    commentMap.set("timestamp", Date.now())
    commentMap.set("resolved", false)
    ycommentsMap.set(commentId, commentMap)
  }

  // Resolve comment
  const resolveComment = (commentId) => {
    const commentMap = ycommentsMap.get(commentId)
    if (commentMap) {
      commentMap.set("resolved", true)
    }
  }

  // Delete comment
  const deleteComment = (commentId) => {
    const commentMap = ycommentsMap.get(commentId)
    if (commentMap && commentMap.get("author") === userName) {
      ycommentsMap.delete(commentId)
    }
  }

  // Cleanup all Monaco models on unmount
  useEffect(() => {
    return () => {
      if (monaco) {
        monaco.editor.getModels().forEach((model) => {
          model.dispose()
        })
      }
    }
  }, [monaco])


  const activeFile = useMemo(() => {
    return files.find((f) => f.id === activeFileId)
  }, [files, activeFileId])

  const value = {
    userName,
    setUserName,
    roomCode,
    setRoomCode,
    lobbyName,
    setLobbyName,
    lobbyRoom,
    setLobbyRoom,
    joinError,
    setJoinError,
    isCheckingRoom,
    setIsCheckingRoom,
    copiedLink,
    copiedRoom,
    users,
    files,
    openFileIds,
    setOpenFileIds,
    activeFileId,
    setActiveFileId,
    activeFile,
    isSynced,
    isAddingFile,
    setIsAddingFile,
    newFileName,
    setNewFileName,
    newFileError,
    setNewFileError,
    editingFileId,
    setEditingFileId,
    editingFileName,
    setEditingFileName,
    showLangDropdown,
    setShowLangDropdown,
    sidebarOpen,
    setSidebarOpen,
    theme,
    setTheme,
    deleteConfirmState,
    setDeleteConfirmState,
    alertModalState,
    setAlertModalState,
    localUserColor,
    maxRoomSize,
    connectionStatus,
    handleJoin,

    // Chat / Comment states & methods
    ydoc,
    chatOpen,
    setChatOpen,
    chatMessages,
    lineComments,
    unreadCount,
    sendChatMessage,
    addLineComment,
    resolveComment,
    deleteComment,

    handleLeave,
    handleAddFile,
    handleDeleteFile,
    confirmDeleteFile,
    startRename,
    handleRename,
    handleLanguageChange,
    handleCloseTab,
    handleCopyLink,
    handleCopyRoomCode,
    handleEditorMount,
    generateRoomCode,
    executionOutput,
    isExecuting,
    executeCode,
    clearOutput
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
