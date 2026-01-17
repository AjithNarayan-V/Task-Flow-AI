import { format } from 'date-fns'

const STATE_CONFIG = {
  'Not Started': { dot: 'bg-slate-400', label: 'Todo' },
  'In Progress': { dot: 'bg-amber-500', label: 'Active' },
  'Completed': { dot: 'bg-emerald-500', label: 'Done' },
}

const PRIORITY_CONFIG = {
  1: { label: 'High', dot: 'bg-red-500' },
  2: { label: 'Medium', dot: 'bg-yellow-500' },
  3: { label: 'Low', dot: 'bg-green-500' },
}

export default function TaskCard({ task, onEdit, onDelete, onStateChange }) {
  const state = STATE_CONFIG[task.state] || STATE_CONFIG['Not Started']
  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG[3]
  const isCompleted = task.state === 'Completed'
  
  const getNextStateAction = () => {
    const transitions = task.allowed_transitions || []
    
    if (transitions.includes('In Progress')) {
      return { label: 'Start', state: 'In Progress' }
    }
    
    if (transitions.includes('Completed')) {
      return { label: 'Done', state: 'Completed' }
    }
    
    return null
  }
  
  const nextAction = getNextStateAction()
  
  return (
    <div className="group relative p-4 bg-white rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all duration-200">
      {/* Priority indicator */}
      <div className={`absolute left-0 top-3 bottom-3 w-0.5 rounded-full ${priority.dot}`} />
      
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className={`font-medium leading-snug ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
          {task.title}
        </h3>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className={`w-1.5 h-1.5 rounded-full ${state.dot}`} />
          <span className="text-xs font-medium text-slate-500">{state.label}</span>
        </div>
      </div>
      
      {/* Description */}
      {task.description && (
        <p className="text-sm text-slate-500 line-clamp-2 mb-3">{task.description}</p>
      )}
      
      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-50">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
            {priority.label}
          </span>
          {task.due_date && (
            <span>{format(new Date(task.due_date), 'MMM d, yyyy')}</span>
          )}
        </div>
        
        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {nextAction && (
            <button
              onClick={() => onStateChange(task.id, nextAction.state)}
              className="px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-md hover:bg-indigo-100 transition-colors"
            >
              {nextAction.label}
            </button>
          )}
          <button
            onClick={() => onEdit(task)}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
            title="Edit"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </button>
          <button
            onClick={() => onDelete(task.id)}
            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
            title="Delete"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
