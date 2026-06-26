import React, { useRef, useEffect } from "react"
import { Check, Trash2, X, Clock } from "lucide-react"

export default function LineCommentPopup({ comment, onClose, onResolve, onDelete, currentUsername, position }) {
  const popupRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (popupRef.current && !popupRef.current.contains(event.target)) {
        onClose()
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [onClose])

  const relativeTime = (timestamp) => {
    if (!timestamp) return ""
    const seconds = Math.floor((Date.now() - timestamp) / 1000)
    if (seconds < 60) return "just now"
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    return new Date(timestamp).toLocaleDateString()
  }

  return (
    <div
      ref={popupRef}
      style={{
        position: "absolute",
        top: `${position.top}px`,
        left: `${position.left}px`,
      }}
      className="z-50 w-72 glass-card rounded-xl p-4 flex flex-col gap-3 border border-border-primary shadow-2xl animate-fade-in text-xs"
    >
      <div className="flex items-center justify-between border-b border-border-primary pb-2">
        <div className="flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: comment.authorColor }} />
          <span className="text-text-primary truncate max-w-[120px]">{comment.author}</span>
          <span className="text-[10px] text-text-muted font-normal flex items-center gap-0.5">
            <Clock size={10} />
            {relativeTime(comment.timestamp)}
          </span>
        </div>
        <button
          onClick={onClose}
          className="text-text-muted hover:text-text-primary p-0.5 rounded hover:bg-bg-primary transition-colors cursor-pointer"
        >
          <X size={12} />
        </button>
      </div>

      <div className={`text-text-secondary leading-relaxed break-words font-sans whitespace-pre-wrap ${comment.resolved ? "line-through text-text-muted" : ""}`}>
        {comment.text}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border-primary">
        {!comment.resolved ? (
          <button
            onClick={() => onResolve(comment.id)}
            className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-500 hover:text-white rounded-lg transition-all cursor-pointer font-semibold"
          >
            <Check size={12} />
            <span>Resolve</span>
          </button>
        ) : (
          <span className="text-emerald-500 font-semibold italic flex items-center gap-1">
            <Check size={12} /> Resolved
          </span>
        )}

        {comment.author === currentUsername && (
          <button
            onClick={() => onDelete(comment.id)}
            className="flex items-center gap-1 px-2.5 py-1 bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white rounded-lg transition-all cursor-pointer font-semibold ml-auto"
          >
            <Trash2 size={12} />
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>
  )
}
