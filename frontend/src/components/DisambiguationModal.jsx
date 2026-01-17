import { XMarkIcon } from '@heroicons/react/24/outline'
import { format } from 'date-fns'

const STATE_BADGES = {
  'Not Started': 'badge-not-started',
  'In Progress': 'badge-in-progress',
  'Completed': 'badge-completed',
}

export default function DisambiguationModal({ message, candidates, onSelect, onClose }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-lg font-semibold">Select a Task</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        
        <div className="p-4">
          <p className="text-gray-600 mb-4">{message}</p>
          
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {candidates.map((task) => (
              <button
                key={task.id}
                onClick={() => onSelect(task)}
                className="w-full text-left p-3 rounded-lg border border-gray-200 hover:border-primary-500 hover:bg-primary-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <span className="font-medium text-gray-900">{task.title}</span>
                  <span className={`badge ${STATE_BADGES[task.state]}`}>
                    {task.state}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Created {format(new Date(task.created_at), 'MMM d, yyyy')}
                </p>
              </button>
            ))}
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 rounded-b-lg">
          <button
            onClick={onClose}
            className="w-full btn btn-secondary"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
