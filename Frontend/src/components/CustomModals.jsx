import {
  AlertTriangle,
  Trash2
} from "lucide-react"

function CustomModals({
  alertModalState,
  setAlertModalState,
  deleteConfirmState,
  setDeleteConfirmState,
  confirmDeleteFile
}) {
  return (
    <>
      {/* Custom Alert/Notification Modal */}
      {alertModalState.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card-dark rounded-2xl p-6 max-w-sm w-full animate-fade-in flex flex-col gap-4">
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
          <div className="glass-card-dark rounded-2xl p-6 max-w-sm w-full animate-fade-in flex flex-col gap-4">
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
    </>
  )
}

export default CustomModals
