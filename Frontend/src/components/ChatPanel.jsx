import React, { useState, useEffect, useRef } from "react"
import { Send, X, MessageSquare, AtSign } from "lucide-react"
import { useAppContext } from "../context/AppContext"
import { useTabNotification } from "../utils/useTabNotification"

export default function ChatPanel() {
    const {
        userName,
        chatOpen,
        setChatOpen,
        chatMessages,
        sendChatMessage,
        users
    } = useAppContext()

    const [messageText, setMessageText] = useState("")
    const [showMentionSuggestions, setShowMentionSuggestions] = useState(false)
    const [mentionSuggestions, setMentionSuggestions] = useState([])
    const [mentionQuery, setMentionQuery] = useState("")
    const [mentionIndex, setMentionIndex] = useState(0)

    const messagesEndRef = useRef(null)
    const inputRef = useRef(null)

    // Use hook to flash browser tab title on unfocused mention
    useTabNotification(userName, chatMessages)

    // Auto-scroll messages to the bottom
    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "smooth" })
        }
    }, [chatMessages, chatOpen])

    if (!chatOpen) return null

    const handleSend = (e) => {
        e.preventDefault()
        if (!messageText.trim()) return
        sendChatMessage(messageText)
        setMessageText("")
        setShowMentionSuggestions(false)
    }

    const handleInputChange = (e) => {
        const val = e.target.value
        setMessageText(val)

        // Check for @mention trigger
        const cursorCoords = e.target.selectionStart
        const textBeforeCursor = val.slice(0, cursorCoords)
        const lastAtPos = textBeforeCursor.lastIndexOf("@")

        if (lastAtPos !== -1 && (lastAtPos === 0 || /\s/.test(textBeforeCursor[lastAtPos - 1]))) {
            const query = textBeforeCursor.slice(lastAtPos + 1)
            setMentionQuery(query)
            const matches = users
                .map((u) => u.userName)
                .filter((name) => name && name !== userName && name.toLowerCase().includes(query.toLowerCase()))

            setMentionSuggestions(matches)
            setShowMentionSuggestions(matches.length > 0)
            setMentionIndex(0)
        } else {
            setShowMentionSuggestions(false)
        }
    }

    const selectMention = (targetUser) => {
        const cursorCoords = inputRef.current.selectionStart
        const textBeforeCursor = messageText.slice(0, cursorCoords)
        const textAfterCursor = messageText.slice(cursorCoords)
        const lastAtPos = textBeforeCursor.lastIndexOf("@")

        if (lastAtPos !== -1) {
            const newText =
                textBeforeCursor.slice(0, lastAtPos) +
                `@${targetUser} ` +
                textAfterCursor
            setMessageText(newText)
            setShowMentionSuggestions(false)
            setTimeout(() => {
                inputRef.current.focus()
                const newCursorPos = lastAtPos + targetUser.length + 2
                inputRef.current.setSelectionRange(newCursorPos, newCursorPos)
            }, 50)
        }
    }

    const handleKeyDown = (e) => {
        if (showMentionSuggestions) {
            if (e.key === "ArrowDown") {
                e.preventDefault()
                setMentionIndex((prev) => (prev + 1) % mentionSuggestions.length)
            } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setMentionIndex((prev) => (prev - 1 + mentionSuggestions.length) % mentionSuggestions.length)
            } else if (e.key === "Enter") {
                e.preventDefault()
                selectMention(mentionSuggestions[mentionIndex])
            } else if (e.key === "Escape") {
                e.preventDefault()
                setShowMentionSuggestions(false)
            }
        }
    }

    const formatTime = (ts) => {
        if (!ts) return ""
        return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }

    // Render text and highlight @mentions
    const renderMessageText = (text) => {
        if (!text) return ""
        const parts = text.split(/(\s+)/)
        return parts.map((part, idx) => {
            if (part.startsWith("@") && part.length > 1) {
                const potentialUser = part.slice(1).replace(/[^\w]/g, "") // strip punctuation
                // Look up if user exists in the active room users (or was previously in room)
                return (
                    <span key={idx} className="bg-indigo-500/20 text-indigo-400 font-semibold px-1 rounded font-mono">
                        {part}
                    </span>
                )
            }
            return part
        })
    }

    return (
        <div className="w-80 h-full bg-bg-secondary border-l border-border-primary flex flex-col justify-between shrink-0 relative animate-fade-in z-20">
            {/* Header */}
            <div className="h-12 border-b border-border-primary flex items-center justify-between px-4 bg-bg-tertiary shrink-0">
                <div className="flex items-center gap-2">
                    <MessageSquare size={16} className="text-indigo-500" />
                    <span className="font-bold text-sm text-text-primary">Room Chat</span>
                </div>
                <button
                    onClick={() => setChatOpen(false)}
                    className="p-1 hover:bg-bg-primary rounded text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                >
                    <X size={16} />
                </button>
            </div>

            {/* Messages List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-text-muted text-xs italic text-center p-4">
                        <MessageSquare size={28} className="text-text-muted/30 mb-2" />
                        No messages yet. Send a message to get started!
                    </div>
                ) : (
                    chatMessages.map((msg) => {
                        const isMe = msg.sender === userName
                        return (
                            <div key={msg.id} className={`flex flex-col gap-1 ${isMe ? "items-end" : "items-start"}`}>
                                <div className="flex items-center gap-1.5 text-[10px] text-text-muted">
                                    <span className="font-semibold" style={{ color: msg.senderColor }}>
                                        {msg.sender}
                                    </span>
                                    <span>{formatTime(msg.timestamp)}</span>
                                </div>
                                <div
                                    className={`p-2.5 rounded-2xl max-w-[85%] text-xs break-words shadow-sm ${isMe
                                            ? "bg-indigo-600 text-white rounded-tr-none"
                                            : "bg-bg-tertiary text-text-primary border border-border-primary rounded-tl-none"
                                        }`}
                                >
                                    {renderMessageText(msg.text)}
                                </div>
                            </div>
                        )
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Mention Auto-suggestions */}
            {showMentionSuggestions && (
                <div className="absolute bottom-16 left-4 right-4 bg-bg-tertiary border border-border-primary rounded-xl shadow-xl z-55 overflow-hidden py-1 max-h-32 overflow-y-auto">
                    {mentionSuggestions.map((user, idx) => (
                        <button
                            key={user}
                            onClick={() => selectMention(user)}
                            className={`w-full text-left px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer ${idx === mentionIndex ? "bg-indigo-600 text-white" : "text-text-secondary hover:bg-bg-primary"
                                }`}
                        >
                            <AtSign size={12} />
                            <span>{user}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* Input Box */}
            <form onSubmit={handleSend} className="p-3 border-t border-border-primary bg-bg-tertiary shrink-0">
                <div className="flex gap-2 items-center bg-input-bg border border-border-primary rounded-xl px-3 py-1.5 focus-within:border-indigo-500 transition-all">
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="Type a message... (use @)"
                        value={messageText}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyDown}
                        className="flex-1 bg-transparent text-xs text-text-primary outline-none"
                    />
                    <button
                        type="submit"
                        disabled={!messageText.trim()}
                        className="p-1 text-indigo-500 hover:text-indigo-400 disabled:text-text-muted transition-colors cursor-pointer"
                    >
                        <Send size={14} />
                    </button>
                </div>
            </form>
        </div>
    )
}