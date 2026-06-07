import {
  AlertTriangle,
  Trash2
} from "lucide-react"

import { useAppContext } from "../context/AppContext"

function CustomModals() {
  const {
    alertModalState,
    setAlertModalState,
    deleteConfirmState,
    setDeleteConfirmState,
    confirmDeleteFile
  } = useAppContext()

  return (
    <>
      {/* Custom Alert/Notification Modal */}
      {alertModalState.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full animate-fade-in flex flex-col gap-4">
            <div className="flex items-center gap-3 text-amber-500">
              <AlertTriangle size={24} className="text-amber-500 dark:text-amber-400" />
              <h3 className="text-lg font-semibold text-text-primary">Alert</h3>
            </div>
            <p className="text-sm text-text-secondary">{alertModalState.message}</p>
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
        <div className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full animate-fade-in flex flex-col gap-4">
            <div className="flex items-center gap-3 text-rose-500">
              <Trash2 size={24} className="text-rose-500 dark:text-rose-400" />
              <h3 className="text-lg font-semibold text-text-primary">Delete File?</h3>
            </div>
            <p className="text-sm text-text-secondary">
              Are you sure you want to delete <span className="font-mono text-indigo-500 dark:text-indigo-400 font-semibold">{deleteConfirmState.fileName}</span>? This action cannot be undone.
            </p>
            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setDeleteConfirmState({ isOpen: false, fileId: null, fileName: "" })}
                className="flex-1 p-2.5 bg-bg-tertiary border border-border-primary hover:bg-sidebar-hover text-text-secondary rounded-xl font-semibold transition-all cursor-pointer"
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
    </>
  )
}

export default CustomModals
