import { useState, useEffect, useRef } from "react"
import { Terminal, Trash2, X } from "lucide-react"
import { useAppContext } from "../context/AppContext"

function OutputConsole() {
  const { executionOutput, isExecuting, clearOutput } = useAppContext()
  const [height, setHeight] = useState(200)
  const [isOpen, setIsOpen] = useState(true)
  
  const consoleEndRef = useRef(null)
  const isResizing = useRef(false)

  // Auto-scroll to the bottom of the console whenever output updates
  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [executionOutput])

  // Custom resizing logic
  const handleMouseDown = (e) => {
    e.preventDefault()
    isResizing.current = true
    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
  }

  const handleMouseMove = (e) => {
    if (!isResizing.current) return
    const newHeight = window.innerHeight - e.clientY
    // Keep console height within reasonable boundaries
    if (newHeight >= 80 && newHeight <= window.innerHeight * 0.6) {
      setHeight(newHeight)
    }
  }

  const handleMouseUp = () => {
    isResizing.current = false
    document.removeEventListener("mousemove", handleMouseMove)
    document.removeEventListener("mouseup", handleMouseUp)
  }

  if (!isOpen) {
    return (
      <div className="h-8 bg-bg-secondary border-t border-border-primary flex items-center justify-between px-4 text-xs select-none">
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-1.5 font-medium text-text-secondary hover:text-text-primary cursor-pointer transition-colors"
        >
          <Terminal size={14} className="text-indigo-500" />
          <span>Show Console</span>
        </button>
      </div>
    )
  }

  return (
    <div
      style={{ height: `${height}px` }}
      className="bg-bg-secondary border-t border-border-primary flex flex-col min-h-0 relative select-none w-full"
    >
      {/* Resize Handle Gutter */}
      <div
        onMouseDown={handleMouseDown}
        className="absolute top-0 left-0 right-0 h-1 cursor-ns-resize hover:bg-indigo-500/55 transition-colors z-20"
      />

      {/* Console Header */}
      <div className="h-9 px-4 flex items-center justify-between border-b border-border-primary text-xs text-text-secondary shrink-0 font-medium bg-bg-tertiary">
        <div className="flex items-center gap-1.5">
          <Terminal size={14} className="text-indigo-500" />
          <span>Console Output</span>
          {isExecuting && (
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {executionOutput.length > 0 && (
            <button
              onClick={clearOutput}
              className="p-1 hover:bg-bg-primary hover:text-text-primary rounded transition-all cursor-pointer flex items-center gap-1 text-[11px]"
              title="Clear Console"
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          )}
          <button
            onClick={() => setIsOpen(false)}
            className="p-1 hover:bg-bg-primary hover:text-text-primary rounded transition-all cursor-pointer"
            title="Minimize"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Terminal Lines Area */}
      <div className="flex-1 overflow-y-auto p-4 font-mono text-xs leading-relaxed select-text selection:bg-indigo-500/30">
        {executionOutput.length === 0 ? (
          <div className="h-full flex items-center justify-center text-text-muted italic select-none">
            No console output yet. Click 'Run' to execute code.
          </div>
        ) : (
          <div className="space-y-0.5 whitespace-pre-wrap break-all">
            {executionOutput.map((chunk, idx) => (
              <div
                key={idx}
                className={chunk.type === "stderr" ? "text-rose-500" : "text-emerald-400 dark:text-emerald-300"}
              >
                {chunk.text}
              </div>
            ))}
            <div ref={consoleEndRef} />
          </div>
        )}
      </div>
    </div>
  )
}

export default OutputConsole
